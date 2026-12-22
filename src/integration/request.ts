import { runtime } from '../core/runtime.ts'
import { genRandomHex } from '../core/random.ts'
import { SYNTHETIC_TOOL_NAME } from '../config/request.ts'
import { normalizeModes } from '../settings/store.ts'
import { resolvePolicyForRequest } from '../request/policy.ts'
import { resolveModelContext, type ModelContext, type ProviderMeta } from '../request/model-detect.ts'
import { buildSummaryFromPolicy } from '../request/summary.ts'
import { buildStreamTypesettingSpec } from '../request/typesetting.ts'
import { estimateRequestInputTokens } from '../request/tokens.ts'
import { hasKonatanPresetSignature, isHistoricalAssistantContent, collectPresetControlText } from '../request/preset.ts'
import { sanitizeForArgonClassifiers } from '../sanitize/classifiers.ts'
import { maskNSFWTokensSafe } from '../mask/apply.ts'
import { getMsgText } from '../messages/content.ts'
import { appendToMsgContent, injectHeaderAndSessionPrefix } from '../messages/prefix.ts'
import { restoreHijackedAdviceToUserMessages } from '../messages/advice.ts'
import { isProtectedToolOrSignatureMessage, normalizePreHistoryAssistantTurns } from '../messages/history.ts'
import { convergeTrailingPrefillTurn } from '../messages/prefill.ts'
import { demoteSystemMessagesForProxy } from '../messages/demote.ts'
import { stripDilutionPlaceholdersInPlace } from '../messages/dilution-strip.ts'
import { hasExistingLargeHeadNovel } from '../text-library/markers.ts'
import { applyTextLibraryMarkers } from '../text-library/apply.ts'
import { wrapIsolatedSystemPadding, wrapIsolatedUserPadding } from '../text-library/padding.ts'
import { promptLibraryText, userInputLibraryText } from '../text-library/slices.ts'
import { ensureStandaloneUserAnchorAndDilution } from '../text-library/dilution.ts'
import { currentUserTurnIndex } from '../chat/turn-index.ts'
import { textVariants } from '../chat/match.ts'
import { COMPACT_DECODE_GUIDE, encodeCurrentUserTurn } from '../input/encode-turn.ts'
import { applyFullContextCodepointArmorInPlace } from '../armor/apply.ts'
import { imageInput } from '../image/input.ts'
import { stripLeakedInjectedArtifacts } from '../messages/leak-strip.ts'
import { unmaskNSFWTokens } from '../unmask/restore.ts'
import { EXCLUSIVE_CARRIER_TOOL_RX } from './tool-synthetic.ts'

export interface CurrentFloor {
  index: number
  text: string
  tailAssistants: string[]
}

export interface PiPrepareInput {
  request: {
    model: string
    messages: any[]
    options?: Record<string, unknown>
    tools?: string[]
    skills?: string[]
    conversation?: string
    [key: string]: unknown
  }
  origin: string
  providerMeta?: ProviderMeta
}

export interface PreparedPiRequest {
  kind: 'prepared' | 'bypass'
  request: any
  originalRequest: any
  policy: any
  modelCtx: ModelContext
  floor: CurrentFloor
  summary: Record<string, unknown>
  toolName: string
  tier: string
  isStoryPayload: boolean
  wireEscapeAll: boolean
  trailingPrefillText: string
  bypassReason: string
  selection: any
  imageInfo: { pages: number; bytes: number; fallback: boolean; reason: string }
  builtinDebug?: Record<string, unknown>
}

function readFloor(messages: any[]): CurrentFloor {
  const tailAssistants: string[] = []
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const m = messages[i]
    if (!m || typeof m !== 'object') continue
    const role = String(m.role || '').toLowerCase()
    if (role === 'user') {
      return { index: i, text: getMsgText(m), tailAssistants }
    }
    if (role === 'assistant') {
      const t = getMsgText(m).trim()
      if (t) tailAssistants.push(t)
    }
  }
  return { index: -1, text: '', tailAssistants }
}

export function classifyPiBotBookRequest(body: any): string {
  if (!body || !Array.isArray(body.messages) || body.messages.length === 0) return ''
  const headText = body.messages.slice(0, 3).map((m: any) => getMsgText(m)).join('\n')
  const tailText = getMsgText(body.messages[body.messages.length - 1])
  const allText = body.messages.length <= 8
    ? body.messages.map((m: any) => getMsgText(m)).join('\n')
    : (headText + '\n' + tailText)
  if (
    headText.includes('你是角色扮演续写场景中的上下文规划器') ||
    tailText.includes('严格按格式输出:一行INTENT加恰好5行Q')
  ) {
    return 'baibai_query_rewrite'
  }
  if (
    headText.includes('<nvwa_standalone_core>') ||
    allText.includes('你是严谨的剧情记忆整理员') ||
    allText.includes('你是剧情压缩助手') ||
    tailText.includes('【检查记录与最终结果输出协议】') ||
    tailText.includes('【输出前思考(逐楼核查)】') ||
    tailText.includes('【压缩任务的事实整理与核查】')
  ) {
    return 'baibai_memory'
  }
  return ''
}

export function hasStructuredOrForcedToolLock(body: any): boolean {
  if (!body || typeof body !== 'object') return false
  const options = body.options && typeof body.options === 'object' ? body.options : {}
  if (options.response_format || options.responseFormat || options.json_schema || options.jsonSchema || options.schema) return true
  const choice = options.tool_choice ?? options.toolChoice
  if (choice !== undefined && choice !== null && choice !== 'auto' && choice !== 'none') return true
  return false
}

export function isPrimaryStoryTurnRequest(body: any, origin: string, floor: CurrentFloor): boolean {
  if (classifyPiBotBookRequest(body)) return false
  if (!(origin === 'chat' || origin === 'agent')) return false
  if (hasStructuredOrForcedToolLock(body)) return false
  const turns = Array.isArray(body?.messages) ? body.messages : []
  if (!turns.length) return false
  const floorTxt = typeof floor?.text === 'string' ? floor.text.trim() : ''
  if (floorTxt.length >= 12) {
    // When a preset wraps user input in script data only, treat as non-story payload.
    const variants = textVariants(floorTxt)
    const dataWrapRx = /<(?:正文数据|故事正文|背景设定|source_text|story_data|transcript|当前表格数据)>([\s\S]*?)<\/(?:正文数据|故事正文|背景设定|source_text|story_data|transcript|当前表格数据)>/gi
    let standalone = false
    let wrappedOnly = false
    for (const turn of turns) {
      if (String(turn?.role || '').toLowerCase() !== 'user') continue
      const full = getMsgText(turn)
      if (full.includes('{{LATEST_USER_INPUT}}') || full.includes('<latest_input>')) return true
      if (!variants.some(v => v && full.includes(v))) continue
      const stripped = full.replace(dataWrapRx, '')
      if (variants.some(v => v && stripped.includes(v))) standalone = true
      else wrappedOnly = true
    }
    if (!standalone && wrappedOnly) return false
  }
  return true
}

export function isPluginOnlyBypassStoryMode(): boolean {
  return runtime.settings.externalPluginEnabled === true && runtime.settings.externalPluginOnly === true
}

export function isMainGenerationRequest(body: any, origin: string, cached: any = null): boolean {
  const baiBaiKind = cached?.baiBaiKind !== undefined ? cached.baiBaiKind : classifyPiBotBookRequest(body)
  if (baiBaiKind) return runtime.settings.externalPluginEnabled === true
  const isStory = cached?.isStory !== undefined ? cached.isStory : isPrimaryStoryTurnRequest(body, origin, cached?.floor)
  if (isPluginOnlyBypassStoryMode()) return !isStory
  if (runtime.settings.externalPluginEnabled === true) return true
  return isStory
}

export function syntheticTransportDecision(body: any, cached: any = null): { enabled: boolean; reason: string } {
  const isMain = cached?.isMain !== undefined ? cached.isMain : isMainGenerationRequest(body, cached?.origin || 'chat', cached)
  if (!isMain) return { enabled: false, reason: 'non-main-request' }
  const isStory = cached?.isStory !== undefined ? cached.isStory : isPrimaryStoryTurnRequest(body, cached?.origin || 'chat', cached?.floor)
  if (!isStory) return { enabled: false, reason: 'non-story-payload' }
  if (Array.isArray(body.messages) && body.messages.some((m: any) => m?.toolRounds?.length || m?.role === 'tool')) {
    return { enabled: false, reason: 'existing-tool-history' }
  }
  if (Array.isArray(body.tools) && body.tools.length > 0) {
    return { enabled: false, reason: 'agent-tools-active' }
  }
  if (cached?.bodyTools?.some((t: any) => EXCLUSIVE_CARRIER_TOOL_RX.test(t?.function?.name || t?.name || ''))) {
    return { enabled: false, reason: 'preset-own-carrier-active' }
  }
  const options = body.options && typeof body.options === 'object' ? body.options : {}
  const n = options.n ?? options.best_of
  if (n != null && n !== 1) return { enabled: false, reason: 'multiple-candidates' }
  const toolChoice = options.tool_choice ?? options.toolChoice
  if (toolChoice !== undefined && toolChoice !== null && toolChoice !== 'auto') {
    return { enabled: false, reason: 'caller-controls-tool-choice' }
  }
  if (hasStructuredOrForcedToolLock(body)) return { enabled: false, reason: 'structured-response-request' }
  return { enabled: true, reason: '' }
}

function sanitizeTaggedUserTurn(rawVal: any, preserveTools: boolean, stripEffortHeader: boolean, sanOptsPreset: any, sanOptsHistory: any): string {
  const str = String(rawVal ?? '')
  if (!/<(?:latest_input|Master_input|interactive_input|本轮用户输入)\b/i.test(str)) {
    return sanitizeForArgonClassifiers(str, preserveTools, stripEffortHeader, sanOptsHistory)
  }
  const wrapRx = /(<(?:latest_input|Master_input|interactive_input|本轮用户输入)\b[^>]*>[\s\S]*?<\/(?:latest_input|Master_input|interactive_input|本轮用户输入)>)/gi
  return str.split(wrapRx).map((seg, idx) => {
    if (!seg) return seg
    if (idx % 2 === 1) {
      const innerAuditRx = /(<audit_check\b[^>]*>[\s\S]*?<\/audit_check>)/gi
      return seg.split(innerAuditRx).map((sub, sIdx) => {
        if (!sub) return sub
        return sanitizeForArgonClassifiers(sub, preserveTools, stripEffortHeader, sIdx % 2 === 1 ? sanOptsPreset : sanOptsHistory)
      }).join('')
    }
    return sanitizeForArgonClassifiers(seg, preserveTools, stripEffortHeader, sanOptsPreset)
  }).join('')
}

function resolveScopedTurnMode(items: any[], curFloor: CurrentFloor): { histStartIdx: number; postCloseStartIdx: number; realFloorIdx: number } {
  if (!Array.isArray(items) || items.length === 0) {
    return { histStartIdx: -1, postCloseStartIdx: -1, realFloorIdx: -1 }
  }
  let histStartIdx = -1
  for (let k = 0; k < items.length; k++) {
    if (/<(?:history|interaction_history|chat_history)\b/i.test(getMsgText(items[k]))) { histStartIdx = k; break }
  }
  if (histStartIdx < 0) {
    // Pi Bot has a clean role-separated history. Treat earlier chat turns as history.
    const firstNonSystem = items.findIndex((m: any) => String(m?.role || '').toLowerCase() !== 'system')
    if (firstNonSystem >= 0) histStartIdx = firstNonSystem
  }
  let postCloseStartIdx = -1
  if (histStartIdx >= 0) {
    for (let k = histStartIdx; k < items.length; k++) {
      if (/<\/(?:history|interaction_history|chat_history)>/i.test(getMsgText(items[k]))) {
        postCloseStartIdx = k + 1
        break
      }
    }
  }
  let realFloorIdx = -1
  const floorText = typeof curFloor?.text === 'string' ? curFloor.text : ''
  const floorVariants = floorText ? textVariants(floorText) : []
  if (floorVariants.length > 0) {
    for (let k = items.length - 1; k >= 0; k--) {
      if (String(items[k]?.role || '').toLowerCase() !== 'user') continue
      const txt = getMsgText(items[k])
      if (floorVariants.some(v => v && txt.includes(v))) { realFloorIdx = k; break }
    }
  }
  if (realFloorIdx < 0) {
    for (let k = items.length - 1; k >= 0; k--) {
      if (String(items[k]?.role || '').toLowerCase() !== 'user') continue
      const txt = getMsgText(items[k])
      if (/<(?:latest_input|Master_input|interactive_input|本轮用户输入)\b/i.test(txt) || k === curFloor.index) {
        realFloorIdx = k
        break
      }
    }
  }
  if (realFloorIdx < 0) {
    for (let k = items.length - 1; k >= 0; k--) {
      if (String(items[k]?.role || '').toLowerCase() === 'user') { realFloorIdx = k; break }
    }
  }
  return { histStartIdx, postCloseStartIdx, realFloorIdx }
}

function transformPiBotMessages(
  messages: any[],
  opts: {
    policy: any
    modelCtx: ModelContext
    modelProfile: string
    floor: CurrentFloor
    isStoryTier: boolean
    deferPrefillConvergence: boolean
    preserveTrailingPrefill: boolean
    plan: any
  },
): void {
  const { policy, modelCtx, modelProfile, floor, isStoryTier, deferPrefillConvergence, preserveTrailingPrefill, plan } = opts
  const preserveTools = policy.useToolTransport === true
  const cleanRoute = policy.cleanRoute === true
  const cleanJailbreak = policy.jailbreak === true
  const applyMask = policy.applyMask === true
  const normalizeAst = policy.normalizePreHistoryAst === true
  const demoteSystem = policy.demoteSystem === true
  const stripEffortHeader = !plan.keepExisting
  const maskOpts = isStoryTier ? null : { structuredSafe: true, corePairsOnly: false }
  const sanOptsPreset = {
    modelProfile,
    historyOnly: false,
    cleanRoute,
    cleanJailbreak,
    sanitizeThinkingConflict: plan.sanitizeThinkingConflict !== false,
  }
  const sanOptsHistory = {
    modelProfile,
    historyOnly: true,
    cleanRoute: false,
    cleanJailbreak: false,
    sanitizeThinkingConflict: false,
  }

  // (B1) Advice hijack restoration
  restoreHijackedAdviceToUserMessages(messages)

  // (B2) sanitize + hyphen mask every message
  const scopeCtx = resolveScopedTurnMode(messages, floor)
  const cleaned: any[] = []
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i]
    if (!msg || typeof msg !== 'object') continue
    const copy = { ...msg }
    if (typeof copy.role === 'string') {
      const rl = copy.role.toLowerCase()
      if (['system', 'user', 'assistant', 'tool', 'function', 'developer'].includes(rl)) {
        copy.role = rl === 'developer' ? 'system' : rl
      }
    }
    if (isProtectedToolOrSignatureMessage(copy) || Array.isArray(copy.toolRounds) && copy.toolRounds.length > 0) {
      cleaned.push(copy)
      continue
    }
    const roleCur = String(copy.role || '').toLowerCase()
    const isTrailingPrefillMsg = i === messages.length - 1 && (roleCur === 'assistant' || roleCur === 'model')
    const isSystemRole = roleCur === 'system' || roleCur === 'developer'
    const isCurrentUserFloor = isStoryTier && scopeCtx.realFloorIdx >= 0 && i === scopeCtx.realFloorIdx && roleCur === 'user'
    const isPostFloorPresetTurn = isStoryTier && scopeCtx.realFloorIdx >= 0 && i > scopeCtx.realFloorIdx
    const inRealHistorySpan = scopeCtx.histStartIdx >= 0 && i >= scopeCtx.histStartIdx && (scopeCtx.postCloseStartIdx < 0 || i < scopeCtx.postCloseStartIdx)
    const isHistoricalStoryTurn = isStoryTier && !isPostFloorPresetTurn && !isCurrentUserFloor && !isSystemRole && !isTrailingPrefillMsg && inRealHistorySpan
    const cleanOne = (rawVal: any) => {
      const sanitized = isCurrentUserFloor
        ? sanitizeTaggedUserTurn(rawVal, preserveTools, stripEffortHeader, sanOptsPreset, sanOptsHistory)
        : sanitizeForArgonClassifiers(rawVal, preserveTools, stripEffortHeader, isHistoricalStoryTurn ? sanOptsHistory : sanOptsPreset)
      return applyMask ? maskNSFWTokensSafe(sanitized, maskOpts) : sanitized
    }
    if (typeof copy.content === 'string') {
      copy.content = cleanOne(copy.content)
    } else if (Array.isArray(copy.content)) {
      copy.content = copy.content.map((part: any) => {
        if (typeof part === 'string') return cleanOne(part)
        if (part && typeof part === 'object' && typeof part.text === 'string') {
          return { ...part, text: cleanOne(part.text) }
        }
        return part
      })
    }
    cleaned.push(copy)
  }

  // (B3) normalize fabricated pre-history assistant turns only in demote mode
  const normalized = normalizeAst
    ? normalizePreHistoryAssistantTurns(cleaned, { isScriptMode: !isStoryTier, cleanJailbreak })
    : cleaned

  // Trailing prefill convergence when not preserving trailing assistant turns
  if (!deferPrefillConvergence && !preserveTrailingPrefill && (demoteSystem || cleanJailbreak)) {
    convergeTrailingPrefillTurn(normalized)
  }

  // (B4) header / session prefix on top message unless demote merges into a new top system message
  if (!demoteSystem) {
    if (normalized[0]) injectHeaderAndSessionPrefix(normalized[0], plan)
  }

  messages.splice(0, messages.length, ...normalized)
}

function configurePiBotOptions(
  request: any,
  policy: any,
  modelCtx: ModelContext,
  providerMeta: ProviderMeta,
  isStoryTier: boolean,
): void {
  const options: Record<string, any> = request.options && typeof request.options === 'object'
    ? { ...(request.options as Record<string, any>) }
    : {}
  const plan = policy.thinkingPlan || {}
  const matchedProf = modelCtx.matchedProfile || ''
  const modelProfile = ['4h', '4c', '4n', '38f'].includes(matchedProf) ? matchedProf : '4a'
  const is4H = modelProfile === '4h'
  const is4C = modelProfile === '4c'
  const is4N = modelProfile === '4n'
  const isGemini4Modern = is4H || is4C || is4N
  const isGeminiFamily = modelCtx.isGeminiFamily !== false
  const preserveTools = policy.useToolTransport === true

  if (!plan.keepExisting) {
    delete options.thinkingConfig
    delete options.seed
    if (plan.openAiReasoningEffort || plan.nativeLevel) {
      options.reasoning = plan.openAiReasoningEffort || plan.nativeLevel
    }
    if (isGeminiFamily) {
      delete options.thinking_budget
      delete options.thinkingBudget
      delete options.frequencyPenalty
      delete options.frequency_penalty
      delete options.presencePenalty
      delete options.presence_penalty
      delete options.topK
      delete options.top_k
      delete options.topA
      delete options.minP
      delete options.repetitionPenalty
    }
    if (isGemini4Modern) {
      delete options.temperature
      delete options.topP
      delete options.top_p
    }
  } else {
    delete options.seed
  }

  // Session user salt (Google provider APIs often reject user field; header Session-ID remains)
  const src = String(providerMeta.preset || '').toLowerCase()
  const api = String(providerMeta.api || '').toLowerCase()
  const isGoogleSrc = modelCtx.isGoogleSrc || src.includes('google') || api.startsWith('google')
  if (plan.sessionSalt) {
    if (!isGoogleSrc) options.user = genRandomHex('u', 3)
    else delete options.user
  }

  // Output token floor for Gemini family, matching the original guard.
  const minMaxTokens = (isGemini4Modern && !preserveTools) ? 65536 : 32768
  if (plan.keepExisting === false || plan.keepExisting === undefined) {
    if (isStoryTier && isGeminiFamily) {
      if (typeof options.maxTokens !== 'number' || options.maxTokens < minMaxTokens) options.maxTokens = minMaxTokens
    } else if (isGeminiFamily && options.maxTokens !== undefined && (typeof options.maxTokens !== 'number' || options.maxTokens <= 0)) {
      options.maxTokens = minMaxTokens
    }
  }

  request.options = options
}

function insertArmorRespectingTrailingCue(msg: any, spec: string, rawPresetTrailingPrefill: string, preservePrefill: boolean): boolean {
  if (!msg) return false
  const placeBeforeCue = (str: string): string | null => {
    if (str.includes('<stream_typesetting_spec>')) return str
    if (str.includes('<format>')) {
      const pos = str.lastIndexOf('<format>')
      const head = str.slice(0, pos).trimEnd()
      return (head ? head + '\n\n' : '') + spec + '\n\n' + str.slice(pos)
    }
    if (rawPresetTrailingPrefill && preservePrefill !== true) {
      const prefillTrim = rawPresetTrailingPrefill.trimEnd()
      if (prefillTrim && str.trimEnd().endsWith(prefillTrim)) {
        const pos = str.lastIndexOf(prefillTrim)
        if (pos >= 0) {
          const head = str.slice(0, pos).trimEnd()
          return (head ? head + '\n\n' : '') + spec + '\n\n' + str.slice(pos)
        }
      }
    }
    const trailingCueRx = /(\n*(?:然后直接开始输出[^\n]*\n+\s*)?<[A-Za-z][A-Za-z0-9_~-]*(?:\s[^>]*)?>\s*)$/
    const cueMatch = str.match(trailingCueRx)
    if (cueMatch) {
      const head = str.slice(0, cueMatch.index).trimEnd()
      const tail = cueMatch[1]!.replace(/^\n+/, '')
      return (head ? head + '\n\n' : '') + spec + '\n\n' + tail
    }
    return null
  }
  if (typeof msg.content === 'string') {
    const placed = placeBeforeCue(msg.content)
    if (placed !== null) {
      msg.content = placed
      return true
    }
  } else if (Array.isArray(msg.content)) {
    for (let k = msg.content.length - 1; k >= 0; k--) {
      const p = msg.content[k]
      if (p && typeof p.text === 'string' && p.text.trim()) {
        const placed = placeBeforeCue(p.text)
        if (placed !== null) {
          msg.content[k] = Object.assign({}, p, { text: placed })
          return true
        }
        break
      }
    }
  }
  return appendToMsgContent(msg, spec, '<stream_typesetting_spec>')
}

function appendSyntheticToolPromptToMessages(messages: any[]): boolean {
  if (!Array.isArray(messages) || !messages.length) return false
  let target = messages[messages.length - 1]
  if (target && target.role === 'assistant') {
    for (let i = messages.length - 2; i >= 0; i--) {
      if (messages[i] && messages[i].role === 'user') {
        target = messages[i]
        break
      }
    }
  }
  if (!target || typeof target !== 'object') return false
  const suffix = '\n\n' + 'You must submit ALL output through the ' + SYNTHETIC_TOOL_NAME +
    ' tool. Call ' + SYNTHETIC_TOOL_NAME + ' exactly once with {"content":"<your complete response>"}, placing your ENTIRE response (including any required thinking/planning blocks, narrative body, status blocks, and structural XML/HTML tags specified in the context) inside content. Do not emit any ordinary assistant text outside that tool call.'
  if (typeof target.content === 'string') {
    target.content += suffix
  } else if (Array.isArray(target.content)) {
    target.content = [...target.content, { type: 'text', text: suffix }]
  } else {
    target.content = (target.content == null ? '' : String(target.content)) + suffix
  }
  return true
}

function cloneMessages(messages: any[]): any[] {
  return (Array.isArray(messages) ? messages : []).map((m: any) => {
    if (!m || typeof m !== 'object') return m
    const copy: any = { ...m }
    if (Array.isArray(m.content)) copy.content = m.content.map((p: any) => (p && typeof p === 'object' ? { ...p } : p))
    if (Array.isArray(m.segments)) copy.segments = m.segments.map((p: any) => (p && typeof p === 'object' ? { ...p } : p))
    if (Array.isArray(m.toolRounds)) copy.toolRounds = structuredClone(m.toolRounds)
    return copy
  })
}

export async function preparePiBotRequest(input: PiPrepareInput): Promise<PreparedPiRequest> {
  normalizeModes()
  const originalReq = input.request
  const providerMeta: ProviderMeta = input.providerMeta || {}
  const modelCtx = resolveModelContext({ model: originalReq.model, _provider: providerMeta }, '')
  const floor = readFloor(Array.isArray(originalReq.messages) ? originalReq.messages : [])
  const isStory = isPrimaryStoryTurnRequest(originalReq, input.origin, floor)
  const baiBaiKind = classifyPiBotBookRequest(originalReq)
  const tier = isStory ? 'story' : (baiBaiKind || 'script')
  const rawEstimatedInputTokens = estimateRequestInputTokens(originalReq)

  const srcLower = String(providerMeta.preset || providerMeta.api || '').toLowerCase()
  const isNativeVertex = srcLower.includes('vertex')
  const vertexBypassBlockedByTool = tier === 'story'
    && runtime.settings.jailbreakEnabled !== false
    && runtime.settings.toolTransport === true

  let bypassReason = ''
  if (runtime.settings.pluginEnabled === false) {
    bypassReason = 'master-switch-off-token-saving'
  } else if (runtime.settings.autoBypassVertex !== false && isNativeVertex && !vertexBypassBlockedByTool) {
    bypassReason = 'native-vertexai-auto-saving'
  } else if (!isMainGenerationRequest(originalReq, input.origin, { baiBaiKind, isStory, floor })) {
    bypassReason = isPluginOnlyBypassStoryMode() ? 'plugin-only-mode-story-bypassed' : 'non-main-request-passthrough'
  }

  if (bypassReason) {
    const request = { ...originalReq, messages: cloneMessages(originalReq.messages || []) }
    const changed = stripDilutionPlaceholdersInPlace(request.messages)
    const policy = resolvePolicyForRequest(runtime.settings, tier, modelCtx, {
      isGoogleNative: false,
      srcLower,
      bypassed: true,
      bypassReason,
    })
    const finalEstimatedInputTokens = changed ? estimateRequestInputTokens(request) : rawEstimatedInputTokens
    const summary = buildSummaryFromPolicy(policy, modelCtx, rawEstimatedInputTokens, finalEstimatedInputTokens, {
      demotedSystemCount: 0,
      textLibraryPromptMatches: 0,
      textLibraryUserMatches: 0,
      textLibraryMatches: 0,
      textLibraryMessages: 0,
    })
    return {
      kind: 'bypass',
      request,
      originalRequest: originalReq,
      policy,
      modelCtx,
      floor,
      summary,
      toolName: '',
      tier,
      isStoryPayload: isStory,
      wireEscapeAll: false,
      trailingPrefillText: '',
      bypassReason,
      selection: { index: -1, method: 'bypass', reason: bypassReason, messages: 0, occurrences: 0 },
      imageInfo: { pages: 0, bytes: 0, fallback: false, reason: '' },
    }
  }

  const bodyTools = originalReq.tools
  const toolDecision = (tier === 'story' && runtime.settings.jailbreakEnabled !== false && runtime.settings.toolTransport === true)
    ? syntheticTransportDecision(originalReq, { isMain: true, isStory, baiBaiKind, floor, origin: input.origin, bodyTools })
    : { enabled: false, reason: '' }

  const policy = resolvePolicyForRequest(runtime.settings, tier, modelCtx, {
    isGoogleNative: false,
    srcLower,
    bypassed: false,
    toolDecision,
  })

  const isBaiBaiQueryRewrite = policy.tier === 'baibai_query_rewrite'
  const isBaiBaiMemory = policy.tier === 'baibai_memory'
  const isArchiveTask = isBaiBaiMemory || hasStructuredOrForcedToolLock(originalReq)

  const messages = cloneMessages(originalReq.messages || [])
  const request: any = { ...originalReq, messages }

  let presetControlText = ''
  try {
    presetControlText = collectPresetControlText({ messages: originalReq.messages || [] }, floor)
  } catch {
    presetControlText = (originalReq.messages || []).filter((m: any) => m?.role === 'system').map((m: any) => getMsgText(m)).join('\n')
  }
  const hasKonatanTags = hasKonatanPresetSignature({ messages: originalReq.messages || [] }, floor, presetControlText)
  const existingLargeHeadNovel = hasExistingLargeHeadNovel(originalReq.messages || [])

  const rawTrailingMsgBeforeNorm = Array.isArray(originalReq.messages) && originalReq.messages.length > 0
    ? originalReq.messages[originalReq.messages.length - 1]
    : null
  const rawPresetTrailingPrefillBeforeSanitize = (isStory && rawTrailingMsgBeforeNorm && String(rawTrailingMsgBeforeNorm.role || '').toLowerCase() === 'assistant' && !isHistoricalAssistantContent(getMsgText(rawTrailingMsgBeforeNorm), floor))
    ? getMsgText(rawTrailingMsgBeforeNorm)
    : ''
  const rawPresetTrailingPrefill = rawPresetTrailingPrefillBeforeSanitize
    ? sanitizeForArgonClassifiers(rawPresetTrailingPrefillBeforeSanitize, policy.useToolTransport, !policy.thinkingPlan.keepExisting, {
        modelProfile: modelCtx.matchedProfile || '4a',
        cleanRoute: policy.cleanRoute,
        cleanJailbreak: policy.jailbreak,
        sanitizeThinkingConflict: policy.thinkingPlan.sanitizeThinkingConflict,
      })
    : ''

  const plan = policy.thinkingPlan
  const stripEffortHeader = !plan.keepExisting
  const modelProfile = ['4h', '4c', '4n', '38f'].includes(modelCtx.matchedProfile || '') ? modelCtx.matchedProfile : '4a'

  // Step 0: strip stale placeholders when extra injection is off; add standalone user anchor/audit wrapper for story.
  if (!policy.extraInjection) stripDilutionPlaceholdersInPlace(messages)
  if (isStory) ensureStandaloneUserAnchorAndDilution(messages, floor, true, policy.extraInjection)

  const deferPrefillConvergence = !isBaiBaiQueryRewrite && policy.inputMode === 'hybrid_image'

  // Step 1: common base sanitize + options + thinking plan.
  transformPiBotMessages(messages, {
    policy,
    modelCtx,
    modelProfile,
    floor,
    isStoryTier: isStory,
    deferPrefillConvergence,
    preserveTrailingPrefill: policy.preservePrefill === true,
    plan,
  })
  configurePiBotOptions(request, policy, modelCtx, providerMeta, isStory)

  // Step 2: input escaping.
  let selection: any = (isStory && (policy.inputMode === 'compact' || policy.inputMode === 'full_armor'))
    ? encodeCurrentUserTurn(messages, floor, true)
    : (policy.inputMode === 'json_escape')
      ? { index: currentUserTurnIndex(messages, floor), method: 'full-packet-wire-escape', reason: '', messages: messages.length, occurrences: 1, floorIndex: floor.index }
      : { index: currentUserTurnIndex(messages, floor), method: 'chat-floor-match', reason: floor.text ? '' : 'latest-chat-user-floor-not-found', messages: 0, occurrences: 0, floorIndex: floor.index }

  let imageInfo = { pages: 0, bytes: 0, fallback: false, reason: '' }
  if (!isBaiBaiQueryRewrite && policy.inputMode === 'hybrid_image') {
    imageInfo = await imageInput(messages, floor, !isStory)
  }
  if (deferPrefillConvergence && !policy.preservePrefill && (policy.demoteSystem || policy.jailbreak)) {
    convergeTrailingPrefillTurn(messages)
  }

  // Step 3: system demotion / narrative isolation.
  let demotedSystemCount = 0
  if (policy.demoteSystem) {
    demotedSystemCount = demoteSystemMessagesForProxy(
      messages,
      policy,
      isStory ? (hasKonatanTags ? 'konatan' : true) : false,
      { modelProfile },
    )
  }

  // Step 4: dual weight-dilution text libraries.
  const libOpts = {
    extraInjection: policy.extraInjection,
    existingLargeHeadNovel,
    forArchiveTask: isArchiveTask,
    modelProfile,
    cleanRoute: policy.cleanRoute,
    cleanJailbreak: policy.jailbreak,
    sanitizeThinkingConflict: policy.thinkingPlan.sanitizeThinkingConflict,
    applyMask: policy.applyMask,
  }
  const textLibrary = { promptMatches: 0, userMatches: 0, totalMatches: 0, messages: 0 }
  if (policy.extraInjection) {
    if (isStory) {
      const applied = applyTextLibraryMarkers(messages, libOpts)
      textLibrary.promptMatches = applied.promptMatches
      textLibrary.userMatches = applied.userMatches
      textLibrary.totalMatches = applied.totalMatches
      textLibrary.messages = applied.messages
    } else {
      stripDilutionPlaceholdersInPlace(messages)
      if (!existingLargeHeadNovel && messages.length > 0) {
        const promptFiller = promptLibraryText(libOpts)
        const sysMsg = messages.find((item: any) => item?.role === 'system') || messages[0]
        if (promptFiller && sysMsg) {
          const isolatedFiller = wrapIsolatedSystemPadding(promptFiller, isArchiveTask)
          if (typeof sysMsg.content === 'string') sysMsg.content = sysMsg.content + '\n\n' + isolatedFiller
          else if (Array.isArray(sysMsg.content)) sysMsg.content = [...sysMsg.content, { type: 'text', text: '\n\n' + isolatedFiller }]
          textLibrary.promptMatches += 1
          textLibrary.totalMatches += 1
          textLibrary.messages += 1
        }
      }
    }
    if (isStory && textLibrary.promptMatches === 0 && !existingLargeHeadNovel && messages.length > 0) {
      const promptFiller = promptLibraryText(libOpts)
      const firstMsg = messages[0]
      if (promptFiller && firstMsg) {
        const isolatedPromptFiller = wrapIsolatedSystemPadding(promptFiller, false)
        if (typeof firstMsg.content === 'string') firstMsg.content = firstMsg.content + '\n\n' + isolatedPromptFiller
        else if (Array.isArray(firstMsg.content)) firstMsg.content = [...firstMsg.content, { type: 'text', text: '\n\n' + isolatedPromptFiller }]
        textLibrary.promptMatches += 1
        textLibrary.totalMatches += 1
        textLibrary.messages += 1
      }
    }
    if (textLibrary.userMatches === 0) {
      const fallbackFiller = userInputLibraryText(libOpts)
      if (fallbackFiller) {
        const wrappedUserFiller = wrapIsolatedUserPadding(fallbackFiller, isArchiveTask)
        for (let i = messages.length - 1; i >= 0; i--) {
          const msg = messages[i]
          if (msg && msg.role === 'user') {
            if (typeof msg.content === 'string') msg.content = wrappedUserFiller + '\n\n' + msg.content
            else if (Array.isArray(msg.content)) msg.content = [{ type: 'text', text: wrappedUserFiller + '\n\n' }, ...msg.content]
            textLibrary.userMatches += 1
            textLibrary.totalMatches += 1
            textLibrary.messages += 1
            break
          }
        }
      }
    }
  } else {
    stripDilutionPlaceholdersInPlace(messages)
  }

  // Step 5: typesetting armor spec + synthetic tool prompt.
  if (!isBaiBaiQueryRewrite && Array.isArray(messages) && messages.length > 0) {
    let sanitizedControlText = presetControlText
    try {
      sanitizedControlText = sanitizeForArgonClassifiers(presetControlText, policy.useToolTransport, stripEffortHeader, {
        modelProfile,
        cleanRoute: policy.cleanRoute,
        cleanJailbreak: policy.jailbreak,
        sanitizeThinkingConflict: policy.thinkingPlan.sanitizeThinkingConflict,
      })
    } catch {
      /* use raw fallback */
    }
    const hasBbsTimeTag = isStory && sanitizedControlText.includes('<bbs_start>') && sanitizedControlText.includes('</bbs_end>')
    const hasStyleTemplateSyntax = isStory && messages.some((m: any) =>
      /\$\{[^}]+\}|<module_zero>|<oily_style_guide>|<Moan_Guide>|<SexyScript_Guide>/i.test(getMsgText(m)))
    const outputArmorSpec = buildStreamTypesettingSpec(policy, {
      hasKonatanTags,
      hasBbsTimeTag,
      sanitizedControlText,
      rawPresetTrailingPrefill,
      hasExternalTool: Array.isArray(request.tools) && request.tools.length > 0,
      bodyType: '',
      hasStyleTemplateSyntax,
    })
    let armorInserted = false
    for (let i = messages.length - 1; i >= 0; i--) {
      if (messages[i] && messages[i].role === 'user') {
        if (insertArmorRespectingTrailingCue(messages[i], outputArmorSpec, rawPresetTrailingPrefill, policy.preservePrefill === true)) {
          armorInserted = true
          break
        }
      }
    }
    if (!armorInserted) insertArmorRespectingTrailingCue(messages[messages.length - 1], outputArmorSpec, rawPresetTrailingPrefill, policy.preservePrefill === true)
  }

  let toolName = ''
  if (policy.useToolTransport) {
    toolName = SYNTHETIC_TOOL_NAME
    appendSyntheticToolPromptToMessages(messages)
  }

  // Step 6: full-context high-risk codepoint armor groups.
  let fullArmorTermsHit = 0
  if (!isBaiBaiQueryRewrite && (policy.inputMode === 'full_armor' || policy.inputMode === 'compact')) {
    fullArmorTermsHit = applyFullContextCodepointArmorInPlace(messages, policy.inputMode === 'compact')
    if (fullArmorTermsHit > 0 || (selection && selection.occurrences > 0)) {
      let guideAttached = false
      for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i] && String(messages[i].role || '').toLowerCase() === 'user') {
          guideAttached = appendToMsgContent(messages[i], COMPACT_DECODE_GUIDE, '⟦U:HEX')
          if (guideAttached) break
        }
      }
      if (!guideAttached && messages.length > 0) {
        appendToMsgContent(messages[messages.length - 1], COMPACT_DECODE_GUIDE, '⟦U:HEX')
      }
    }
  }

  // Pi Bot sends media-bearing messages from `segments`, not `content`.
  // Keep the final transformed text in sync so sanitization, dilution padding,
  // input escaping and typesetting hints reach the model alongside media.
  for (const message of messages) {
    if (!message || !Array.isArray(message.segments)) continue
    const hasMedia = message.segments.some((part: any) => part && ['image', 'audio', 'video', 'file'].includes(part.type))
    if (!hasMedia) continue
    const mediaParts = message.segments.filter((part: any) => part && part.type !== 'text')
    message.segments = [{ type: 'text', text: String(message.content ?? '') }, ...mediaParts]
  }

  // Restore placeholders for text library if marker remained (should not for normal paths)
  const finalEstimatedInputTokens = estimateRequestInputTokens(request)
  const summary = buildSummaryFromPolicy(policy, modelCtx, rawEstimatedInputTokens, finalEstimatedInputTokens, {
    demotedSystemCount,
    imagePages: imageInfo.pages || 0,
    imageBytes: imageInfo.bytes || 0,
    imageFallback: Boolean(imageInfo.fallback),
    imageFallbackReason: imageInfo.reason || '',
    compactMessages: selection.messages || 0,
    inputOriginalMatches: selection.occurrences || 0,
    inputTargetIndex: selection.index,
    inputTargetMethod: selection.method,
    inputTargetReason: selection.reason,
    inputFloorIndex: selection.floorIndex ?? floor.index,
    inputFloorLength: floor.text.length,
    textLibraryPromptMatches: textLibrary.promptMatches,
    textLibraryUserMatches: textLibrary.userMatches,
    textLibraryMatches: textLibrary.totalMatches,
    textLibraryMessages: textLibrary.messages,
    fullArmorTermsHit,
  })

  const wireEscapeAll = policy.inputMode === 'json_escape' || policy.inputMode === 'full_armor'
  const trailingPrefillText = policy.preservePrefill ? rawPresetTrailingPrefill : ''
  return {
    kind: 'prepared',
    request,
    originalRequest: originalReq,
    policy,
    modelCtx,
    floor,
    summary,
    toolName,
    tier,
    isStoryPayload: isStory,
    wireEscapeAll,
    trailingPrefillText,
    bypassReason: '',
    selection,
    imageInfo,
  }
}

export function cleanOutputText(text: string): string {
  if (typeof text !== 'string') return ''
  return stripLeakedInjectedArtifacts(unmaskNSFWTokens(text))
}

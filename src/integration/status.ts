import { runtime } from '../core/runtime.ts'
import { VERSION } from '../config/app.ts'
import { DEFAULTS, SETTINGS_SCHEMA, normalizeSchemaValue } from '../settings/schema.ts'
import { saveSettings } from '../settings/store.ts'
import { notify, recentNotices } from '../host/notify.ts'
import { describeRun } from './middleware.ts'
import { resolveProviderMeta } from './model-meta.ts'
import { resolveModelContext } from '../request/model-detect.ts'
import {
  setHydrogenThinkingLevel,
  setOtherThinkingLevel,
  setSessionSaltEnabled,
  setSanitizeThinkingConflict,
  setExtraInjectionEnabled,
  setAutoBypassVertex,
  setRoutingLevel,
  setJailbreakEnabled,
  setToolTransport,
  setInputEscapeEnabled,
  setInputMode,
  setPreserveTrailingPrefill,
  setExternalPluginEnabled,
  setExternalPluginOnly,
  setExternalPluginPolicyMode,
  setPluginThinkingLevel,
  setPluginSessionSalt,
  setPluginSanitizeThinkingConflict,
  setPluginExtraInjection,
  setPluginRoutingLevel,
  setPluginJailbreak,
  setPluginInputMode,
} from '../settings/setters.ts'
import { applyLegacyExternalPluginMode } from '../settings/legacy.ts'
import { setAutoUpdateEnabled } from '../update/state.ts'
import { checkForUpdate, applyPluginUpdate } from '../update/check.ts'
import {
  normalizeTextLibrarySlot,
  textLibraryDefaultText,
  saveTextLibrary,
  syncActiveTextLibraryValues,
} from '../text-library/store.ts'
import { SYSTEM_PROMPT_TARGET_CHARS, USER_INPUT_TARGET_CHARS } from '../config/request.ts'
import { applyTextLibraryMarkers } from '../text-library/apply.ts'
import { compactEncode } from '../input/compact.ts'
import { extractContent } from '../stream/extract.ts'
import { preparePiBotRequest } from './request.ts'

export function getUiEntriesState() {
  return {
    floating: runtime.settings.entryFloatingEnabled !== false,
    qr: runtime.settings.entryQrEnabled !== false,
    menu: runtime.settings.entryMenuEnabled !== false,
  }
}

export function setUiEntries(patch: Record<string, any> = {}, options: { notify?: boolean } = {}) {
  if (!patch || typeof patch !== 'object') return { ok: true, ...getUiEntriesState() }
  const prev = getUiEntriesState()
  const nextFloating = typeof patch.floating === 'boolean'
    ? patch.floating
    : (typeof patch.entryFloatingEnabled === 'boolean' ? patch.entryFloatingEnabled : prev.floating)
  const nextQr = typeof patch.qr === 'boolean'
    ? patch.qr
    : (typeof patch.entryQrEnabled === 'boolean' ? patch.entryQrEnabled : prev.qr)
  const nextMenu = typeof patch.menu === 'boolean'
    ? patch.menu
    : (typeof patch.entryMenuEnabled === 'boolean' ? patch.entryMenuEnabled : prev.menu)
  if (!nextFloating && !nextQr && !nextMenu) {
    if (options.notify !== false) notify('warning', '悬浮窗、快捷栏和扩展页面至少必须启用一个入口')
    return { ok: false, reason: 'at-least-one-required', ...prev }
  }
  runtime.settings.entryFloatingEnabled = nextFloating
  runtime.settings.entryQrEnabled = nextQr
  runtime.settings.entryMenuEnabled = nextMenu
  saveSettings()
  return { ok: true, ...getUiEntriesState() }
}

export function setPluginEnabled(enabled: boolean, options: { notify?: boolean } = {}): boolean {
  runtime.settings.pluginEnabled = enabled === true
  saveSettings()
  if (options.notify !== false) {
    notify(
      'success',
      runtime.settings.pluginEnabled
        ? '🛡 插件总开关已开启：已按当前配置保护请求'
        : '💰 插件总开关已关闭：已进入 0 改动原样放行模式',
    )
  }
  return runtime.settings.pluginEnabled
}

export function updateSettingByKey(key: string, value: any): any {
  switch (key) {
    case 'pluginEnabled': return setPluginEnabled(value === true)
    case 'extraInjectionEnabled': return setExtraInjectionEnabled(value === true)
    case 'autoBypassVertex': return setAutoBypassVertex(value === true)
    case 'hydrogenThinkingLevel': return setHydrogenThinkingLevel(String(value))
    case 'otherThinkingLevel': return setOtherThinkingLevel(String(value))
    case 'sessionSaltEnabled': return setSessionSaltEnabled(true)
    case 'sanitizeThinkingConflict': return setSanitizeThinkingConflict(value === true)
    case 'routingLevel': return setRoutingLevel(String(value))
    case 'jailbreakEnabled': return setJailbreakEnabled(value === true)
    case 'toolTransport': return setToolTransport(value === true)
    case 'inputEscapeEnabled': return setInputEscapeEnabled(value === true)
    case 'inputMode': return setInputMode(String(value), { autoEnable: false })
    case 'preserveTrailingPrefill': return setPreserveTrailingPrefill(value === true)
    case 'externalPluginEnabled': return setExternalPluginEnabled(value === true)
    case 'externalPluginOnly': return setExternalPluginOnly(value === true)
    case 'externalPluginPolicyMode': return setExternalPluginPolicyMode(String(value))
    case 'pluginThinkingLevel': return setPluginThinkingLevel(String(value))
    case 'pluginSessionSalt': return setPluginSessionSalt(String(value))
    case 'pluginSanitizeThinkingConflict': return setPluginSanitizeThinkingConflict(String(value))
    case 'pluginExtraInjection': return setPluginExtraInjection(String(value))
    case 'externalPluginRoutingLevel': return setPluginRoutingLevel(String(value))
    case 'externalPluginJailbreak': return setPluginJailbreak(String(value))
    case 'pluginInputMode': return setPluginInputMode(String(value))
    case 'autoUpdateEnabled': return setAutoUpdateEnabled(value === true)
    case 'entryFloatingEnabled':
    case 'entryQrEnabled':
    case 'entryMenuEnabled':
    case 'floating':
    case 'qr':
    case 'menu': {
      const map: Record<string, string> = {
        entryFloatingEnabled: 'floating', entryQrEnabled: 'qr', entryMenuEnabled: 'menu',
      }
      const res = setUiEntries({ [map[key] || key]: value === true })
      if (!res.ok) throw new Error('悬浮窗、快捷栏和扩展页面至少必须启用一个入口')
      return res
    }
    case 'settingsVersion': {
      runtime.settings.settingsVersion = normalizeSchemaValue(SETTINGS_SCHEMA.settingsVersion, value) as number
      saveSettings()
      return runtime.settings.settingsVersion
    }
    default:
      throw new Error('未知设置项：' + key)
  }
}

export function getTextLibrarySnapshot(includeTexts = false) {
  const lib = runtime.textLibrary
  const systemSlot = normalizeTextLibrarySlot(lib.systemPromptSlot)
  const userSlot = normalizeTextLibrarySlot(lib.userInputSlot)
  return {
    systemPromptSlot: systemSlot,
    userInputSlot: userSlot,
    systemPromptSlots: [...lib.systemPromptSlots],
    userInputSlots: [...lib.userInputSlots],
    systemPromptTargetChars: SYSTEM_PROMPT_TARGET_CHARS,
    userInputTargetChars: USER_INPUT_TARGET_CHARS,
    systemPromptDefaultLength: textLibraryDefaultText('system').length,
    userInputDefaultLength: textLibraryDefaultText('user').length,
    ...(includeTexts ? {
      systemPromptText: lib.systemPromptText,
      userInputText: lib.userInputText,
      systemPromptSlotText: systemSlot === 0 ? textLibraryDefaultText('system') : String(lib.systemPromptSlots[systemSlot - 1] || ''),
      userInputSlotText: userSlot === 0 ? textLibraryDefaultText('user') : String(lib.userInputSlots[userSlot - 1] || ''),
      systemPromptDefaultText: textLibraryDefaultText('system'),
      userInputDefaultText: textLibraryDefaultText('user'),
    } : {}),
  }
}

export async function buildStatus(ctx: any) {
  let detectedModel = ''
  let matchedProfile = ''
  let profile = ''
  let geminiFamily: string = 'unknown'
  const last = runtime.lastRun
  if (last && typeof last.detectedModel === 'string' && last.detectedModel) {
    detectedModel = last.detectedModel
    matchedProfile = String(last.modelProfile || '')
    profile = matchedProfile || String(last.modelProfile || '')
    geminiFamily = String(last.geminiFamily || 'unknown')
  } else {
    let defaultModel = ''
    try {
      defaultModel = String(ctx?.settings?.get?.('$app')?.values?.defaultModel || '')
    } catch {
      defaultModel = ''
    }
    if (defaultModel) {
      const meta = resolveProviderMeta(ctx, defaultModel)
      const mctx = resolveModelContext({ model: defaultModel, _provider: meta }, '')
      detectedModel = mctx.detectedModel
      matchedProfile = mctx.matchedProfile
      profile = mctx.profile
      geminiFamily = mctx.geminiFamily
    }
  }
  return {
    version: VERSION,
    capabilities: Array.from(runtime.capabilities.values()).map(value => ({ ...value })),
    activeRequests: runtime.activeRuns.size,
    installed: runtime.installed,
    settings: { ...runtime.settings },
    updateState: { ...runtime.updateState },
    lastRun: runtime.lastRun ? { ...runtime.lastRun } : null,
    lastStoryRun: runtime.lastStoryRun ? { ...runtime.lastStoryRun } : null,
    runHistory: runtime.runHistory.map(item => ({ ...item })),
    entries: getUiEntriesState(),
    textLibrary: getTextLibrarySnapshot(false),
    notices: recentNotices.slice(0, 5),
    modelCtx: {
      detectedModel,
      matchedProfile,
      profile,
      geminiFamily,
      archLabel: matchedProfile
        ? `Gemini · ${matchedProfile.toUpperCase()}`
        : geminiFamily === 'no'
          ? '非 Gemini'
          : geminiFamily === 'yes'
            ? 'Gemini · 通用'
            : '未知架构',
      archClass: matchedProfile ? 'ufi-chip' : geminiFamily === 'no' ? 'ufi-chip blue' : geminiFamily === 'yes' ? 'ufi-chip' : 'ufi-chip warn',
    },
    statusText: describeRun(runtime.lastRun),
    pluginId: ctx?.id || 'gemini-guard',
  }
}

export function registerActions(ctx: any): void {
  const snapshot = async () => buildStatus(ctx)

  ctx.action('get-status', async () => snapshot())
  ctx.action('update-setting', async (body: any) => {
    if (!body || typeof body !== 'object' || typeof body.key !== 'string') throw new Error('缺少设置项')
    updateSettingByKey(body.key, body.value)
    return { ok: true, status: await snapshot() }
  })
  ctx.action('refresh-model', async () => snapshot())
  ctx.action('clear-logs', async () => {
    runtime.runHistory.length = 0
    runtime.lastRun = null
    runtime.lastStoryRun = null
    notify('info', '已清空请求日志')
    return { ok: true, status: await snapshot() }
  })
  ctx.action('check-update', async (body: any) => {
    const result = await checkForUpdate({ manual: body?.manual !== false })
    return { ...result, status: await snapshot() }
  })
  ctx.action('apply-update', async () => {
    const result = await applyPluginUpdate()
    return { ...result, status: await snapshot() }
  })
  ctx.action('get-text-library', async () => getTextLibrarySnapshot(true))
  ctx.action('set-text-library-slot', async (body: any) => {
    const kind = body?.kind === 'user' ? 'user' : 'system'
    const slot = normalizeTextLibrarySlot(body?.slot)
    if (kind === 'user') runtime.textLibrary.userInputSlot = slot
    else runtime.textLibrary.systemPromptSlot = slot
    syncActiveTextLibraryValues()
    saveTextLibrary()
    return getTextLibrarySnapshot(true)
  })
  ctx.action('save-text-library-text', async (body: any) => {
    const kind = body?.kind === 'user' ? 'user' : 'system'
    const slot = normalizeTextLibrarySlot(body?.slot ?? (kind === 'user' ? runtime.textLibrary.userInputSlot : runtime.textLibrary.systemPromptSlot))
    const text = String(body?.text ?? '')
    if (text.length > 200000) throw new Error('文本库内容过长（最多 200000 字符）')
    if (kind === 'user') {
      if (slot !== 0) {
        runtime.textLibrary.userInputSlot = slot
        runtime.textLibrary.userInputSlots[slot - 1] = text
      }
    } else if (slot !== 0) {
      runtime.textLibrary.systemPromptSlot = slot
      runtime.textLibrary.systemPromptSlots[slot - 1] = text
    }
    syncActiveTextLibraryValues()
    saveTextLibrary()
    return getTextLibrarySnapshot(true)
  })

  // Compatibility dispatcher mirroring the original window API method names.
  const apiMethods: Record<string, (...args: any[]) => any> = {
    setPluginEnabled,
    setHydrogenThinkingLevel,
    setOtherThinkingLevel,
    setSessionSaltEnabled,
    setSanitizeThinkingConflict,
    setExtraInjectionEnabled,
    setAutoBypassVertex,
    setRoutingLevel,
    setJailbreakEnabled,
    setToolTransport,
    setInputEscapeEnabled,
    setInputMode,
    setPreserveTrailingPrefill,
    setExternalPluginEnabled,
    setExternalPluginOnly,
    setExternalPluginPolicyMode,
    setPluginThinkingLevel,
    setPluginSessionSalt,
    setPluginSanitizeThinkingConflict,
    setPluginExtraInjection,
    setPluginRoutingLevel,
    setPluginJailbreak,
    setPluginInputMode,
    setExternalPlugin(enabled: boolean, mode?: string, pluginOnly?: boolean) {
      runtime.settings.externalPluginEnabled = Boolean(enabled)
      if (mode === 'follow' || mode === 'custom') runtime.settings.externalPluginPolicyMode = mode
      else if (mode === 'route_only' || mode === 'full_inject') applyLegacyExternalPluginMode(runtime.settings, mode)
      if (typeof pluginOnly === 'boolean') runtime.settings.externalPluginOnly = pluginOnly
      saveSettings()
      return {
        enabled: runtime.settings.externalPluginEnabled,
        policyMode: runtime.settings.externalPluginPolicyMode,
        pluginOnly: runtime.settings.externalPluginOnly,
      }
    },
    setSystemDemote(enabled: boolean) {
      const next = setRoutingLevel(enabled ? 'demote' : 'clean', { notify: false })
      return next === 'demote'
    },
    setTextLibraryPromptEnabled(enabled: boolean) { return setExtraInjectionEnabled(enabled === true) },
    setTextLibraryUserInputEnabled(enabled: boolean) { return setExtraInjectionEnabled(enabled === true) },
    setSystemPromptSlot(slot: number) {
      runtime.textLibrary.systemPromptSlot = normalizeTextLibrarySlot(slot)
      syncActiveTextLibraryValues(); saveTextLibrary()
      return runtime.textLibrary.systemPromptSlot
    },
    setUserInputSlot(slot: number) {
      runtime.textLibrary.userInputSlot = normalizeTextLibrarySlot(slot)
      syncActiveTextLibraryValues(); saveTextLibrary()
      return runtime.textLibrary.userInputSlot
    },
    saveSystemPromptText(value: string, options: any = {}) {
      const slot = normalizeTextLibrarySlot(options.slot ?? runtime.textLibrary.systemPromptSlot)
      if (slot === 0) return textLibraryDefaultText('system')
      runtime.textLibrary.systemPromptSlot = slot
      runtime.textLibrary.systemPromptSlots[slot - 1] = String(value ?? '')
      syncActiveTextLibraryValues(); saveTextLibrary()
      return runtime.textLibrary.systemPromptText
    },
    saveUserInputText(value: string, options: any = {}) {
      const slot = normalizeTextLibrarySlot(options.slot ?? runtime.textLibrary.userInputSlot)
      if (slot === 0) return textLibraryDefaultText('user')
      runtime.textLibrary.userInputSlot = slot
      runtime.textLibrary.userInputSlots[slot - 1] = String(value ?? '')
      syncActiveTextLibraryValues(); saveTextLibrary()
      return runtime.textLibrary.userInputText
    },
    saveSystemPromptSlot(slot: number, value: string) { return apiMethods.saveSystemPromptText!(value, { slot }) },
    saveUserInputSlot(slot: number, value: string) { return apiMethods.saveUserInputText!(value, { slot }) },
    applyTextLibraryMarkers: (messages: any[], opts: any) => applyTextLibraryMarkers(messages, opts),
    compactEncode: (value: any, force = true) => compactEncode(value, force),
    extractContent: (value: any) => extractContent(value),
    prepareRequest: (input: any) => {
      if (typeof input === 'string') {
        try { input = JSON.parse(input) } catch { /* pass raw */ }
      }
      return preparePiBotRequest({ request: input, origin: input?.origin || 'chat', providerMeta: input?.providerMeta || {} })
    },
    autoEnsureCompanionTavernRegex: () => true,
    openPanel: () => true,
    closePanel: () => true,
    dispose: () => { runtime.disposed = true },
    getStatus: () => {
      return {
        version: VERSION,
        capabilities: Array.from(runtime.capabilities.values()).map(v => ({ ...v })),
        activeRequests: runtime.activeRuns.size,
        installed: runtime.installed,
        settings: { ...runtime.settings },
        updateState: { ...runtime.updateState },
        lastRun: runtime.lastRun ? { ...runtime.lastRun } : null,
        lastStoryRun: runtime.lastStoryRun ? { ...runtime.lastStoryRun } : null,
        runHistory: runtime.runHistory.map(item => ({ ...item })),
      }
    },
    checkForUpdate: (options: any) => checkForUpdate(options),
    setAutoUpdateEnabled,
    setUiEntries,
    getUiEntries: getUiEntriesState,
  }
  ctx.action('api', async (body: any) => {
    const method = String(body?.method || '')
    const fn = apiMethods[method]
    if (typeof fn !== 'function') throw new Error('未知 API 方法：' + method)
    const args = Array.isArray(body?.args) ? body.args : (body?.args !== undefined ? [body.args] : [])
    const result = await fn(...args)
    return result
  })
  ctx.action('update-text-library-disabled', async () => ({ ok: true }))
}

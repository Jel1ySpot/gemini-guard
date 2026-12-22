export interface ProviderMeta {
  preset?: string
  api?: string
  base?: string
  provider?: string
}

export interface ModelContext {
  profile: string
  matchedProfile: string
  detectedModel: string
  geminiFamily: 'yes' | 'no' | 'unknown'
  isGeminiFamily: boolean
  isGoogleSrc: boolean
  isGoogleNative: boolean
  provider: ProviderMeta
  preserveCache: boolean
}

export const HYDROGEN_VALID_LEVELS = new Set(['low', 'medium', 'high', 'xhigh'])
export const SUPPORTED_MODEL_PROFILES = new Set(['auto', '4h', '4c', '4n', '4a', '38f'])

export function readDomActiveModelFallback(_src = ''): string {
  return ''
}

export function detectActiveModelName(bodyObj: any, targetUrl = ''): string {
  if (bodyObj && typeof bodyObj.model === 'string' && bodyObj.model.trim()) {
    return bodyObj.model.trim()
  }
  if (targetUrl) {
    const m = String(targetUrl).match(/\/models\/([^/:?&#]+)/i)
    if (m && m[1]) return decodeURIComponent(m[1]).trim()
  }
  if (bodyObj && typeof bodyObj.chat_completion_source === 'string' && bodyObj.chat_completion_source.trim()) {
    return bodyObj.chat_completion_source.trim()
  }
  return ''
}

export function matchModelProfileFromName(modelName: string): string {
  const raw = String(modelName || '').trim()
  if (!raw) return ''
  if (/(?:hydrogen|4\s*hydrogen|gemini[-_.\s]*4[-_.\s]*h\b|(?:^|[-_/.:\s\[\]()])g?4h(?:$|[-_/.:\s\[\]()]))/i.test(raw)) {
    return '4h'
  }
  if (/(?:carbon|4\s*carbon|gemini[-_.\s]*4[-_.\s]*c\b|(?:^|[-_/.:\s\[\]()])g?4c(?:$|[-_/.:\s\[\]()]))/i.test(raw)) {
    return '4c'
  }
  if (/(?:neon|4\s*neon|gemini[-_.\s]*4(?:[._-]0)?[-_.\s]*n\b|(?:^|[-_/.:\s\[\]()])g?4n(?:$|[-_/.:\s\[\]()]))/i.test(raw)) {
    return '4n'
  }
  if (/(?:3[._-]?8[-_.\s]*flash|flash[-_.-]*3[._-]?8|(?:^|[-_/.:\s\[\]()])g?38f(?:$|[-_/.:\s\[\]()]))/i.test(raw)) {
    return '38f'
  }
  if (/(?:argon|4\s*argon|gemini[-_.\s]*4[-_.\s]*a\b|(?:^|[-_/.:\s\[\]()])g?4a(?:$|[-_/.:\s\[\]()]))/i.test(raw)) {
    return '4a'
  }
  return ''
}

export function isExplicitNonGeminiModelName(modelName: string): boolean {
  const raw = String(modelName || '').trim()
  if (!raw) return false
  if (/(?:gemini|argon|hydrogen|carbon|neon|g?4[ahcn]|3[._-]?8[-_.\s]*flash|38f)/i.test(raw)) {
    return false
  }
  return /(?:^|\/|\b)(?:qwen|deepseek|gpt-|o[134](?:-|$)|chatgpt|claude|glm-|kimi|moonshot|ernie|doubao|yi-|baichuan|mistral|llama|meta-llama|grok|minimax|step-|hunyuan|spark|abab|command-|sonar)/i.test(raw)
}

export function resolveModelContext(bodyObj: any, targetUrl = ''): ModelContext {
  const detectedModel = detectActiveModelName(bodyObj, targetUrl)
  const matchedProfile = matchModelProfileFromName(detectedModel)
  const provider: ProviderMeta = (bodyObj && typeof bodyObj._provider === 'object' && bodyObj._provider) || {
    api: bodyObj?.api,
    preset: bodyObj?.preset,
    base: bodyObj?.base,
    provider: bodyObj?.provider,
  }
  const src = String(provider.preset || bodyObj?.chat_completion_source || '').toLowerCase()
  const api = String(provider.api || '').toLowerCase()
  const base = String(provider.base || targetUrl || '').toLowerCase()
  const isGoogleSrc = src.includes('google') || src.includes('gemini') || src.includes('vertex')
    || api.startsWith('google') || /:(?:streamG|g)enerateContent/i.test(base)
  // Pi Bot always hands middleware a unified messages array; provider-native payload
  // details are handled by options hooks, so maintenance mode stays off.
  const isGoogleNative = false
  const geminiFamily: ModelContext['geminiFamily'] = (matchedProfile || isGoogleSrc || /gemini/i.test(detectedModel))
    ? 'yes'
    : (isExplicitNonGeminiModelName(detectedModel) ? 'no' : 'unknown')
  const isGeminiFamily = geminiFamily !== 'no'
  const profile = matchedProfile || (geminiFamily === 'no' ? 'non_gemini' : (geminiFamily === 'unknown' ? 'unknown' : '4a'))
  return { profile, matchedProfile, detectedModel, geminiFamily, isGeminiFamily, isGoogleSrc, isGoogleNative, provider, preserveCache: false }
}

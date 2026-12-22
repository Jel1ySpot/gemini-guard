import { VERSION } from '../config/app.ts'
import { DEFAULTS } from '../settings/schema.ts'

export type ThinkingLevel = 'auto' | 'low' | 'medium' | 'high' | 'xhigh'
export type RoutingLevel = 'off' | 'clean' | 'demote'
export type InputMode = 'json_escape' | 'compact' | 'hybrid_image' | 'full_armor'

export interface PluginSettings {
  pluginEnabled: boolean
  extraInjectionEnabled: boolean
  autoBypassVertex: boolean
  hydrogenThinkingLevel: ThinkingLevel
  otherThinkingLevel: Exclude<ThinkingLevel, 'xhigh'>
  sessionSaltEnabled: boolean
  sanitizeThinkingConflict: boolean
  routingLevel: RoutingLevel
  jailbreakEnabled: boolean
  toolTransport: boolean
  inputEscapeEnabled: boolean
  inputMode: InputMode
  preserveTrailingPrefill: boolean
  externalPluginEnabled: boolean
  externalPluginOnly: boolean
  externalPluginPolicyMode: 'follow' | 'custom'
  pluginThinkingLevel: 'follow' | ThinkingLevel
  pluginSessionSalt: 'follow' | 'on' | 'off'
  pluginSanitizeThinkingConflict: 'follow' | 'on' | 'off'
  pluginExtraInjection: 'follow' | 'on' | 'off'
  externalPluginRoutingLevel: 'follow' | RoutingLevel
  externalPluginJailbreak: 'follow' | 'on' | 'off'
  pluginInputMode: 'follow' | 'off' | InputMode
  settingsVersion: number
  autoUpdateEnabled: boolean
  entryFloatingEnabled: boolean
  entryQrEnabled: boolean
  entryMenuEnabled: boolean
}

export interface UpdateState {
  status: 'idle' | 'checking' | 'updated' | 'up-to-date' | 'manual-required' | 'not-installed' | 'error'
  latestVersion: string
  checkedAt: number
  source: string
  notes: string
  updatedScopes: string[]
  needsReload: boolean
  message: string
}

export interface RunStats {
  id: number
  time: number
  phase: string
  [key: string]: unknown
}

export interface TextLibraryState {
  systemPromptText: string
  userInputText: string
  systemPromptSlots: string[]
  userInputSlots: string[]
  systemPromptSlot: number
  userInputSlot: number
}

const initialUpdateMessage = '当前 v' + VERSION + ' · 等待检查（开启后每小时自动检查一次）'

export const runtime = {
  settings: { ...DEFAULTS } as PluginSettings,
  installed: false,
  disposed: false,
  lastRun: null as RunStats | null,
  lastStoryRun: null as RunStats | null,
  runHistory: [] as RunStats[],
  activeRuns: new Map<number, unknown>(),
  capabilities: new Map<string, Record<string, unknown>>(),
  runSerial: 0,
  updatePromise: null as Promise<unknown> | null,
  updateState: {
    status: 'idle',
    latestVersion: VERSION,
    checkedAt: 0,
    source: '',
    notes: '',
    updatedScopes: [],
    needsReload: false,
    message: initialUpdateMessage,
  } as UpdateState,
  textLibrary: {
    systemPromptText: '',
    userInputText: '',
    systemPromptSlots: ['', '', ''],
    userInputSlots: ['', '', ''],
    systemPromptSlot: 0,
    userInputSlot: 0,
  } as TextLibraryState,
}

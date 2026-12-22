import type { Plugin } from './pi-sdk.ts'
import { runtime } from './core/runtime.ts'
import { SETTINGS_KEY, GITHUB_UPDATE_CONFIG } from './config/app.ts'
import { DEFAULTS, SETTINGS_SCHEMA, normalizeSchemaValue } from './settings/schema.ts'
import { loadSettings, normalizeModes, saveSettings } from './settings/store.ts'
import { loadTextLibrary } from './text-library/store.ts'
import { setStorageAdapter } from './host/storage.ts'
import { setNotifier } from './host/notify.ts'
import { registerActions, setPluginEnabled, buildStatus } from './integration/status.ts'
import { registerGuardMiddleware } from './integration/middleware.ts'
import { resolveProviderMeta } from './integration/model-meta.ts'
import { resolveModelContext } from './request/model-detect.ts'
import { bindUpdateContext, checkForUpdate } from './update/check.ts'
import { setLiveFloorProvider } from './chat/read.ts'
import { mountExtension } from './ui/mount.ts'

function kvAdapter(ctx: any) {
  return {
    getItem(key: string): string | null {
      try {
        const value = ctx.get('kv:' + key)
        if (value === undefined || value === null) return null
        return typeof value === 'string' ? value : String(value)
      } catch {
        return null
      }
    },
    setItem(key: string, value: string): void {
      try { ctx.set('kv:' + key, String(value)) } catch { /* ignore */ }
    },
    removeItem(key: string): void {
      try { ctx.set('kv:' + key, null) } catch { /* ignore */ }
    },
  }
}

function reconcileHostConfig(ctx: any): void {
  try {
    const hostValues = ctx.values && typeof ctx.values === 'object' ? { ...ctx.values } : null
    if (!hostValues) return
    const hadStored = Boolean(kvAdapter(ctx).getItem(SETTINGS_KEY))
    const savedSnapshot = ctx.get('hostConfigSnapshot')
    const schema = SETTINGS_SCHEMA as Record<string, any>
    if (!savedSnapshot && !hadStored) {
      for (const [key, spec] of Object.entries(schema)) {
        if (Object.hasOwn(hostValues, key)) {
          ;(runtime.settings as unknown as Record<string, unknown>)[key] = normalizeSchemaValue(spec, hostValues[key])
        }
      }
      saveSettings()
    } else if (savedSnapshot && typeof savedSnapshot === 'object') {
      const changedKeys = Object.keys(schema).filter(key => hostValues[key] !== (savedSnapshot as any)[key])
      if (changedKeys.length > 0) {
        for (const key of changedKeys) {
          ;(runtime.settings as unknown as Record<string, unknown>)[key] = normalizeSchemaValue(schema[key], hostValues[key])
        }
        saveSettings()
      }
    }
    ctx.set('hostConfigSnapshot', hostValues)
  } catch (error) {
    console.warn('[双马尾插件] host config sync failed', error)
  }
}

let updateInterval: ReturnType<typeof setInterval> | null = null
let updateBootTimer: ReturnType<typeof setTimeout> | null = null

export default {
  setup(ctx) {
    runtime.disposed = false
    runtime.installed = true
    runtime.runHistory.length = 0
    runtime.lastRun = null
    runtime.lastStoryRun = null
    runtime.activeRuns.clear()
    runtime.capabilities.clear()
    runtime.updateState = {
      ...runtime.updateState,
      status: 'idle',
      latestVersion: runtime.updateState.latestVersion || '4.5.0',
      message: '当前 v' + (runtime.updateState.latestVersion || '4.5.0') + ' · 等待检查（开启后每小时自动检查一次）',
    }

    setStorageAdapter(kvAdapter(ctx))
    setNotifier((level, message) => {
      console.log(`[双马尾插件] (${level}) ${message}`)
    })
    setLiveFloorProvider(() => ({ index: -1, text: '', tailAssistants: [] }))

    loadSettings()
    loadTextLibrary()
    reconcileHostConfig(ctx)
    normalizeModes()

    bindUpdateContext(ctx)
    registerActions(ctx)
    registerGuardMiddleware(ctx)

    ctx.ui({ id: 'panel', title: '双马尾插件', slot: 'page' })
    ctx.ui({ id: 'composer', title: '双马尾', slot: 'chat.composer' })
    ctx.ui({ id: 'floating-host', title: '双马尾悬浮球', slot: 'chat.header' })

    const clearTimers = () => {
      if (updateBootTimer != null) { clearTimeout(updateBootTimer); updateBootTimer = null }
      if (updateInterval != null) { clearInterval(updateInterval); updateInterval = null }
    }
    ctx.dispose(() => {
      runtime.disposed = true
      runtime.installed = false
      clearTimers()
      setLiveFloorProvider(null)
      setStorageAdapter(null)
      setNotifier(null)
    })

    if (runtime.settings.autoUpdateEnabled === true) {
      updateBootTimer = setTimeout(() => {
        updateBootTimer = null
        if (!runtime.disposed && runtime.settings.autoUpdateEnabled === true) {
          checkForUpdate({ manual: false }).catch(() => {})
        }
      }, 3000)
      updateInterval = setInterval(() => {
        if (!runtime.disposed && runtime.settings.autoUpdateEnabled === true) {
          checkForUpdate({ manual: false }).catch(() => {})
        }
      }, GITHUB_UPDATE_CONFIG.checkIntervalMs)
    } else {
      updateInterval = setInterval(() => {
        if (!runtime.disposed && runtime.settings.autoUpdateEnabled === true) {
          checkForUpdate({ manual: false }).catch(() => {})
        }
      }, 60_000)
    }

    // Ensure status/model detection can resolve the selected default model.
    void buildStatus(ctx).catch(() => {})
    console.log('[双马尾插件] Pi Bot 插件已加载', {
      id: ctx.id,
      version: runtime.updateState.latestVersion,
      settings: { ...runtime.settings },
    })
  },
  mount(root, extension, api) {
    return mountExtension(root as HTMLElement, extension, api)
  },
} satisfies Plugin

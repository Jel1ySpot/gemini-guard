import { SETTINGS_SCHEMA, normalizeSchemaValue } from './schema.ts'
import { runtime } from '../core/runtime.ts'
import { notify } from '../host/notify.ts'
import { saveSettings } from './store.ts'

export interface ApplySettingOptions {
  notify?: boolean
  notice?: string
  syncFetch?: boolean
  syncToolPost?: boolean
  syncRegex?: boolean
}

const changeListeners: Array<(key: string, value: unknown) => void> = []

export function onSettingsApplied(fn: (key: string, value: unknown) => void): void {
  changeListeners.push(fn)
}

export function applySchemaSetting(key: string, value: unknown, opts: ApplySettingOptions = {}): unknown {
  const spec = (SETTINGS_SCHEMA as Record<string, any>)[key]
  if (!spec) return undefined
  const nextVal = normalizeSchemaValue(spec, value)
  ;(runtime.settings as unknown as Record<string, unknown>)[key] = nextVal
  saveSettings()
  for (const fn of changeListeners) {
    try {
      fn(key, nextVal)
    } catch {
      /* listeners must not break setting updates */
    }
  }
  if (opts.notify !== false && opts.notice) notify('success', opts.notice)
  return nextVal
}

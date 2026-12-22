import { runtime, type UpdateState } from '../core/runtime.ts'
import { notify } from '../host/notify.ts'
import { saveSettings } from '../settings/store.ts'

const updateListeners: Array<(state: UpdateState) => void> = []

export function onUpdateStateChanged(fn: (state: UpdateState) => void): void {
  updateListeners.push(fn)
}

export function setUpdateState(patch: Partial<UpdateState>): void {
  runtime.updateState = {
    ...runtime.updateState,
    ...patch,
  }
  for (const fn of updateListeners) {
    try {
      fn(runtime.updateState)
    } catch {
      /* ignore UI observer errors */
    }
  }
}

export function setAutoUpdateEnabled(enabled: boolean): boolean {
  runtime.settings.autoUpdateEnabled = Boolean(enabled)
  saveSettings()
  notify('success', runtime.settings.autoUpdateEnabled ? '云端自动更新已开启' : '云端自动更新已关闭（仍可随时手动检查）')
  return runtime.settings.autoUpdateEnabled
}

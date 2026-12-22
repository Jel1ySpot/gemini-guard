export interface CurrentFloor {
  index: number
  text: string
  tailAssistants: string[]
}

let liveFloorProvider: (() => CurrentFloor) | null = null

/** Pi Bot adapter can bind the current request's last user message here for shared helpers. */
export function setLiveFloorProvider(fn: (() => CurrentFloor) | null): void {
  liveFloorProvider = fn
}

export function readLiveChatMessages<T = unknown>(): T[] {
  return []
}

export function readCurrentUserFloor(): CurrentFloor {
  return liveFloorProvider?.() ?? { index: -1, text: '', tailAssistants: [] }
}

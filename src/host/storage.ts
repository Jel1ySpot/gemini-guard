export interface StorageLike {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

let adapter: StorageLike | null = null
const memory = new Map<string, string>()
const fallback: StorageLike = {
  getItem(key) {
    return memory.has(key) ? memory.get(key)! : null
  },
  setItem(key, value) {
    memory.set(key, String(value))
  },
  removeItem(key) {
    memory.delete(key)
  },
}

/** Bind Pi Bot's per-plugin synchronous KV storage (`ctx.get` / `ctx.set`). */
export function setStorageAdapter(next: StorageLike | null): void {
  adapter = next
}

export function settingsStorage(): StorageLike {
  return adapter ?? fallback
}

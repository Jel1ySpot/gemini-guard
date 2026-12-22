export function genRandomHex(prefix = '', words = 2): string {
  try {
    const buf = new Uint32Array(words)
    globalThis.crypto.getRandomValues(buf)
    const hex = Array.from(buf, n => n.toString(16).padStart(8, '0')).join('')
    return prefix ? `${prefix}_${hex}` : hex
  } catch {
    const rnd = Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
    return prefix ? `${prefix}_${rnd}` : rnd
  }
}

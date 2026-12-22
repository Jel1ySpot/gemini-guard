/**
 * Pi Bot runs plugins inside Bun. These shims keep the shared browser-era
 * helpers working when they ask for a host window or document.
 */
export type HostWindow = typeof globalThis & {
  SillyTavern?: unknown
  document?: Document | null
  location?: { origin?: string }
}

export function hostWindows(): HostWindow[] {
  return [globalThis as HostWindow]
}

export function rootWindow(): HostWindow {
  return globalThis as HostWindow
}

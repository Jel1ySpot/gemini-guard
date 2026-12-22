export function hostDocument(): Document | null {
  return typeof document === 'undefined' ? null : document
}

import { matchingRequestIndices } from './match.ts'

export function currentUserTurnIndex(messages: any[], floor: { text?: string }): number {
  const indices = matchingRequestIndices(messages, floor?.text || '')
  if (!indices.length) return -1
  for (let i = indices.length - 1; i >= 0; i -= 1) {
    const idx = indices[i]!
    if (String(messages?.[idx]?.role || '').toLowerCase() === 'user') return idx
  }
  return -1
}

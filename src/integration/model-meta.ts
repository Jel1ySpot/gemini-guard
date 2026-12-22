import type { ProviderMeta } from '../request/model-detect.ts'

export function resolveProviderMeta(ctx: any, model: string): ProviderMeta {
  const providerId = String(model || '').split('/')[0] || ''
  try {
    const snap = ctx?.settings?.get?.('model-service')
    const list = snap?.values?.providers
    if (Array.isArray(list)) {
      const row = list.find((p: any) => p && p.provider === providerId)
      if (row && typeof row === 'object') {
        return {
          preset: typeof row.preset === 'string' ? row.preset : '',
          api: typeof row.api === 'string' ? row.api : '',
          base: typeof row.base === 'string' ? row.base : '',
          provider: providerId,
        }
      }
    }
  } catch {
    /* model-service may not be installed */
  }
  return { provider: providerId }
}

import { IMAGE_LIMITS } from './limits.ts'
import { dataUrlBytes, renderMessage } from './render.ts'
import { getMsgText } from '../messages/content.ts'
import { isTextLike } from '../messages/guards.ts'
import { matchingRequestIndices } from '../chat/match.ts'

export interface ImageInputResult {
  fallback: boolean
  pages: number
  bytes: number
  reason: string
}

/**
 * Pi Bot adapter for the "输入转图片" escape mode.
 * Replaces the matched user text with SVG page image segments while preserving
 * the readable text summary (`Message.content`) that Pi Bot requires.
 */
export async function imageInput(messages: any[], floor: any, fallbackLastUser = false): Promise<ImageInputResult> {
  const source = structuredClone(messages)
  let targetIndices: number[] = matchingRequestIndices(messages, floor?.text || '')
  if (!targetIndices.length && fallbackLastUser && Array.isArray(messages)) {
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i]
      if (m && String(m.role || '').toLowerCase() === 'user' && getMsgText(m).trim()) {
        targetIndices = [i]
        break
      }
    }
  }
  let pages = 0
  let bytes = 0
  try {
    if (!targetIndices.length) {
      return { fallback: true, pages: 0, bytes: 0, reason: 'latest-chat-user-floor-not-found-in-request' }
    }
    for (const index of targetIndices) {
      const message = messages[index]
      const role = String(message?.role || 'user').toLowerCase()
      if (role === 'tool' || role === 'function') continue
      const text = getMsgText(message)
      if (!text.trim()) continue
      const hasMarker = text.includes('{{LATEST_USER_INPUT}}')
      const renderedText = hasMarker ? text.replace(/\{\{\s*LATEST_USER_INPUT\s*\}\}\s*/g, '') : text
      const rendered = await renderMessage(role, renderedText)
      pages += rendered.pages
      bytes += rendered.bytes
      const keptText = hasMarker ? '{{LATEST_USER_INPUT}}\n\n' : ''
      const content = keptText + `[本轮输入已渲染为 ${rendered.pages} 张图片，请阅读图片中的文字]`
      const segments: any[] = []
      if (keptText) segments.push({ type: 'text', text: keptText })
      for (const src of rendered.images) {
        segments.push({ type: 'image', src, name: `input-${rendered.pages}.svg` })
        if (dataUrlBytes(src) > IMAGE_LIMITS.maxSingleBytes) throw new Error('单张图片超过 4 MB')
      }
      messages[index] = { ...message, content, segments }
      if (pages > IMAGE_LIMITS.maxPages) throw new Error(`图片页数超过 ${IMAGE_LIMITS.maxPages}`)
      if (bytes > IMAGE_LIMITS.maxTotalBytes) throw new Error('图片总大小超过 12 MB')
    }
    return { fallback: false, pages, bytes, reason: '' }
  } catch (error: any) {
    messages.splice(0, messages.length, ...source)
    return { fallback: true, pages: 0, bytes: 0, reason: error?.message || String(error) }
  }
}

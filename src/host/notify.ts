import { SCRIPT_NAME } from '../config/app.ts'

export type NotifyLevel = 'success' | 'info' | 'warning' | 'error' | string
export type NotifyFn = (level: NotifyLevel, message: string, title?: string) => void

let observer: NotifyFn | null = null

export function setNotifier(fn: NotifyFn | null): void {
  observer = fn
}

export interface NoticeEntry {
  level: NotifyLevel
  message: string
  title: string
  at: number
}

export const recentNotices: NoticeEntry[] = []

export function notify(level: NotifyLevel, message: string, title = SCRIPT_NAME): void {
  recentNotices.unshift({ level, message, title, at: Date.now() })
  if (recentNotices.length > 50) recentNotices.length = 50
  try {
    observer?.(level, message, title)
  } catch {
    /* never let UI notification break request processing */
  }
  const method = level === 'error' ? 'error' : level === 'warning' ? 'warn' : 'log'
  console[method](`[${SCRIPT_NAME}] ${message}`)
}

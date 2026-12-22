import { GITHUB_UPDATE_CONFIG } from '../config/app.ts'
import { runtime } from '../core/runtime.ts'
import { decodeBase64Utf8 } from './version.ts'

export interface CleanFetch {
  fn: typeof fetch
  host: unknown
}

export function getCleanFetch(): CleanFetch | null {
  const fn = globalThis.fetch
  if (typeof fn !== 'function') return null
  return { fn: fn.bind(globalThis) as typeof fetch, host: globalThis }
}

export interface MirrorTarget {
  source: string
  url: string
  isGithubApi: boolean
}

export function buildMirrorUrls(relPath: string, { manual = false }: { manual?: boolean } = {}): MirrorTarget[] {
  const { owner, repo, branch, checkIntervalMs } = GITHUB_UPDATE_CONFIG
  const encodedPath = String(relPath || '')
    .split('/')
    .filter(Boolean)
    .map(seg => encodeURIComponent(seg))
    .join('/')
  const stamp = manual ? Date.now() : Math.floor(Date.now() / checkIntervalMs)
  return [
    {
      source: 'GitHub API',
      url: 'https://api.github.com/repos/' + owner + '/' + repo + '/contents/' + encodedPath + '?ref=' + encodeURIComponent(branch),
      isGithubApi: true,
    },
    {
      source: 'GitHub Raw',
      url: 'https://raw.githubusercontent.com/' + owner + '/' + repo + '/' + encodeURIComponent(branch) + '/' + encodedPath + '?t=' + stamp,
      isGithubApi: false,
    },
    {
      source: 'jsDelivr CDN',
      url: 'https://cdn.jsdelivr.net/gh/' + owner + '/' + repo + '@' + encodeURIComponent(branch) + '/' + encodedPath,
      isGithubApi: false,
    },
    {
      source: 'TestingCF jsDelivr',
      url: 'https://testingcf.jsdelivr.net/gh/' + owner + '/' + repo + '@' + encodeURIComponent(branch) + '/' + encodedPath,
      isGithubApi: false,
    },
    {
      source: 'Fastly jsDelivr',
      url: 'https://fastly.jsdelivr.net/gh/' + owner + '/' + repo + '@' + encodeURIComponent(branch) + '/' + encodedPath,
      isGithubApi: false,
    },
  ]
}

export async function fetchJsonWithTimeout(target: MirrorTarget, { manual = false }: { manual?: boolean } = {}): Promise<any> {
  const clean = getCleanFetch()
  if (!clean) throw new Error('当前环境缺少 fetch 接口')
  const controller = typeof AbortController === 'function' ? new AbortController() : null
  let timer: ReturnType<typeof setTimeout> | null = null
  try {
    if (controller) {
      timer = setTimeout(() => {
        try {
          controller.abort(new Error('timeout'))
        } catch {
          /* ignore */
        }
      }, GITHUB_UPDATE_CONFIG.requestTimeoutMs)
    }
    const init: RequestInit = {
      method: 'GET',
      cache: manual ? 'no-store' : 'default',
      ...(controller ? { signal: controller.signal } : {}),
    }
    const response = await clean.fn.call(clean.host, target.url, init)
    if (!response || !response.ok) {
      throw new Error('HTTP ' + (response?.status || 'ERR'))
    }
    const rawText = await response.text()
    let parsed = JSON.parse(rawText)
    if (
      target.isGithubApi
      && parsed
      && typeof parsed === 'object'
      && parsed.encoding === 'base64'
      && typeof parsed.content === 'string'
      && typeof parsed.version !== 'string'
      && parsed.type !== 'script'
    ) {
      const decoded = decodeBase64Utf8(parsed.content)
      parsed = JSON.parse(decoded)
    }
    return parsed
  } finally {
    if (timer != null) clearTimeout(timer)
  }
}

export async function fetchJsonFromMirrors(relPath: string, { manual = false }: { manual?: boolean } = {}) {
  const mirrors = buildMirrorUrls(relPath, { manual })
  const errors: string[] = []
  for (const target of mirrors) {
    if (runtime.disposed) throw new Error('插件已卸载')
    try {
      const data = await fetchJsonWithTimeout(target, { manual })
      return { data, source: target.source, url: target.url }
    } catch (error: any) {
      errors.push(target.source + ': ' + (error?.message || String(error)))
    }
  }
  throw new Error('所有更新源不可达（' + errors.slice(0, 2).join('；') + '）')
}

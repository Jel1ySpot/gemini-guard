import { GITHUB_UPDATE_CONFIG, VERSION } from '../config/app.ts'
import { runtime } from '../core/runtime.ts'
import { notify } from '../host/notify.ts'
import { compareSemver, parseSemver } from './version.ts'
import { fetchJsonFromMirrors } from './fetch.ts'
import { isAutoUpdateThrottled, readUpdateCheckStamp, writeUpdateCheckStamp } from './stamp.ts'
import { setUpdateState } from './state.ts'

let boundCtx: any = null
export function bindUpdateContext(ctx: any): void {
  boundCtx = ctx
}

export async function applyPluginUpdate(): Promise<{ ok: boolean; message: string }> {
  const ctx = boundCtx
  if (!ctx) return { ok: false, message: '插件上下文尚未就绪' }
  let info: any = null
  try {
    info = ctx.plugins.list().find((p: any) => p?.manifest?.id === ctx.id)
  } catch {
    /* ignore */
  }
  const source = typeof info?.source === 'string' ? info.source : ''
  if (!source) {
    const message = '当前不是 GitHub 安装版本（开发插件或内置版本），请从插件市场或源码重新构建更新'
    setUpdateState({ status: 'manual-required', needsReload: false, message })
    return { ok: false, message }
  }
  setUpdateState({
    status: 'updated',
    needsReload: true,
    message: `正在从 ${source} 更新，稍后刷新页面生效`,
  })
  const id = ctx.id
  ctx.scheduler.after(120, async () => {
    try {
      await ctx.plugins.update(id, source)
      notify('success', '已后台更新，刷新页面后生效')
    } catch (error: any) {
      setUpdateState({ status: 'error', message: '自动更新失败：' + (error?.message || String(error)) })
      notify('warning', '自动更新失败：' + (error?.message || String(error)))
    }
  })
  return { ok: true, message: '已安排后台更新，将在重启插件后生效' }
}

export async function checkForUpdate(options: { manual?: boolean } = {}): Promise<any> {
  const manual = options?.manual === true
  if (runtime.disposed) return { ok: false, skipped: true, reason: 'disposed' }
  if (!manual && runtime.settings.autoUpdateEnabled === false) {
    return { ok: false, skipped: true, reason: 'disabled' }
  }
  if (!manual && isAutoUpdateThrottled()) {
    const stamp = readUpdateCheckStamp()
    if (stamp?.latestVersion && compareSemver(stamp.latestVersion, VERSION) <= 0) {
      setUpdateState({
        status: 'up-to-date',
        latestVersion: stamp.latestVersion,
        checkedAt: Number(stamp.checkedAt || 0),
        source: stamp.source || '',
        message: '当前 v' + VERSION + ' 已是最新（1 小时内已检查）',
      })
    }
    return { ok: false, skipped: true, reason: 'throttled' }
  }
  if (runtime.updatePromise) return runtime.updatePromise

  const task = (async () => {
    setUpdateState({
      status: 'checking',
      message: '正在通过 GitHub / CDN 镜像检查新版本...',
    })
    try {
      const manifestRes = await fetchJsonFromMirrors(GITHUB_UPDATE_CONFIG.manifestPath, { manual })
      if (runtime.disposed) return { ok: false, skipped: true, reason: 'disposed' }
      const manifest = manifestRes.data
      const remoteVersion = String(manifest?.version || '').trim()
      if (!parseSemver(remoteVersion)) throw new Error('manifest.json 缺少合法版本号')
      const cmp = compareSemver(remoteVersion, VERSION)
      writeUpdateCheckStamp({
        latestVersion: remoteVersion,
        source: manifestRes.source,
        status: cmp > 0 ? 'found-newer' : 'up-to-date',
      })
      if (cmp <= 0) {
        setUpdateState({
          status: 'up-to-date',
          latestVersion: remoteVersion,
          checkedAt: Date.now(),
          source: manifestRes.source,
          notes: String(manifest?.description || ''),
          needsReload: false,
          message: '当前 v' + VERSION + ' 已是最新版本（检查源：' + manifestRes.source + '）',
        })
        if (manual) notify('info', '当前 v' + VERSION + ' 已是最新版本')
        return { ok: true, updated: false, currentVersion: VERSION, latestVersion: remoteVersion, source: manifestRes.source }
      }
      const msg = '发现新版本 v' + remoteVersion + '（当前 v' + VERSION + '），点击「立即更新」从 GitHub 更新'
      setUpdateState({
        status: 'manual-required',
        latestVersion: remoteVersion,
        checkedAt: Date.now(),
        source: manifestRes.source,
        notes: String(manifest?.description || ''),
        needsReload: false,
        message: msg,
      })
      if (manual) notify('warning', msg)
      if (!manual && runtime.settings.autoUpdateEnabled !== false) {
        void applyPluginUpdate()
      }
      return { ok: true, updated: false, hasUpdate: true, currentVersion: VERSION, latestVersion: remoteVersion, source: manifestRes.source }
    } catch (error: any) {
      const errMsg = error?.message || String(error)
      writeUpdateCheckStamp({
        latestVersion: runtime.updateState?.latestVersion || VERSION,
        status: 'error',
      })
      const msg = (manual ? '检查更新失败：' : '云端检查暂未连上（离线不影响本插件正常拦截）：') + errMsg
      setUpdateState({
        status: 'error',
        checkedAt: Date.now(),
        needsReload: false,
        message: msg,
      })
      if (manual) notify('warning', msg)
      return { ok: false, error: errMsg }
    } finally {
      runtime.updatePromise = null
    }
  })()

  runtime.updatePromise = task
  return task
}

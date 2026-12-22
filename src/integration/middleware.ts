import { runtime, type RunStats } from '../core/runtime.ts'
import { preparePiBotRequest, cleanOutputText, type PreparedPiRequest } from './request.ts'
import { applyFetchHooks } from './fetch-hooks.ts'
import { StreamingUnmasker } from '../unmask/streaming.ts'
import { resolveProviderMeta } from './model-meta.ts'
import { notify } from '../host/notify.ts'
import { extractUnclosedPrefillPrefix } from './prefill.ts'

function syncRunHistoryRecord(stats: RunStats): void {
  const snap: RunStats = {
    ...stats,
    finishReasons: Array.isArray(stats.finishReasons) ? [...(stats.finishReasons as string[])] : [],
  }
  const existingIdx = runtime.runHistory.findIndex(item => item && item.id === snap.id)
  if (existingIdx >= 0) runtime.runHistory[existingIdx] = snap
  else {
    runtime.runHistory.unshift(snap)
    if (runtime.runHistory.length > 30) runtime.runHistory.length = 30
  }
  if (snap.requestTier === 'story' && (!runtime.lastStoryRun || (runtime.lastStoryRun.id as number) <= snap.id)) {
    runtime.lastStoryRun = snap
  }
  if (!runtime.lastRun || (runtime.lastRun.id as number) <= snap.id || snap.requestTier === 'story' || runtime.lastRun.phase === 'streaming') {
    runtime.lastRun = snap
  }
}

export interface ActiveRun {
  stats: RunStats
  update(values: Record<string, unknown>): void
  content(size: number): void
  finish(values?: Record<string, unknown>): void
}

function createRun(prepared: PreparedPiRequest): ActiveRun {
  const id = ++runtime.runSerial
  const started = Date.now()
  let finished = false
  let lastByte = started
  let lastContent = started
  const stats: RunStats = {
    id,
    time: started,
    ...prepared.summary,
    phase: 'waiting-headers',
    syntheticHit: false,
    recoveredChars: 0,
    contentConflict: false,
    endedCleanly: null,
    streamed: Boolean(prepared.request?.delta),
    headerMs: null,
    firstByteMs: null,
    firstContentMs: null,
    upstreamBytes: 0,
    upstreamRecords: 0,
    upstreamHeartbeats: 0,
    localHeartbeats: 0,
    lastByteMs: null,
    maxByteGapMs: 0,
    maxContentGapMs: 0,
    duration: 0,
    warning: '',
    protocol: 'pi-bot',
    responseFormat: 'messages',
    finishReasons: [] as string[],
  }
  const interval = setInterval(() => {
    if (finished) return
    const now = Date.now()
    stats.duration = now - started
    ;(stats as any).idleByteMs = now - lastByte
    ;(stats as any).idleContentMs = now - lastContent
    stats.warning = (now - lastByte) >= 90000
      ? (stats.headerMs === null ? '响应头尚未到达' : '上游字节静默') + ' ' + Math.floor((now - lastByte) / 1000) + ' 秒'
      : ''
    syncRunHistoryRecord(stats)
  }, 1000)
  runtime.activeRuns.set(id, { stats })
  const run: ActiveRun = {
    stats,
    update(values) {
      if (finished) return
      Object.assign(stats, values)
      stats.duration = Date.now() - started
      syncRunHistoryRecord(stats)
    },
    content(size) {
      if (finished || !size) return
      const now = Date.now()
      stats.maxContentGapMs = Math.max(Number(stats.maxContentGapMs || 0), now - lastContent)
      lastContent = now
      if (stats.firstContentMs == null) stats.firstContentMs = now - started
      stats.recoveredChars = Number(stats.recoveredChars || 0) + size
      stats.firstByteMs = stats.firstByteMs ?? now - started
      stats.phase = 'streaming'
      if (stats.headerMs == null) stats.headerMs = now - started
      stats.duration = now - started
      syncRunHistoryRecord(stats)
    },
    finish(values = {}) {
      if (finished) return
      finished = true
      clearInterval(interval)
      const now = Date.now()
      stats.duration = now - started
      ;(stats as any).idleByteMs = now - lastByte
      ;(stats as any).idleContentMs = now - lastContent
      stats.maxByteGapMs = Math.max(Number(stats.maxByteGapMs || 0), now - lastByte)
      stats.maxContentGapMs = Math.max(Number(stats.maxContentGapMs || 0), now - lastContent)
      Object.assign(stats, {
        phase: values.cancelled ? 'cancelled' : values.error || stats.error ? 'error' : 'completed',
        warning: '',
        connectionCompleted: true,
      }, values)
      if (stats.headerMs == null) stats.headerMs = stats.firstByteMs ?? stats.duration
      if (stats.firstByteMs == null && stats.recoveredChars) stats.firstByteMs = stats.firstContentMs
      runtime.activeRuns.delete(id)
      syncRunHistoryRecord(stats)
      if (stats.error && !stats.cancelled) {
        console.warn('[双马尾插件] 生成请求中断', {
          durationMs: stats.duration,
          httpStatus: stats.httpStatus,
          recoveredChars: stats.recoveredChars,
          error: stats.error,
          errorMessage: stats.errorMessage,
        })
      }
      const key = String(prepared.modelCtx?.detectedModel || prepared.request?.model || 'unknown')
      runtime.capabilities.set(key, {
        channel: key,
        observedAt: now,
        protocol: stats.protocol || 'pi-bot',
        syntheticHit: Boolean(stats.syntheticHit),
        progressive: stats.streamed ?? null,
        firstByteMs: stats.firstByteMs,
        firstContentMs: stats.firstContentMs,
        endedCleanly: stats.endedCleanly,
        error: stats.error || null,
      })
      if (runtime.capabilities.size > 20) {
        const firstKey = runtime.capabilities.keys().next().value
        if (firstKey !== undefined) runtime.capabilities.delete(firstKey)
      }
    },
  }
  syncRunHistoryRecord(stats)
  return run
}

function restorePrefill(text: string, trailingPrefillText: string): string {
  const pf = extractUnclosedPrefillPrefix(trailingPrefillText)
  if (!pf.checkHead || !text) return text
  const probeTrim = text.trimStart()
  if (probeTrim && !probeTrim.startsWith(pf.checkHead) && !probeTrim.startsWith('<')) {
    return pf.prefix + text
  }
  return text
}

export function registerGuardMiddleware(ctx: any): void {
  const middleware = async (req: any, next: (replacement?: any) => Promise<any>, meta: any) => {
    const providerMeta = resolveProviderMeta(ctx, req?.model || '')
    const prepared = await preparePiBotRequest({ request: req, origin: meta?.origin || '', providerMeta })
    const run = createRun(prepared)
    const signal: AbortSignal | undefined = meta?.signal
    const onAbort = () => {
      run.finish({ cancelled: true, endedCleanly: false })
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    if (signal?.aborted) onAbort()

    if (prepared.kind === 'bypass') {
      try {
        const result = await next(prepared.request)
        if (typeof result === 'string') {
          run.stats.upstreamBytes = result.length
          run.stats.recoveredChars = result.length
        }
        run.finish({ endedCleanly: true, semanticChecked: false, streamed: Boolean(req?.delta) })
        return result
      } catch (error: any) {
        run.finish({ endedCleanly: false, cancelled: Boolean(signal?.aborted), error: error?.message || String(error), errorMessage: String(error?.message || error).slice(0, 1024) })
        throw error
      } finally {
        signal?.removeEventListener('abort', onAbort)
      }
    }

    let syntheticHit = false
    const options = applyFetchHooks(prepared.request.options || {}, {
      toolName: prepared.toolName,
      wireEscapeAll: prepared.wireEscapeAll,
      trailingPrefillText: prepared.trailingPrefillText,
      onSyntheticHit: () => { syntheticHit = true },
    })
    const contentUnmasker = new StreamingUnmasker(true)
    const originalDelta = typeof req.delta === 'function' ? req.delta : undefined
    let streamedAccum = ''
    let streamedAny = false
    let wrappedDelta: ((text: string) => void) | undefined
    if (originalDelta) {
      wrappedDelta = (text: string) => {
        const clean = contentUnmasker.feed(text)
        run.stats.upstreamBytes = Number(run.stats.upstreamBytes || 0) + String(text || '').length
        if (clean) {
          streamedAny = true
          streamedAccum += clean
          run.content(clean.length)
          originalDelta(clean)
        }
      }
    }
    const nextRequest = {
      ...prepared.request,
      options,
      ...(wrappedDelta ? { delta: wrappedDelta } : {}),
    }
    try {
      const result = await next(nextRequest)
      let tail = ''
      if (originalDelta) {
        tail = contentUnmasker.flush()
        if (tail) {
          streamedAccum += tail
          run.content(tail.length)
          originalDelta(tail)
        }
      }
      let rawText = typeof result === 'string' ? result : ''
      if (!rawText && streamedAccum) rawText = streamedAccum
      if (!streamedAny) run.stats.recoveredChars = rawText.length
      let clean = cleanOutputText(rawText)
      clean = restorePrefill(clean, prepared.trailingPrefillText)
      if (prepared.toolName && prepared.policy?.useToolTransport) {
        // If a provider did not invoke the synthetic tool, the plain answer still works.
        const looksLikeToolPayload = /^\s*\{\s*"content"\s*:\s*"/.test(clean)
        if (looksLikeToolPayload) {
          try {
            const parsed = JSON.parse(clean)
            if (typeof parsed?.content === 'string') clean = cleanOutputText(parsed.content)
          } catch {
            /* keep raw */
          }
        }
      }
      run.finish({
        syntheticHit: Boolean(prepared.toolName) && syntheticHit,
        endedCleanly: true,
        semanticChecked: true,
        streamed: Boolean(originalDelta),
        progressive: streamedAny,
        recoveredChars: clean.length || Number(run.stats.recoveredChars || 0),
        outputMode: prepared.toolName ? 'tool' : 'plain',
      })
      return clean || result
    } catch (error: any) {
      if (originalDelta) {
        const tail = contentUnmasker.flush()
        if (tail) {
          streamedAccum += tail
          run.content(tail.length)
          originalDelta(tail)
        }
      }
      const message = error?.message || String(error)
      run.finish({
        endedCleanly: false,
        cancelled: Boolean(signal?.aborted),
        error: message.slice(0, 256),
        errorMessage: message.slice(0, 1024),
        recoveredChars: streamedAccum.length || Number(run.stats.recoveredChars || 0),
      })
      throw error
    } finally {
      signal?.removeEventListener('abort', onAbort)
    }
  }
  ctx.use('model.generate', middleware, 0)
}

export function pickBestDisplayRun() {
  const pluginOnly = runtime.settings.externalPluginEnabled === true && runtime.settings.externalPluginOnly === true
  if (runtime.activeRuns.size > 0) {
    const activeList = Array.from(runtime.activeRuns.values()).map((r: any) => r.stats as RunStats)
    if (pluginOnly) {
      return activeList.find(s => s && !s.bypassed) || activeList[activeList.length - 1] || null
    }
    const activeStory = activeList.find(s => s && s.requestTier === 'story')
    return activeStory || activeList[activeList.length - 1] || null
  }
  if (pluginOnly) {
    return runtime.runHistory.find(s => s && !s.bypassed) || runtime.runHistory[0] || runtime.lastRun || null
  }
  return runtime.runHistory.find(s => s && s.requestTier === 'story') || runtime.runHistory[0] || runtime.lastRun || null
}

export function formatRunTelemetryTag(run: RunStats | null): string {
  if (!run) return ''
  const tierTag = run.requestTier === 'story'
    ? '正文'
    : run.requestTier === 'baibai_query_rewrite'
      ? '柏宝书·向量'
      : String(run.requestTier || '').startsWith('baibai_memory')
        ? '柏宝书·记忆'
        : '插件'
  if (run.bypassed) return `${tierTag} · 未处理（直连/放行）`
  const modeTag = run.outputMode === 'tool'
    ? (run.syntheticHit ? '工具流命中' : '工具流注入')
    : (run.maintenanceMode ? '原生·维护模式' : '普通流')
  const escMap: Record<string, string> = {
    json_escape: '整包转义',
    compact: '码点转义',
    hybrid_image: '转图片',
    full_armor: '深度破盾',
    off: '未转义',
  }
  const effInput = (run.inputModeApplied || run.inputMode || 'off') as string
  const escTag = escMap[effInput] || '未转义'
  const charsTag = typeof run.recoveredChars === 'number' && run.recoveredChars > 0 ? ` · ${run.recoveredChars}字` : ''
  return `${tierTag} · ${modeTag} · ${escTag}${charsTag}`
}

export function describeRun(run: RunStats | null): string {
  const targetRun = pickBestDisplayRun() || run
  if (!targetRun) {
    if (runtime.settings.pluginEnabled === false) return '💰 当前处于「计费省流直连模式」：额外 Token 消耗已归零'
    if (runtime.settings.externalPluginEnabled === true && runtime.settings.externalPluginOnly === true) return '🧩 当前处于「只处理插件模式」：主聊天正文原样放行'
    const rLabel = ({ off: '关', clean: '1档', demote: '2档' } as Record<string, string>)[runtime.settings.routingLevel] || '1档'
    const jbOn = runtime.settings.jailbreakEnabled !== false
    const extOn = runtime.settings.extraInjectionEnabled !== false
    return `🛡 已就绪：防路由[${rLabel}] · 破甲[${jbOn ? '开' : '关'}] · 塞垃圾[${extOn ? '开' : '关'}]（详情见「日志」页签）`
  }
  const telemetry = formatRunTelemetryTag(targetRun)
  if (targetRun.bypassed) return `⏭ 已放行：${telemetry}`
  if (targetRun.phase === 'cancelled' || targetRun.cancelled) return `⏹ 已手动停止（${telemetry}）`
  if (targetRun.phase === 'error' || targetRun.error) return `⚠️ 中断：${targetRun.error || '请重试'}（${telemetry}）`
  if (targetRun.phase === 'completed' || targetRun.connectionCompleted) {
    return targetRun.endedCleanly === false && !targetRun.recoveredChars
      ? `⚠️ 未完整接收（${telemetry}）`
      : `✅ 最新完成：${telemetry}`
  }
  return (targetRun.firstContentMs == null ? '⏳ 等待首字… ' : '🟢 流式接收中… ') + `(${telemetry})`
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { VERSION, GITHUB_UPDATE_CONFIG, FALLBACK_LAUNCHER_ID } from '../config/app.ts'
import { guardCss, GUARD_STYLE_ID } from './guard-css.ts'

export const UI_STATE_EVENT = 'ufi:state-changed'

export function ensureGuardStyle(): void {
  if (typeof document === 'undefined') return
  if (document.getElementById(GUARD_STYLE_ID)) return
  const style = document.createElement('style')
  style.id = GUARD_STYLE_ID
  style.textContent = guardCss()
  document.head.appendChild(style)
}

function emitStateChanged() {
  try { window.dispatchEvent(new CustomEvent(UI_STATE_EVENT)) } catch { /* ignore */ }
}

function Switch({ on, onChange, small, label }: { on: boolean; onChange: (v: boolean) => void; small?: boolean; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      className={'gg-switch' + (small ? ' sm' : '') + (on ? ' on' : '')}
      onClick={() => onChange(!on)}
    >
      <i />
    </button>
  )
}

function Seg({ value, options, onChange, disabled }: { value: string; options: Array<{ value: string; label: string }>; onChange: (v: string) => void; disabled?: boolean }) {
  return (
    <div className="gg-seg" style={disabled ? { opacity: 0.5, pointerEvents: 'none' } : undefined}>
      {options.map(opt => (
        <button key={opt.value} type="button" className={value === opt.value ? 'on' : ''} onClick={() => onChange(opt.value)}>
          {opt.label}
        </button>
      ))}
    </div>
  )
}

function Row({ num, title, note, children, sub, extra }: { num?: string; title: React.ReactNode; note?: string; children?: React.ReactNode; sub?: boolean; extra?: React.ReactNode }) {
  return (
    <div className={'gg-row' + (sub ? ' gg-row-sub' : '')}>
      {num ? <span className="gg-num">{num}</span> : null}
      <div className="gg-row-main">
        <div className="gg-title">{title}{extra}</div>
        {note ? <div className="gg-note">{note}</div> : null}
      </div>
      {children}
    </div>
  )
}

function Card({ title, note, right, children }: { title?: string; note?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="gg-card">
      {title ? (
        <div className="gg-card-head">
          <span>{title}</span>
          {note ? <small>{note}</small> : null}
          <span style={{ flex: 1 }} />
          {right}
        </div>
      ) : null}
      <div className="gg-card-body">{children}</div>
    </div>
  )
}

function escapeHtml(str: unknown): string {
  return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
}

function buildPreviewHtml(settings: any): string {
  const masterOn = settings.pluginEnabled !== false
  const extEnabled = settings.externalPluginEnabled !== false
  if (!masterOn) return '<div class="gg-preview-title">实时生效预览</div><div>总开关已关闭：所有插件与后台请求均 0 改动原样放行。</div>'
  if (!extEnabled) return '<div class="gg-preview-title">实时生效预览</div><div>插件接管已关闭：所有正文外插件与后台请求均原样放行。</div>'
  const rText = (r: string) => ({ off: '关', clean: '1档', demote: '2档' } as Record<string, string>)[r] || r
  const iText = (m: string) => ({ off: '关', json_escape: '整包转义', compact: '码点转义', hybrid_image: '输入转图片', full_armor: '深度破盾' } as Record<string, string>)[m] || m
  const resolve = (tier: string) => {
    const isPlugin = tier !== 'story'
    const useCustom = isPlugin && settings.externalPluginPolicyMode === 'custom'
    const pick = (ov: any, main: any) => (useCustom && ov !== 'follow') ? ov : main
    const pickBool = (ov: any, main: any) => (useCustom && ov !== 'follow') ? ov === 'on' : main
    const jailbreak = pickBool(settings.externalPluginJailbreak, settings.jailbreakEnabled !== false)
    let routing = pick(settings.externalPluginRoutingLevel, settings.routingLevel)
    let extra = pickBool(settings.pluginExtraInjection, settings.extraInjectionEnabled !== false)
    let inputMode = pick(settings.pluginInputMode, settings.inputEscapeEnabled === true ? settings.inputMode : 'off')
    const conflict = pickBool(settings.pluginSanitizeThinkingConflict, settings.sanitizeThinkingConflict !== false)
    const tl = pick(settings.pluginThinkingLevel, settings.hydrogenThinkingLevel)
    const thinkingLevel = tl === 'follow' ? settings.hydrogenThinkingLevel : tl
    if (tier === 'baibai_query_rewrite') {
      extra = false
      if (inputMode === 'compact' || inputMode === 'full_armor') inputMode = 'json_escape'
      else if (inputMode === 'hybrid_image') inputMode = 'off'
    }
    if (!jailbreak) inputMode = 'off'
    return { thinkingLevel, sanitizeThinkingConflict: conflict, extraInjection: extra, routingLevel: routing, jailbreak, inputMode }
  }
  const fmt = (label: string, p: any) =>
    `<div>${label}：思考 <b>${escapeHtml(p.thinkingLevel || 'auto')}</b> · 允许原生思考 <b>${p.sanitizeThinkingConflict ? '开' : '关'}</b> · 塞垃圾 <b>${p.extraInjection ? '开' : '关'}</b> · 防路由 <b>${rText(p.routingLevel)}</b> · 破甲 <b>${p.jailbreak ? '开' : '关'}</b> · 转义 <b>${iText(p.inputMode)}</b></div>`
  return [
    '<div class="gg-preview-title">实时生效预览</div>',
    fmt('记忆/通用插件', resolve('baibai_memory')),
    fmt('向量重写', resolve('baibai_query_rewrite')),
  ].join('')
}

function renderLogItem(item: any, activeRequests: number) {
  const isStory = item.requestTier === 'story'
  const isBypassed = Boolean(item.bypassed)
  const isActive = activeRequests > 0 && item.phase !== 'completed' && item.phase !== 'error' && item.phase !== 'cancelled'
  const isErr = !isActive && (item.phase === 'error' || item.error)
  const isCancelled = !isActive && (item.phase === 'cancelled' || item.cancelled) && !(item.recoveredChars > 0)
  const cardCls = 'gg-log' + (isErr || isCancelled ? ' err' : (isBypassed ? ' bypass' : ''))
  const d = new Date(item.time || Date.now())
  const pad = (n: number) => String(n).padStart(2, '0')
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  const escMap: Record<string, string> = { json_escape: '一·整包 \\uXXXX', compact: '二·码点 ⟦U:...⟧', hybrid_image: '三·转图片', full_armor: '四·深度破盾', off: '未开启' }
  const routeMap: Record<string, string> = { off: '关', clean: '1档', demote: '2档' }
  const tierLabel = isStory ? '正文请求' : item.requestTier === 'baibai_query_rewrite' ? '柏宝书·向量重写' : String(item.requestTier || '').startsWith('baibai_memory') ? '柏宝书·记忆摘要' : item.requestTier === 'script' ? '后台脚本/辅助' : '插件/后台'
  let stateChip = <span className="gg-pill good">✅ 完成</span>
  if (isActive) stateChip = <span className="gg-pill warn">🟢 流式传输中…</span>
  else if (isErr) stateChip = <span className="gg-pill warn">⚠️ 异常 ({item.error || '中断'})</span>
  else if (isCancelled) stateChip = <span className="gg-pill">⏹ 手动停止</span>
  else if (isBypassed) stateChip = <span className="gg-pill">⏭ 原样放行 ({item.bypassReason || 'bypassed'})</span>
  let toolStatus = '未开启'
  if (isBypassed) toolStatus = '已放行 (未改动)'
  else if (item.maintenanceMode) toolStatus = 'Google原生跳过'
  else if (item.outputMode === 'tool') toolStatus = item.syntheticHit ? '✅ 已注入并命中剥壳' : (isActive ? '⏳ 已注入 (等待首包命中)' : '⚠️ 已注入但上游未调用工具')
  else if (item.transportBypassReason === 'jailbreak-disabled') toolStatus = '未开启 (破甲关)'
  else if (item.transportBypassReason && item.transportBypassReason !== 'transport-disabled') toolStatus = `未注入 (${item.transportBypassReason})`
  const effInMode = item.inputModeApplied || item.inputMode || 'off'
  const escStatus = isBypassed ? '已放行' : (escMap[effInMode] || '未开启')
  const ttftStr = item.firstContentMs != null ? (item.firstContentMs / 1000).toFixed(1) + 's' : (item.firstByteMs != null ? (item.firstByteMs / 1000).toFixed(1) + 's (首字节)' : '等待中')
  const durStr = ((item.duration || 0) / 1000).toFixed(1) + 's'
  const fmtTok = (n: any) => (typeof n === 'number' && Number.isFinite(n)) ? n.toLocaleString('en-US') : '0'
  const hasActualInTok = typeof item.actualInputTokens === 'number' && item.actualInputTokens >= 0
  const hasEstInTok = typeof item.estimatedInputTokens === 'number' && item.estimatedInputTokens > 0
  const cachedNote = (typeof item.cachedInputTokens === 'number' && item.cachedInputTokens > 0) ? ` · 缓存${fmtTok(item.cachedInputTokens)}` : ''
  const sendTokStr = hasActualInTok ? `${fmtTok(item.actualInputTokens)} tok (实测${cachedNote})` : (hasEstInTok ? `~${fmtTok(item.estimatedInputTokens)} tok (本地估算)` : '未统计')
  const addedTok = typeof item.pluginAddedInputTokens === 'number' ? item.pluginAddedInputTokens : 0
  const rawTok = typeof item.rawEstimatedInputTokens === 'number' ? item.rawEstimatedInputTokens : 0
  const injectTokStr = addedTok > 0 ? `约 +${fmtTok(addedTok)} tok (原 ~${fmtTok(rawTok)})` : `+0 tok (原 ~${fmtTok(rawTok)})`
  const libStr = `Sys:${item.textLibraryPromptMatches || 0} / User:${item.textLibraryUserMatches || 0}`
  const sysDemoteStr = item.demotedSystemCount ? `降权 ${item.demotedSystemCount} 条` : '保持原样'
  const extraNotes: string[] = []
  if (item.toolPlusArmorInjected) extraNotes.push('工具+排版协同已注入')
  if (typeof item.actualOutputTokens === 'number' && item.actualOutputTokens > 0) extraNotes.push('上游输出Token: ' + fmtTok(item.actualOutputTokens))
  if (item.finishReasons?.length) extraNotes.push('结束原因: ' + item.finishReasons.join(','))
  if (item.errorMessage) extraNotes.push('详情: ' + item.errorMessage)
  if (item.warning) extraNotes.push('提示: ' + item.warning)
  return (
    <div className={cardCls} key={item.id}>
      <div className="gg-log-top">
        <span>#{item.id}</span>
        <span className="gg-pill blue">{tierLabel}</span>
        {stateChip}
        <span className="gg-log-time">{timeStr}</span>
      </div>
      <div className="gg-log-grid">
        <div>模型/通道：<b>{item.detectedModel || item.modelProfile || '未知'}{item.maintenanceMode ? ' · 原生维护' : ''}</b></div>
        <div>思考/原生：<b>{item.thinkingLevelApplied || 'auto'} · 允许原生思考 {item.sanitizeThinkingConflictApplied ? '开' : '关'}</b></div>
        <div>防路由/破甲/塞垃圾：<b>{routeMap[item.routingLevelApplied] || '1档'} · {item.jailbreakApplied ? '开' : '关'} · {item.extraInjectionApplied ? '开' : '关'}</b></div>
        <div>工具抗截断：<b>{toolStatus}</b></div>
        <div>输入转义：<b>{escStatus}</b></div>
        {isBypassed
          ? <div>放行字数：<b>{fmtTok(item.upstreamBytes || 0)}</b> (直连未拆帧)</div>
          : <div>实收字数：<b>{item.recoveredChars || 0} 字</b> ({item.upstreamRecords || 0} 帧)</div>}
        <div>发送 Token：<b>{sendTokStr}</b></div>
        <div>注入开销（本地估算）：<b>{injectTokStr}</b></div>
        <div>首字/总耗时：<b>{ttftStr} / {durStr}</b></div>
        <div>稀释命中/Sys：<b>{libStr} · {sysDemoteStr}</b></div>
      </div>
      {extraNotes.length ? <div className="gg-log-foot">{extraNotes.join(' | ')}</div> : null}
    </div>
  )
}

function GuardApp({ api, modal, onClose }: { api: any; modal?: boolean; onClose?: () => void }) {
  const [status, setStatus] = useState<any>(null)
  const [lib, setLib] = useState<any>(null)
  const [tab, setTab] = useState('story')
  const [flash, setFlash] = useState('')
  const [libState, setLibState] = useState<{ system: string; user: string }>({ system: '', user: '' })
  const flashTimer = useRef<any>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  const notify = useCallback((text: string, ms = 2600) => {
    setFlash(text)
    if (flashTimer.current) clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlash(''), ms)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const s = await api.call('get-status')
      setStatus(s)
      return s
    } catch (e: any) {
      notify('读取状态失败：' + (e?.message || String(e)), 4000)
      return null
    }
  }, [api, notify])

  useEffect(() => {
    void refresh()
    const onState = () => { void refresh() }
    window.addEventListener(UI_STATE_EVENT, onState)
    const timer = setInterval(() => { if (!document.hidden) void refresh() }, 5000)
    return () => {
      window.removeEventListener(UI_STATE_EVENT, onState)
      clearInterval(timer)
      if (flashTimer.current) clearTimeout(flashTimer.current)
    }
  }, [refresh])

  useEffect(() => {
    if (!modal) return
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') onCloseRef.current?.() }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [modal])

  const reloadLib = useCallback(async () => {
    try {
      const data = await api.call('get-text-library')
      setLib(data)
    } catch (e: any) {
      notify('文本库读取失败：' + (e?.message || String(e)), 3500)
    }
  }, [api, notify])

  useEffect(() => {
    if (tab === 'library') void reloadLib()
  }, [tab, reloadLib])

  const update = useCallback(async (key: string, value: any) => {
    try {
      const res = await api.call('update-setting', { key, value })
      if (res?.status) setStatus(res.status)
      emitStateChanged()
    } catch (e: any) {
      notify('保存失败：' + (e?.message || String(e)), 4000)
      await refresh()
    }
  }, [api, notify, refresh])

  const switchLibSlot = async (kind: 'system' | 'user', slot: number) => {
    try {
      const data = await api.call('set-text-library-slot', { kind, slot })
      setLib(data)
    } catch (e: any) {
      notify('切换槽位失败：' + (e?.message || String(e)), 3500)
    }
  }

  const saveLib = async (kind: 'system' | 'user') => {
    if (!lib) return
    const slot = kind === 'system' ? lib.systemPromptSlot : lib.userInputSlot
    const text = kind === 'system' ? lib.systemPromptSlotText : lib.userInputSlotText
    setLibState(old => ({ ...old, [kind]: '保存中…' }))
    try {
      const data = await api.call('save-text-library-text', { kind, slot, text })
      setLib(data)
      setLibState(old => ({ ...old, [kind]: '已保存' }))
      setTimeout(() => setLibState(old => ({ ...old, [kind]: '' })), 1800)
    } catch (e: any) {
      setLibState(old => ({ ...old, [kind]: '失败：' + (e?.message || String(e)) }))
    }
  }

  if (!status) {
    return <div className="gg-root"><div className="gg-empty">正在读取插件状态…</div></div>
  }
  const s = status.settings || {}
  const masterOn = s.pluginEnabled !== false
  const modelCtx = status.modelCtx || {}
  const entries = status.entries || { floating: true, qr: true, menu: true }
  const enabledEntryCount = [entries.floating, entries.qr, entries.menu].filter(Boolean).length
  const jailbreakOn = s.jailbreakEnabled !== false
  const extEnabled = s.externalPluginEnabled !== false
  const extOnly = s.externalPluginOnly === true
  const extPolicyMode = s.externalPluginPolicyMode === 'custom' ? 'custom' : 'follow'
  const effPluginJailbreak = (s.externalPluginJailbreak === 'follow' || extPolicyMode === 'follow') ? jailbreakOn : s.externalPluginJailbreak === 'on'

  const profileLevels: Record<string, string[]> = {
    '4h': ['auto', 'low', 'medium', 'high', 'xhigh'],
    '4c': ['auto', 'low', 'medium', 'high'],
    '4n': ['auto', 'low', 'medium', 'high', 'xhigh'],
    '4a': ['auto', 'low', 'high'],
    '38f': ['auto', 'low', 'medium', 'high'],
  }
  const matchedProf = modelCtx.matchedProfile || ''
  const isProfileModel = Boolean(matchedProf && profileLevels[matchedProf])
  const allowedLevels = isProfileModel ? profileLevels[matchedProf]! : ['auto', 'low', 'medium', 'high']
  const rawLevel = isProfileModel ? (s.hydrogenThinkingLevel || 'low') : (s.otherThinkingLevel || 'low')
  let displayLevel = rawLevel
  if (!allowedLevels.includes(displayLevel)) {
    if (matchedProf === '4a') displayLevel = (displayLevel === 'high' || displayLevel === 'xhigh') ? 'high' : 'low'
    else if (displayLevel === 'xhigh') displayLevel = 'high'
    else displayLevel = allowedLevels[0]!
  }
  const storyLevelKey = isProfileModel ? 'hydrogenThinkingLevel' : 'otherThinkingLevel'

  const updateState = status.updateState || {}
  const autoUpdateOn = s.autoUpdateEnabled === true
  let updateTag = '已是最新'
  let updateTabText = autoUpdateOn ? '开' : '关'
  if (updateState.status === 'checking') { updateTag = '检查中…'; updateTabText = '…' }
  else if (updateState.status === 'updated') { updateTag = '已更新，待刷新'; updateTabText = '新' }
  else if (updateState.status === 'up-to-date') updateTag = '已是最新'
  else if (updateState.status === 'manual-required' || updateState.status === 'not-installed') { updateTag = '有新版 v' + (updateState.latestVersion || VERSION); updateTabText = '新' }
  else if (updateState.status === 'error') updateTag = '离线 / 检查失败'

  const tabs: Array<{ id: string; label: string; badge?: string }> = [
    { id: 'story', label: '正文' },
    { id: 'plugin', label: '插件', badge: !extEnabled ? '关' : (extPolicyMode === 'custom' ? '独立' : '跟随') },
    { id: 'library', label: '文本库' },
    { id: 'logs', label: '日志', badge: String((status.runHistory || []).length) },
    { id: 'entry', label: '悬浮窗设置', badge: String(enabledEntryCount) },
    { id: 'update', label: '自动更新', badge: updateTabText },
  ]

  const repoUrl = `https://github.com/${GITHUB_UPDATE_CONFIG.owner}/${GITHUB_UPDATE_CONFIG.repo}`

  return (
    <div className="gg-root">
      <div className="gg-head">
        <h1>双马尾插件 <small>v{VERSION}</small></h1>
        <span className="gg-pill good"><i className={'gg-dot' + (masterOn ? '' : ' off')} />{masterOn ? '运行中' : '已关闭 · 0 改动原样直连'}</span>
        <span className="gg-grow" />
        <button type="button" className="gg-btn" onClick={() => { void refresh().then((st: any) => {
          const mc = st?.modelCtx
          if (mc?.matchedProfile) notify(`已读取模型：${mc.detectedModel}（匹配 ${mc.matchedProfile.toUpperCase()}）`)
          else notify(mc?.detectedModel ? `通用模型：${mc.detectedModel}` : '未读取到当前模型')
        }) }}>↻ 重新读取模型</button>
        {modal ? <button type="button" className="gg-btn" onClick={() => onClose?.()}>完成</button> : null}
      </div>

      <div className="gg-model">
        <span className="gg-model-label">当前模型</span>
        <span className={'gg-model-name' + (modelCtx.detectedModel ? '' : ' muted')} title={modelCtx.detectedModel || ''}>{modelCtx.detectedModel || '未读取到 Pi Bot 当前模型'}</span>
        <span className={'gg-pill ' + (modelCtx.matchedProfile ? 'blue' : modelCtx.geminiFamily === 'no' ? 'blue' : modelCtx.geminiFamily === 'yes' ? 'good' : 'warn')}>{modelCtx.archLabel || '未知架构'}</span>
      </div>

      <div className="gg-tabs">
        {tabs.map(t => (
          <button key={t.id} type="button" className={'gg-tab' + (tab === t.id ? ' on' : '')} onClick={() => setTab(t.id)}>
            {t.label}{t.badge !== undefined ? <span className="gg-tab-cnt">{t.badge}</span> : null}
          </button>
        ))}
      </div>

      {tab === 'story' ? (
        <>
          <div className={'gg-banner' + (extEnabled && extOnly ? '' : ' gg-hidden')}>当前已在「插件」页启用「只处理插件不处理正文」，主聊天正文原样放行。</div>
          <Card>
            <Row title="总开关" extra={<span className={'gg-pill ' + (masterOn ? 'good' : 'warn')}>{masterOn ? '已开启' : '已关闭'}</span>}>
              <Switch on={masterOn} onChange={v => void update('pluginEnabled', v)} label="总开关" />
            </Row>
            <div className={masterOn ? '' : 'gg-dim'} style={masterOn ? undefined : { opacity: 0.5, pointerEvents: 'none' }}>
              <Row sub title="自动省钱" note="VERTEX 不处理">
                <Switch small on={s.autoBypassVertex !== false} onChange={v => void update('autoBypassVertex', v)} label="自动省钱" />
              </Row>
              <div style={extEnabled && extOnly ? { opacity: 0.5, pointerEvents: 'none' } : undefined}>
                <Row num="2" title="思考等级" extra={<span className={'gg-pill ' + (isProfileModel ? 'blue' : '')}>{isProfileModel ? matchedProf.toUpperCase() : '通用'}</span>}>
                  <select className="gg-select" aria-label="思考等级" value={displayLevel} onChange={e => void update(storyLevelKey, e.target.value)}>
                    {allowedLevels.map(level => <option key={level} value={level}>{level === 'auto' ? 'auto（默认）' : level}</option>)}
                  </select>
                </Row>
                <Row sub title="允许原生思考">
                  <Switch small on={s.sanitizeThinkingConflict === true} onChange={v => void update('sanitizeThinkingConflict', v)} label="允许原生思考" />
                </Row>
                <Row num="3" title="塞垃圾">
                  <Switch on={s.extraInjectionEnabled !== false} onChange={v => void update('extraInjectionEnabled', v)} label="塞垃圾" />
                </Row>
                <Row num="4" title="防路由">
                  <Seg value={s.routingLevel || 'demote'} options={[{ value: 'off', label: '关' }, { value: 'clean', label: '1档' }, { value: 'demote', label: '2档' }]} onChange={v => void update('routingLevel', v)} />
                </Row>
                <Row num="5" title="破甲" extra={!jailbreakOn ? <span className="gg-pill warn">子项已停用</span> : null}>
                  <Switch on={jailbreakOn} onChange={v => void update('jailbreakEnabled', v)} label="破甲" />
                </Row>
                <div className="gg-subbox" style={jailbreakOn ? undefined : { opacity: 0.5, pointerEvents: 'none' }}>
                  <Row sub title="5.1 工具调用抗截断" note="截断时开">
                    <Switch small on={s.toolTransport === true} onChange={v => void update('toolTransport', v)} label="工具调用抗截断" />
                  </Row>
                  <Row sub title="5.2 输入转义" note="外审道歉开">
                    <Switch small on={s.inputEscapeEnabled === true} onChange={v => void update('inputEscapeEnabled', v)} label="输入转义" />
                  </Row>
                  {s.inputEscapeEnabled === true ? (
                    <Row sub title="输入转义模式">
                      <Seg value={s.inputMode || 'json_escape'} onChange={v => void update('inputMode', v)} options={[
                        { value: 'json_escape', label: '一 · 整包转义' },
                        { value: 'compact', label: '二 · 码点转义' },
                        { value: 'hybrid_image', label: '三 · 输入转图片' },
                        { value: 'full_armor', label: '四 · 深度破盾' },
                      ]} />
                    </Row>
                  ) : null}
                  <Row sub title="5.3 尾部预填充" note="建议开启，400 道歉关闭">
                    <Switch small on={s.preserveTrailingPrefill !== false} onChange={v => void update('preserveTrailingPrefill', v)} label="尾部预填充" />
                  </Row>
                </div>
              </div>
            </div>
          </Card>
        </>
      ) : null}

      {tab === 'plugin' ? (
        <>
          {!masterOn ? <div className="gg-banner">总开关已关闭，所有正文外插件与后台请求均原样直连。</div> : null}
          <div className={masterOn ? '' : 'gg-dim'} style={masterOn ? undefined : { opacity: 0.5, pointerEvents: 'none' }}>
            <Card note="正文外插件与后台请求的独立策略">
              <Row num="1" title="对正文外插件生效">
                <Switch on={extEnabled} onChange={v => void update('externalPluginEnabled', v)} label="对正文外插件生效" />
              </Row>
              {extEnabled ? (
                <div className="gg-subbox">
                  <Row sub title="1.1 只处理插件不处理正文">
                    <Switch small on={extOnly} onChange={v => void update('externalPluginOnly', v)} label="只处理插件不处理正文" />
                  </Row>
                  <Row sub title="1.2 插件规则">
                    <Seg value={extPolicyMode} options={[{ value: 'follow', label: '跟随正文' }, { value: 'custom', label: '单独设置' }]} onChange={v => void update('externalPluginPolicyMode', v)} />
                  </Row>
                  {extPolicyMode === 'custom' ? (
                    <div className="gg-card" style={{ marginTop: 10 }}>
                      <Row title="2.1 思考等级">
                        <select className="gg-select" aria-label="插件思考等级" value={s.pluginThinkingLevel || 'low'} onChange={e => void update('pluginThinkingLevel', e.target.value)}>
                          <option value="follow">跟随正文</option>
                          <option value="auto">auto（默认）</option>
                          <option value="low">low</option>
                          <option value="medium">medium</option>
                          <option value="high">high</option>
                          <option value="xhigh">xhigh</option>
                        </select>
                      </Row>
                      <Row title="2.2 允许原生思考">
                        <Seg value={s.pluginSanitizeThinkingConflict || 'off'} options={[{ value: 'follow', label: '跟随' }, { value: 'on', label: '开' }, { value: 'off', label: '关' }]} onChange={v => void update('pluginSanitizeThinkingConflict', v)} />
                      </Row>
                      <Row title="2.3 塞垃圾">
                        <Seg value={s.pluginExtraInjection || 'off'} options={[{ value: 'follow', label: '跟随' }, { value: 'on', label: '开' }, { value: 'off', label: '关' }]} onChange={v => void update('pluginExtraInjection', v)} />
                      </Row>
                      <Row title="2.4 防路由">
                        <Seg value={s.externalPluginRoutingLevel || 'clean'} options={[{ value: 'follow', label: '跟随' }, { value: 'off', label: '关' }, { value: 'clean', label: '1档' }, { value: 'demote', label: '2档' }]} onChange={v => void update('externalPluginRoutingLevel', v)} />
                      </Row>
                      <Row title="2.5 破甲">
                        <Seg value={s.externalPluginJailbreak || 'on'} options={[{ value: 'follow', label: '跟随' }, { value: 'on', label: '开' }, { value: 'off', label: '关' }]} onChange={v => void update('externalPluginJailbreak', v)} />
                      </Row>
                      <Row title="2.6 输入转义" note="破甲关闭时不可用" extra={!effPluginJailbreak ? <span className="gg-pill warn">破甲已关</span> : null}>
                        <Seg value={s.pluginInputMode || 'off'} onChange={v => void update('pluginInputMode', v)} options={[
                          { value: 'follow', label: '跟随' },
                          { value: 'off', label: '关闭' },
                          { value: 'json_escape', label: '一 · 整包转义' },
                          { value: 'compact', label: '二 · 码点转义' },
                          { value: 'hybrid_image', label: '三 · 输入转图片' },
                          { value: 'full_armor', label: '四 · 深度破盾' },
                        ]} disabled={!effPluginJailbreak} />
                      </Row>
                    </div>
                  ) : null}
                  <div style={{ marginTop: 10 }}>
                    <div className="gg-preview" dangerouslySetInnerHTML={{ __html: buildPreviewHtml(s) }} />
                  </div>
                </div>
              ) : null}
            </Card>
          </div>
        </>
      ) : null}

      {tab === 'library' ? (
        <>
          <div className="gg-tip">内置默认文本库随机截取指定字数；槽位 1–3 可保存自定义内容。系统垫片在正文开启「塞垃圾」时注入，用户垫片通过 {'{{LATEST_USER_INPUT}}'} 占位符落位。</div>
          {!lib ? <div className="gg-empty">正在读取文本库…</div> : (
            <Card>
              <div className="gg-library">
                {(['system', 'user'] as const).map(kind => {
                  const isSystem = kind === 'system'
                  const slot = isSystem ? lib.systemPromptSlot : lib.userInputSlot
                  const text = isSystem ? lib.systemPromptSlotText : lib.userInputSlotText
                  const target = isSystem ? lib.systemPromptTargetChars : lib.userInputTargetChars
                  const defLen = isSystem ? lib.systemPromptDefaultLength : lib.userInputDefaultLength
                  const title = isSystem ? '系统提示词稀释库' : '用户输入稀释库'
                  const slotKey = isSystem ? 'systemPromptSlot' : 'userInputSlot'
                  return (
                    <div className="gg-lib-block" key={kind}>
                      <div className="gg-lib-head">
                        <div className="gg-lib-title">{title}（目标 {target} 字）</div>
                        <select className="gg-select" aria-label={title + '槽位'} value={slot} onChange={e => void switchLibSlot(kind, Number(e.target.value))}>
                          <option value={0}>0 · 内置默认</option>
                          <option value={1}>1 · 自定义槽位</option>
                          <option value={2}>2 · 自定义槽位</option>
                          <option value={3}>3 · 自定义槽位</option>
                        </select>
                      </div>
                      <textarea
                        className="gg-textarea"
                        spellCheck={false}
                        readOnly={Number(slot) === 0}
                        value={text || ''}
                        onChange={e => {
                          const next = e.target.value
                          setLib((old: any) => ({ ...old, [isSystem ? 'systemPromptSlotText' : 'userInputSlotText']: next }))
                        }}
                      />
                      <div className="gg-note" style={{ marginTop: 6 }}>
                        {Number(slot) === 0
                          ? `当前为槽位 0（内置默认，${Number(defLen || 0).toLocaleString()} 字，只读）。选择槽位 1–3 可保存自定义文本。`
                          : `当前为自定义槽位 ${slot}，发送时随机截取 ${target} 字。`}
                      </div>
                      <div className="gg-lib-actions">
                        <button type="button" className="gg-btn primary" disabled={Number(slot) === 0} onClick={() => void saveLib(kind)}>{isSystem ? '保存系统库' : '保存用户库'}</button>
                        <span className="gg-lib-state">{libState[kind]}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          )}
        </>
      ) : null}

      {tab === 'logs' ? (
        <Card
          title="实时请求日志（最近 30 条）"
          right={<button type="button" className="gg-btn" onClick={async () => { try { const res = await api.call('clear-logs'); if (res?.status) setStatus(res.status); notify('已清空请求日志') } catch (e: any) { notify('清空失败：' + e.message, 3500) } }}>清空日志</button>}
        >
          <div className="gg-logs">
            {(status.runHistory || []).length
              ? (status.runHistory || []).map((item: any) => renderLogItem(item, status.activeRequests || 0))
              : <div className="gg-empty">暂无生成记录，发送一条消息后自动在此显示详情</div>}
          </div>
        </Card>
      ) : null}

      {tab === 'entry' ? (
        <Card title="控制台入口" note="至少保留一个入口">
          <Row title="悬浮窗按钮" note="可拖到任意位置，常驻不自动收起" extra={entries.floating && enabledEntryCount <= 1 ? <span className="gg-pill">最少留 1 个</span> : null}>
            <Switch on={entries.floating} onChange={v => void update('entryFloatingEnabled', v)} label="悬浮窗按钮" />
          </Row>
          <Row title="快捷栏按钮" note="输入框上方那一排" extra={entries.qr && enabledEntryCount <= 1 ? <span className="gg-pill">最少留 1 个</span> : null}>
            <Switch on={entries.qr} onChange={v => void update('entryQrEnabled', v)} label="快捷栏按钮" />
          </Row>
          <Row title="扩展页面" note="侧栏「双马尾插件」独立页面" extra={entries.menu && enabledEntryCount <= 1 ? <span className="gg-pill">最少留 1 个</span> : null}>
            <Switch on={entries.menu} onChange={v => void update('entryMenuEnabled', v)} label="扩展页面" />
          </Row>
          <div className="gg-tip">{entries.floating
            ? (typeof document !== 'undefined' && document.getElementById(FALLBACK_LAUNCHER_ID) ? '悬浮球：已挂载 · 可拖动 / 左键打开控制台 / 右键切换总开关' : '悬浮球：等待聊天页面挂载')
            : '悬浮球：入口开关已关闭，打开开关后立刻出现'}</div>
        </Card>
      ) : null}

      {tab === 'update' ? (
        <Card>
          <div className="gg-verblock">
            <div className="gg-bigver">v{VERSION}</div>
            <div className="gg-vertag">{updateTag}</div>
          </div>
          <Row title="自动检查更新" note="每小时检查 GitHub 清单，兼容配置保留">
            <Switch on={autoUpdateOn} onChange={v => void update('autoUpdateEnabled', v)} label="自动检查更新" />
          </Row>
          <div className="gg-btns">
            <button type="button" className="gg-btn primary" disabled={updateState.status === 'checking'} onClick={async () => {
              notify('正在检查更新…')
              try {
                const res = await api.call('check-update', { manual: true })
                if (res?.status) setStatus(res.status)
                notify(res?.message || res?.status?.updateState?.message || '检查完成', 3500)
              } catch (e: any) { notify('检查失败：' + e.message, 4000) }
            }}>{updateState.status === 'checking' ? '正在检查…' : '立即检查'}</button>
            <a className="gg-btn link" href={repoUrl} target="_blank" rel="noopener noreferrer">GitHub 仓库</a>
            {updateState.status === 'manual-required' || updateState.status === 'not-installed' ? (
              <button type="button" className="gg-btn warn" onClick={async () => {
                try {
                  const res = await api.call('apply-update')
                  if (res?.status) setStatus(res.status)
                  notify(res?.message || '已安排更新', 3500)
                } catch (e: any) { notify('更新失败：' + e.message, 4000) }
              }}>立即更新</button>
            ) : null}
            {updateState.needsReload ? (
              <button type="button" className="gg-btn warn" onClick={() => { try { location.reload() } catch { /* ignore */ } }}>刷新页面生效</button>
            ) : null}
          </div>
          <div className="gg-tip">{updateState.message || ('当前 v' + VERSION + ' · 等待检查')}</div>
        </Card>
      ) : null}

      <div className="gg-foot">
        <span className="gg-health">{flash ? <span className="gg-flash">{flash}</span> : (status.statusText || '底层防路由、System 隔离与双重稀释库已默认后台常驻')}</span>
      </div>
    </div>
  )
}

export function mountGuardPage(root: HTMLElement, api: any): () => void {
  ensureGuardStyle()
  const reactRoot: Root = createRoot(root)
  reactRoot.render(<GuardApp api={api} />)
  return () => {
    try { reactRoot.unmount() } catch { /* ignore */ }
  }
}

let activeModal: { root: Root; element: HTMLElement } | null = null

export function openGuardModal(api: any): { close: () => void; element: HTMLElement } {
  ensureGuardStyle()
  if (activeModal) {
    try { activeModal.root.unmount() } catch { /* ignore */ }
    activeModal.element.remove()
    activeModal = null
  }
  const element = document.createElement('div')
  const root = createRoot(element)
  const close = () => {
    if (activeModal && activeModal.element === element) activeModal = null
    try { root.unmount() } catch { /* ignore */ }
    element.remove()
  }
  root.render(
    <div className="gg-modal-backdrop" onMouseDown={ev => { if (ev.target === ev.currentTarget) close() }}>
      <div className="gg-modal" role="dialog" aria-modal="true" aria-label="双马尾插件控制台">
        <button type="button" className="gg-modal-close" aria-label="关闭" onClick={close}>×</button>
        <GuardApp api={api} modal onClose={close} />
      </div>
    </div>
  )
  document.body.appendChild(element)
  activeModal = { root, element }
  return { close, element }
}

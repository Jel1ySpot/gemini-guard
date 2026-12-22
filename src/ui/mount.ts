import { FALLBACK_LAUNCHER_ID, LAUNCHER_ICON_DATA_URL } from '../config/app.ts'
import { createPanel, ensurePanelCss, openPanelModal, UI_STATE_EVENT, type PanelHandle } from './panel-view.ts'

const FAB_POS_KEY = 'gemini-guard:fab-pos:v1'
const FAB_SIZE = 48
const FAB_MARGIN = 6

function clampFabPos(x: number, y: number) {
  const vw = Number(window.innerWidth || 0)
  const vh = Number(window.innerHeight || 0)
  const maxX = Math.max(FAB_MARGIN, vw - FAB_SIZE - FAB_MARGIN)
  const maxY = Math.max(FAB_MARGIN, vh - FAB_SIZE - FAB_MARGIN)
  return {
    x: Math.min(maxX, Math.max(FAB_MARGIN, Math.round(Number.isFinite(x) ? x : maxX))),
    y: Math.min(maxY, Math.max(FAB_MARGIN, Math.round(Number.isFinite(y) ? y : maxY))),
  }
}

function defaultFabPos() {
  const vw = Number(window.innerWidth || 1280)
  const vh = Number(window.innerHeight || 800)
  return clampFabPos(vw - FAB_SIZE - 14, vh - FAB_SIZE - 96)
}

function readFabPos() {
  try {
    const saved = JSON.parse(localStorage.getItem(FAB_POS_KEY) || 'null')
    if (saved && typeof saved.x === 'number' && typeof saved.y === 'number') return clampFabPos(saved.x, saved.y)
  } catch {
    /* ignore */
  }
  return null
}

function saveFabPos(x: number, y: number) {
  try { localStorage.setItem(FAB_POS_KEY, JSON.stringify({ x: Math.round(x), y: Math.round(y) })) } catch { /* ignore */ }
}

export function mountExtension(root: HTMLElement, extension: any, api: any): () => void {
  ensurePanelCss()
  const listeners: Array<() => void> = []
  const cleanups: Array<() => void> = []
  const addWinListener = (name: string, fn: () => void) => {
    window.addEventListener(name, fn)
    listeners.push(() => window.removeEventListener(name, fn))
  }

  const togglePlugin = async () => {
    try {
      const status = await api.call('get-status')
      const next = !(status?.settings?.pluginEnabled !== false)
      await api.call('update-setting', { key: 'pluginEnabled', value: next })
      try { window.dispatchEvent(new CustomEvent(UI_STATE_EVENT)) } catch { /* ignore */ }
    } catch {
      /* ignore */
    }
  }

  if (extension.id === 'panel') {
    let panel: PanelHandle | null = null
    let destroyed = false
    const boot = async () => {
      try {
        const status = await api.call('get-status')
        if (destroyed) return
        if (status?.entries?.menu === false) {
          const wrap = document.createElement('div')
          wrap.style.cssText = 'padding:18px;display:flex;flex-direction:column;gap:10px;align-items:flex-start;'
          const msg = document.createElement('p')
          msg.textContent = '扩展页面入口已在悬浮窗设置中关闭。'
          msg.style.cssText = 'margin:0;color:#cbd5e1;font-size:13px;'
          const btn = document.createElement('button')
          btn.type = 'button'
          btn.className = 'primary ufi-btn'
          btn.textContent = '仍要打开控制台'
          btn.onclick = () => openPanelModal(api)
          wrap.append(msg, btn)
          root.append(wrap)
          cleanups.push(() => wrap.remove())
        } else {
          panel = createPanel(api, { modal: false, root })
        }
      } catch (error: any) {
        const p = document.createElement('p')
        p.textContent = '双马尾插件正在加载：' + (error?.message || String(error))
        root.append(p)
        cleanups.push(() => p.remove())
      }
    }
    void boot()
    const onState = () => { void (panel ? panel.refresh() : boot()) }
    addWinListener(UI_STATE_EVENT, onState)
    return () => {
      destroyed = true
      panel?.destroy()
      panel?.element.remove()
      for (const fn of listeners) fn()
      for (const fn of cleanups) fn()
    }
  }

  if (extension.id === 'composer') {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = 'ufi-composer-btn'
    button.title = '双马尾插件：左键打开控制台 / 右键切换省流直连'
    button.textContent = '🛡 双马尾'
    let currentEnabled = true
    const render = async () => {
      try {
        const status = await api.call('get-status')
        const show = status?.entries?.qr !== false
        button.style.display = show ? 'inline-flex' : 'none'
        const active = status?.settings?.pluginEnabled !== false
        const pluginOnly = active && status?.settings?.externalPluginEnabled !== false && status?.settings?.externalPluginOnly === true
        currentEnabled = active
        button.dataset.state = active ? 'on' : 'off'
        button.textContent = !active ? '💰 省流' : (pluginOnly ? '🧩 双马尾' : '🛡 双马尾')
        button.style.borderColor = active ? 'rgba(52,211,153,.55)' : 'rgba(251,191,36,.65)'
        button.style.color = active ? '#6ee7b7' : '#fcd34d'
      } catch {
        button.style.display = 'inline-flex'
      }
    }
    const onClick = (ev: Event) => {
      ev.preventDefault()
      openPanelModal(api)
    }
    const onContext = (ev: Event) => {
      ev.preventDefault()
      ev.stopPropagation()
      void togglePlugin().then(render)
    }
    button.addEventListener('click', onClick)
    button.addEventListener('contextmenu', onContext)
    root.append(button)
    void render()
    addWinListener(UI_STATE_EVENT, () => { void render() })
    return () => {
      button.removeEventListener('click', onClick)
      button.removeEventListener('contextmenu', onContext)
      button.remove()
      for (const fn of listeners) fn()
    }
  }

  if (extension.id === 'floating-host') {
    const host = document.createElement('span')
    host.style.display = 'none'
    root.append(host)
    let button: HTMLButtonElement | null = null
    let cleanupButton: (() => void) | null = null

    const unmountButton = () => {
      cleanupButton?.()
      cleanupButton = null
      button?.remove()
      button = null
    }
    const mountButton = () => {
      if (button?.isConnected) return
      unmountButton()
      const btn = document.createElement('button')
      btn.id = FALLBACK_LAUNCHER_ID
      btn.type = 'button'
      btn.setAttribute('aria-label', '打开双马尾插件控制台（拖动可移动 / 右键切换省流模式）')
      btn.innerHTML = `<img class="ufi-fab-img" alt="" src="${LAUNCHER_ICON_DATA_URL}">`
      const pos = readFabPos() || defaultFabPos()
      btn.style.left = pos.x + 'px'
      btn.style.top = pos.y + 'px'
      btn.style.right = 'auto'
      btn.style.bottom = 'auto'
      btn.dataset.state = 'on'

      let drag: { sx: number; sy: number; ox: number; oy: number; moved: boolean } | null = null
      let lastTapAt = 0
      const onDown = (ev: MouseEvent | TouchEvent) => {
        if (ev instanceof MouseEvent && ev.button !== 0) return
        const p = 'touches' in ev ? ev.touches[0] : ev
        if (!p) return
        drag = {
          sx: p.clientX, sy: p.clientY,
          ox: parseFloat(btn.style.left) || 0,
          oy: parseFloat(btn.style.top) || 0,
          moved: false,
        }
      }
      const onMove = (ev: MouseEvent | TouchEvent) => {
        if (!drag) return
        const p = 'touches' in ev ? ev.touches[0] : ev
        if (!p) return
        const dx = p.clientX - drag.sx
        const dy = p.clientY - drag.sy
        if (!drag.moved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return
        drag.moved = true
        if (ev.cancelable) ev.preventDefault()
        const next = clampFabPos(drag.ox + dx, drag.oy + dy)
        btn.style.left = next.x + 'px'
        btn.style.top = next.y + 'px'
      }
      const onUp = () => {
        if (!drag) return
        const moved = drag.moved
        drag = null
        if (moved) {
          saveFabPos(parseFloat(btn.style.left) || 0, parseFloat(btn.style.top) || 0)
          return
        }
        const now = Date.now()
        if (now - lastTapAt < 350) return
        lastTapAt = now
        openPanelModal(api)
      }
      const onContext = (ev: Event) => {
        ev.preventDefault()
        ev.stopPropagation()
        void togglePlugin().then(refreshAppearance)
      }
      btn.addEventListener('mousedown', onDown)
      btn.addEventListener('touchstart', onDown, { passive: true })
      btn.addEventListener('contextmenu', onContext)
      document.addEventListener('mousemove', onMove)
      document.addEventListener('touchmove', onMove, { passive: false })
      document.addEventListener('mouseup', onUp)
      document.addEventListener('touchend', onUp)
      document.body.appendChild(btn)
      button = btn
      cleanupButton = () => {
        btn.removeEventListener('mousedown', onDown)
        btn.removeEventListener('touchstart', onDown)
        btn.removeEventListener('contextmenu', onContext)
        document.removeEventListener('mousemove', onMove)
        document.removeEventListener('touchmove', onMove)
        document.removeEventListener('mouseup', onUp)
        document.removeEventListener('touchend', onUp)
      }
    }
    const refreshAppearance = async () => {
      try {
        const status = await api.call('get-status')
        const enabled = status?.entries?.floating !== false
        if (!enabled) { unmountButton(); return }
        mountButton()
        if (button) {
          const active = status?.settings?.pluginEnabled !== false
          const pluginOnly = active && status?.settings?.externalPluginEnabled !== false && status?.settings?.externalPluginOnly === true
          button.dataset.state = !active ? 'off' : (pluginOnly ? 'plugin' : 'on')
          button.title = active
            ? '双马尾插件：已开启（点一下打开控制台 / 拖动可移动 / 右键切换省流模式）'
            : '双马尾插件：省流直连中（点一下打开控制台 / 拖动可移动 / 右键一键开启）'
          button.style.borderColor = active ? 'rgba(52,211,153,.85)' : 'rgba(251,191,36,.9)'
          button.style.background = active ? 'linear-gradient(160deg,#0f2922,#141b27)' : 'linear-gradient(160deg,#33240d,#141b27)'
        }
      } catch {
        /* ignore */
      }
    }
    void refreshAppearance()
    addWinListener(UI_STATE_EVENT, () => { void refreshAppearance() })
    addWinListener('resize', () => {
      if (!button) return
      const x = parseFloat(button.style.left) || 0
      const y = parseFloat(button.style.top) || 0
      const clamped = clampFabPos(x, y)
      button.style.left = clamped.x + 'px'
      button.style.top = clamped.y + 'px'
    })
    return () => {
      unmountButton()
      host.remove()
      for (const fn of listeners) fn()
    }
  }

  return () => {
    for (const fn of listeners) fn()
    for (const fn of cleanups) fn()
  }
}

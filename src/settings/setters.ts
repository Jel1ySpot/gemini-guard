import { SETTINGS_SCHEMA, normalizeSchemaValue } from './schema.ts'
import { runtime } from '../core/runtime.ts'
import { notify } from '../host/notify.ts'
import { saveSettings } from './store.ts'
import { applySchemaSetting } from './apply.ts'

export function setHydrogenThinkingLevel(level: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.hydrogenThinkingLevel, level)
  return applySchemaSetting('hydrogenThinkingLevel', next, {
    ...options,
    notice: `已知 Gemini 思考等级：${next}`,
  })
}

export function setOtherThinkingLevel(level: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.otherThinkingLevel, level)
  return applySchemaSetting('otherThinkingLevel', next, {
    ...options,
    notice: `通用模型思考等级：${next}`,
  })
}

export function setSessionSaltEnabled(_enabled: boolean, options: any = {}) {
  return applySchemaSetting('sessionSaltEnabled', true, {
    ...options,
    notice: '随机 Session-ID 会话盐已默认常驻锁定开启',
  })
}

export function setSanitizeThinkingConflict(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('sanitizeThinkingConflict', next, {
    ...options,
    notice: `允许原生思考（清理预设禁思考冲突）已${next ? '开启' : '关闭'}`,
  })
}

export function setExtraInjectionEnabled(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('extraInjectionEnabled', next, {
    ...options,
    notice: next ? '塞垃圾已开启（已注入 2.2 万字稀释垫片）' : '塞垃圾已关闭（已省去 2.2 万字稀释垫片，保留锚点与排版规范）',
  })
}

export function setAutoBypassVertex(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('autoBypassVertex', next, {
    ...options,
    notice: next ? '自动省钱（原生通道直连）已开启' : '自动省钱已关闭',
  })
}

export function setRoutingLevel(level: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.routingLevel, level)
  const labels: Record<string, string> = { off: '关闭 (原样)', clean: '一级 · 文本清理', demote: '二级 · 降权隔离' }
  return applySchemaSetting('routingLevel', next, {
    ...options,
    notice: `防路由级别：${labels[next as string] || next}`,
  })
}

export function setJailbreakEnabled(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('jailbreakEnabled', next, {
    ...options,
    syncFetch: true,
    syncToolPost: true,
    notice: next ? '破甲防护已开启' : '破甲防护已关闭（工具/转义/预填充同步停用）',
  })
}

export function setToolTransport(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('toolTransport', next, {
    ...options,
    syncFetch: true,
    syncToolPost: true,
    notice: `工具调用抗截断已${next ? '开启（破甲开启时通过合成工具承载完整输出）' : '关闭'}`,
  })
}

export function setInputEscapeEnabled(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('inputEscapeEnabled', next, {
    ...options,
    syncFetch: true,
    notice: `输入转义已${next ? '开启' : '关闭'}`,
  })
}

export function setInputMode(mode: string, options: any = {}) {
  if (mode === 'off') {
    runtime.settings.inputEscapeEnabled = false
  } else if (['json_escape', 'compact', 'hybrid_image', 'full_armor'].includes(mode)) {
    runtime.settings.inputMode = mode as any
    if (options.autoEnable !== false) runtime.settings.inputEscapeEnabled = true
  } else {
    return runtime.settings.inputMode
  }
  saveSettings()
  if (options.notify !== false) {
    const names: Record<string, string> = {
      json_escape: '整包 JSON \\uXXXX 隐形转义',
      compact: '当轮输入 ⟦U:...⟧ 紧凑码点转码',
      hybrid_image: '图片渲染混合模式',
      full_armor: '全上下文高敏词 ⟦U:...⟧ + 整包 \\uXXXX 深度破盾',
    }
    notify('success', runtime.settings.inputEscapeEnabled ? `输入转义模式：${names[runtime.settings.inputMode]}` : '输入转义已关闭')
  }
  return runtime.settings.inputMode
}

export function setPreserveTrailingPrefill(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('preserveTrailingPrefill', next, {
    ...options,
    notice: `尾部预填充已${next ? '开启' : '关闭'}`,
  })
}

export function setExternalPluginEnabled(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('externalPluginEnabled', next, {
    ...options,
    syncToolPost: true,
    syncRegex: true,
    notice: `对正文外插件生效：已${next ? '开启' : '关闭'}`,
  })
}

export function setExternalPluginOnly(enabled: boolean, options: any = {}) {
  const next = enabled === true
  return applySchemaSetting('externalPluginOnly', next, {
    ...options,
    syncToolPost: true,
    syncRegex: true,
    notice: next ? '已开启：只处理插件（正文原样放行）' : '已关闭：同时保护正文与插件',
  })
}

export function setExternalPluginPolicyMode(mode: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.externalPluginPolicyMode, mode)
  return applySchemaSetting('externalPluginPolicyMode', next, {
    ...options,
    notice: next === 'custom' ? '插件策略：独立自定义' : '插件策略：跟随正文设置',
  })
}

export function setPluginThinkingLevel(level: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.pluginThinkingLevel, level)
  return applySchemaSetting('pluginThinkingLevel', next, {
    ...options,
    notice: `插件思考等级：${next}`,
  })
}

export function setPluginSessionSalt(_val: string, options: any = {}) {
  return applySchemaSetting('pluginSessionSalt', 'follow', {
    ...options,
    notice: '插件 Session-ID 会话盐已默认常驻锁定开启',
  })
}

export function setPluginSanitizeThinkingConflict(val: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.pluginSanitizeThinkingConflict, val)
  return applySchemaSetting('pluginSanitizeThinkingConflict', next, {
    ...options,
    notice: `插件允许原生思考：${next}`,
  })
}

export function setPluginExtraInjection(val: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.pluginExtraInjection, val)
  return applySchemaSetting('pluginExtraInjection', next, {
    ...options,
    notice: `插件额外注入：${next}`,
  })
}

export function setPluginRoutingLevel(level: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.externalPluginRoutingLevel, level)
  return applySchemaSetting('externalPluginRoutingLevel', next, {
    ...options,
    notice: `插件防路由级别：${next}`,
  })
}

export function setPluginJailbreak(val: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.externalPluginJailbreak, val)
  return applySchemaSetting('externalPluginJailbreak', next, {
    ...options,
    notice: `插件破甲：${next}`,
  })
}

export function setPluginInputMode(mode: string, options: any = {}) {
  const next = normalizeSchemaValue(SETTINGS_SCHEMA.pluginInputMode, mode)
  return applySchemaSetting('pluginInputMode', next, {
    ...options,
    notice: `插件输入转义：${next}`,
  })
}

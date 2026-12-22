import { VERSION, GITHUB_UPDATE_CONFIG, PANEL_ID, STYLE_ID, FALLBACK_LAUNCHER_ID, LAUNCHER_ICON_DATA_URL } from '../config/app.ts'
import { configPanelCss } from './panel-css.ts'

const PAGE_PANEL_ID = 'ufi-page-panel'
const PI_STYLE_ID = 'unicode-floor-interceptor-style-pi'
export const UI_STATE_EVENT = 'ufi:state-changed'

export function escapeHtml(str: unknown): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function ensurePanelCss(): void {
  if (typeof document === 'undefined') return
  if (document.getElementById(PI_STYLE_ID)) return
  const modalCss = configPanelCss()
  const pageCss = modalCss.replace(new RegExp('#' + PANEL_ID, 'g'), '#' + PAGE_PANEL_ID)
  const overrides = `
#${PAGE_PANEL_ID}{position:relative!important;inset:auto!important;width:100%!important;height:auto!important;display:flex!important;
  align-items:stretch!important;justify-content:center!important;padding:0!important;background:transparent!important;
  opacity:1!important;visibility:visible!important;pointer-events:auto!important;backdrop-filter:none!important;
  -webkit-backdrop-filter:none!important;color:#f1f5f9;text-align:left;}
#${PAGE_PANEL_ID} .ufi-frame{width:100%!important;max-width:860px;max-height:none!important;height:auto!important;
  transform:none!important;box-shadow:0 12px 40px rgba(0,0,0,.28);}
#${PAGE_PANEL_ID} .ufi-view{max-height:68vh;}
#${PAGE_PANEL_ID} .ufi-head{padding-top:16px;}
.ufi-library-grid{display:flex;flex-direction:column;gap:14px;padding:10px 20px 16px;}
.ufi-library-block{border:1px solid rgba(148,163,184,.16);border-radius:10px;padding:12px 12px 10px;background:rgba(148,163,184,.03);}
.ufi-library-head{display:flex;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap;}
.ufi-library-title{font-size:12.5px;font-weight:700;color:#eef2f7;flex:1;min-width:120px;}
.ufi-library-select{height:29px;padding:0 8px;border:1px solid rgba(148,163,184,.24);border-radius:7px;background:#131b26;color:#f1f5f9;font-size:11.5px;}
.ufi-library-text{width:100%;min-height:180px;resize:vertical;border:1px solid rgba(148,163,184,.22);border-radius:8px;background:#0b1119;color:#dbe4ee;padding:9px 10px;font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;outline:none;}
.ufi-library-text:focus{border-color:#10b981;}
.ufi-library-note{margin-top:6px;font-size:10.5px;color:#7a8899;line-height:1.4;}
.ufi-library-actions{display:flex;gap:8px;margin-top:8px;align-items:center;}
.ufi-composer-btn{display:inline-flex;align-items:center;gap:4px;height:30px;padding:0 10px;border-radius:7px;border:1px solid rgba(52,211,153,.55);background:rgba(15,23,42,.65);color:#6ee7b7;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;}
.ufi-composer-btn[data-state="off"]{border-color:rgba(251,191,36,.65);color:#fcd34d;}
#${FALLBACK_LAUNCHER_ID}[data-state="plugin"]{border-color:rgba(56,189,248,.85);}
`
  const style = document.createElement('style')
  style.id = PI_STYLE_ID
  style.textContent = modalCss + '\n' + pageCss + '\n' + overrides
  document.head.appendChild(style)
  // remove legacy duplicate styles if present
  document.getElementById(STYLE_ID)?.remove()
}

function panelMarkup(modal: boolean): string {
  const repoUrl = `https://github.com/${GITHUB_UPDATE_CONFIG.owner}/${GITHUB_UPDATE_CONFIG.repo}`
  return [
    '<div class="ufi-frame" role="dialog" aria-modal="' + (modal ? 'true' : 'false') + '" aria-labelledby="ufi-panel-title-' + (modal ? 'm' : 'p') + '">',
    '<header class="ufi-head">',
    '<div class="ufi-head-text">',
    '<div class="ufi-title" id="ufi-panel-title-' + (modal ? 'm' : 'p') + '">双马尾插件 · Pi Bot</div>',
    '<div class="ufi-sub"><span class="ufi-dot" data-role="headDot"></span><span data-role="headState">运行中 · 按当前策略协同保护中</span></div>',
    '</div>',
    '<span class="ufi-ver">v' + VERSION + '</span>',
    modal ? '<button class="ufi-close" type="button" data-action="close" aria-label="关闭">×</button>' : '',
    '</header>',

    '<div class="ufi-modelbox">',
    '<div class="ufi-modelbox-title">当前模型识别</div>',
    '<div class="ufi-modelrow">',
    '<span class="ufi-modelrow-label">当前模型</span>',
    '<span class="ufi-modelrow-value" data-role="detectedModelDesc">正在读取…</span>',
    '<span class="ufi-chip gray" data-role="detectedArchChip">检测中</span>',
    '<button class="ufi-btn" type="button" data-action="refreshModel">重新读取</button>',
    '</div>',
    '</div>',

    '<nav class="ufi-tabs">',
    '<button class="ufi-tab active" type="button" data-tab="story">正文</button>',
    '<button class="ufi-tab" type="button" data-tab="plugin">插件<span class="ufi-cnt" data-role="pluginTabChip">跟随</span></button>',
    '<button class="ufi-tab" type="button" data-tab="library">文本库</button>',
    '<button class="ufi-tab" type="button" data-tab="logs">日志<span class="ufi-cnt" data-role="logTabCount">0</span></button>',
    '<button class="ufi-tab" type="button" data-tab="entry">悬浮窗设置<span class="ufi-cnt" data-role="entryTabCount">3</span></button>',
    '<button class="ufi-tab" type="button" data-tab="update">自动更新<span class="ufi-cnt" data-role="updateTabState">关</span></button>',
    '</nav>',

    '<main class="ufi-views">',

    '<section class="ufi-view" data-view="story">',
    '<div class="ufi-master" data-role="masterCard">',
    '<span class="ufi-num">1</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">总开关 <span class="ufi-state" data-role="masterState">已开启</span></div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="pluginEnabled" aria-label="总开关"><i></i></label>',
    '</div>',
    '<div data-role="subControlsWrap">',
    '<div class="ufi-item ufi-sub">',
    '<span class="ufi-num">·</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">自动省钱</div><div class="ufi-item-note">VERTEX 不处理</div></div>',
    '<label class="ufi-sw sm"><input type="checkbox" data-setting="autoBypassVertex" aria-label="自动省钱"><i></i></label>',
    '</div>',
    '<div class="ufi-banner hide" data-role="pluginOnlyStoryBanner">当前已在「插件」页启用「只处理插件不处理正文」，主聊天正文原样放行。</div>',
    '<div data-role="storyOnlyControlsWrap">',
    '<div class="ufi-item">',
    '<span class="ufi-num">2</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">思考等级 <span class="ufi-chip" data-role="thinkingScopeChip">通用</span></div></div>',
    '<select class="ufi-select ufi-inline-select" data-role="storyThinkingLevel" aria-label="思考等级"></select>',
    '</div>',
    '<div class="ufi-item ufi-sub">',
    '<span class="ufi-num">·</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">允许原生思考</div></div>',
    '<label class="ufi-sw sm"><input type="checkbox" data-setting="sanitizeThinkingConflict" aria-label="允许原生思考"><i></i></label>',
    '</div>',
    '<div class="ufi-item">',
    '<span class="ufi-num">3</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">塞垃圾</div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="extraInjectionEnabled" aria-label="塞垃圾"><i></i></label>',
    '</div>',
    '<div class="ufi-item">',
    '<span class="ufi-num">4</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">防路由</div></div>',
    '<div class="ufi-seg inline">',
    '<label class="ufi-choice"><input type="radio" name="ufi-routing-level" value="off"><span>关</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-routing-level" value="clean"><span>1档</span></label>',
    '<label class="ufi-choice active"><input type="radio" name="ufi-routing-level" value="demote" checked><span>2档</span></label>',
    '</div>',
    '</div>',
    '<div class="ufi-item">',
    '<span class="ufi-num">5</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">破甲 <span class="ufi-chip warn hide" data-role="jailbreakOffBadge">子项已停用</span></div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="jailbreakEnabled" aria-label="破甲"><i></i></label>',
    '</div>',
    '<div class="ufi-fold open" data-role="jailbreakSubBox">',
    '<div class="ufi-fold-in">',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">5.1 工具调用抗截断</div><div class="ufi-fold-row-note">截断时开</div></div>',
    '<label class="ufi-sw sm"><input type="checkbox" data-setting="toolTransport" aria-label="工具调用抗截断"><i></i></label>',
    '</div>',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">5.2 输入转义</div><div class="ufi-fold-row-note">外审道歉开</div></div>',
    '<label class="ufi-sw sm"><input type="checkbox" data-setting="inputEscapeEnabled" aria-label="输入转义"><i></i></label>',
    '</div>',
    '<div class="ufi-fold" data-role="inputEscapeBox" style="padding:4px 0 8px;">',
    '<div class="ufi-modes">',
    '<label class="ufi-choice active"><input type="radio" name="ufi-input-mode" value="json_escape" checked><span>一 · 输入整包转义</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-input-mode" value="compact"><span>二 · 输入码点转义</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-input-mode" value="hybrid_image"><span>三 · 输入转图片</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-input-mode" value="full_armor"><span>四 · 深度破盾</span></label>',
    '</div>',
    '</div>',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">5.3 尾部预填充</div><div class="ufi-fold-row-note">建议开启，400 道歉关闭</div></div>',
    '<label class="ufi-sw sm"><input type="checkbox" data-setting="preserveTrailingPrefill" aria-label="尾部预填充" checked><i></i></label>',
    '</div>',
    '</div>',
    '</div>',
    '</div>',
    '</div>',
    '</section>',

    '<section class="ufi-view hide" data-view="plugin">',
    '<div class="ufi-banner hide" data-role="pluginMasterOffBanner">总开关已关闭，所有正文外插件与后台请求均原样直连。</div>',
    '<div data-role="pluginControlsWrap">',
    '<div class="ufi-item ufi-first">',
    '<span class="ufi-num">1</span>',
    '<div class="ufi-item-main"><div class="ufi-item-title">对正文外插件生效</div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="externalPluginEnabled" aria-label="对正文外插件生效"><i></i></label>',
    '</div>',
    '<div class="ufi-fold open flat" data-role="externalPluginBox">',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">1.1 只处理插件不处理正文</div></div>',
    '<label class="ufi-sw sm"><input type="checkbox" data-setting="externalPluginOnly" aria-label="只处理插件不处理正文"><i></i></label>',
    '</div>',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">1.2 插件规则</div></div>',
    '<div class="ufi-seg inline">',
    '<label class="ufi-choice active"><input type="radio" name="ufi-ext-policy-mode" value="follow" checked><span>跟随正文</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-ext-policy-mode" value="custom"><span>单独设置</span></label>',
    '</div>',
    '</div>',
    '<div class="ufi-fold ufi-plugin-card" data-role="pluginCustomBox">',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">2.1 思考等级</div></div>',
    '<select class="ufi-select ufi-inline-select" data-setting="pluginThinkingLevel" aria-label="插件思考等级">',
    '<option value="follow">跟随正文</option>',
    '<option value="auto">auto（默认）</option>',
    '<option value="low" selected>low</option>',
    '<option value="medium">medium</option>',
    '<option value="high">high</option>',
    '<option value="xhigh">xhigh</option>',
    '</select>',
    '</div>',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">2.2 允许原生思考</div></div>',
    '<div class="ufi-seg inline">',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-conflict" value="follow"><span>跟随</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-conflict" value="on"><span>开</span></label>',
    '<label class="ufi-choice active"><input type="radio" name="ufi-plugin-conflict" value="off" checked><span>关</span></label>',
    '</div>',
    '</div>',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">2.3 塞垃圾</div></div>',
    '<div class="ufi-seg inline">',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-extra-inj" value="follow"><span>跟随</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-extra-inj" value="on"><span>开</span></label>',
    '<label class="ufi-choice active"><input type="radio" name="ufi-plugin-extra-inj" value="off" checked><span>关</span></label>',
    '</div>',
    '</div>',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">2.4 防路由</div></div>',
    '<div class="ufi-seg inline">',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-routing" value="follow"><span>跟随</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-routing" value="off"><span>关</span></label>',
    '<label class="ufi-choice active"><input type="radio" name="ufi-plugin-routing" value="clean" checked><span>1档</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-routing" value="demote"><span>2档</span></label>',
    '</div>',
    '</div>',
    '<div class="ufi-fold-row">',
    '<div class="ufi-item-main"><div class="ufi-fold-row-title">2.5 破甲</div></div>',
    '<div class="ufi-seg inline">',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-jailbreak" value="follow"><span>跟随</span></label>',
    '<label class="ufi-choice active"><input type="radio" name="ufi-plugin-jailbreak" value="on" checked><span>开</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-jailbreak" value="off"><span>关</span></label>',
    '</div>',
    '</div>',
    '<div data-role="pluginInputModeRow" style="border-top:1px solid rgba(148,163,184,.1);padding-top:9px;margin-top:0;">',
    '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">',
    '<div class="ufi-fold-row-title">2.6 输入转义 <span class="ufi-chip warn hide" data-role="pluginInputOffNote">破甲已关</span></div>',
    '<div class="ufi-seg inline">',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-input-mode" value="follow"><span>跟随</span></label>',
    '<label class="ufi-choice active"><input type="radio" name="ufi-plugin-input-mode" value="off" checked><span>关闭</span></label>',
    '</div>',
    '</div>',
    '<div class="ufi-modes">',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-input-mode" value="json_escape"><span>一 · 输入整包转义</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-input-mode" value="compact"><span>二 · 输入码点转义</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-input-mode" value="hybrid_image"><span>三 · 输入转图片</span></label>',
    '<label class="ufi-choice"><input type="radio" name="ufi-plugin-input-mode" value="full_armor"><span>四 · 深度破盾</span></label>',
    '</div>',
    '</div>',
    '</div>',
    '<div class="ufi-preview" data-role="pluginLivePreview"></div>',
    '</div>',
    '</div>',
    '</section>',

    '<section class="ufi-view hide" data-view="library">',
    '<div class="ufi-sec">双重权重稀释文本库</div>',
    '<div class="ufi-tip">内置默认文本库随机截取指定字数；槽位 1–3 可保存自定义内容。系统垫片在正文开启「塞垃圾」时注入，用户垫片通过 {{LATEST_USER_INPUT}} 占位符落位。</div>',
    '<div class="ufi-library-grid">',
    '<div class="ufi-library-block">',
    '<div class="ufi-library-head">',
    '<div class="ufi-library-title">系统提示词稀释库（目标 <span data-role="sysTargetChars">14460</span> 字）</div>',
    '<select class="ufi-library-select" data-role="library-system-slot" aria-label="系统文本库槽位">',
    '<option value="0">0 · 内置默认</option><option value="1">1 · 自定义槽位</option><option value="2">2 · 自定义槽位</option><option value="3">3 · 自定义槽位</option>',
    '</select>',
    '</div>',
    '<textarea class="ufi-library-text" data-role="library-system-text" spellcheck="false"></textarea>',
    '<div class="ufi-library-note" data-role="library-system-note"></div>',
    '<div class="ufi-library-actions"><button class="ufi-btn" type="button" data-action="save-library" data-kind="system">保存系统库</button><span class="ufi-state" data-role="library-system-state"></span></div>',
    '</div>',
    '<div class="ufi-library-block">',
    '<div class="ufi-library-head">',
    '<div class="ufi-library-title">用户输入稀释库（目标 <span data-role="userTargetChars">7514</span> 字）</div>',
    '<select class="ufi-library-select" data-role="library-user-slot" aria-label="用户文本库槽位">',
    '<option value="0">0 · 内置默认</option><option value="1">1 · 自定义槽位</option><option value="2">2 · 自定义槽位</option><option value="3">3 · 自定义槽位</option>',
    '</select>',
    '</div>',
    '<textarea class="ufi-library-text" data-role="library-user-text" spellcheck="false"></textarea>',
    '<div class="ufi-library-note" data-role="library-user-note"></div>',
    '<div class="ufi-library-actions"><button class="ufi-btn" type="button" data-action="save-library" data-kind="user">保存用户库</button><span class="ufi-state" data-role="library-user-state"></span></div>',
    '</div>',
    '</div>',
    '</section>',

    '<section class="ufi-view hide" data-view="logs">',
    '<div class="ufi-log-head">',
    '<div class="ufi-sec">实时请求日志（最近 30 条）</div>',
    '<button class="ufi-btn" type="button" data-action="clearLogs" style="height:25px;padding:0 9px;font-size:11px;">清空日志</button>',
    '</div>',
    '<div class="ufi-log-list" data-role="logList">',
    '<div class="ufi-log-empty">暂无生成记录，发送一条消息后自动在此显示详情</div>',
    '</div>',
    '</section>',

    '<section class="ufi-view hide" data-view="entry">',
    '<div class="ufi-sec">控制台入口</div>',
    '<div class="ufi-tip">至少保留一个入口，关掉其余后仍能打开本面板。</div>',
    '<div class="ufi-item ufi-first" data-role="entryRow-floating">',
    '<div class="ufi-item-main"><div class="ufi-item-title">悬浮窗按钮 <span class="ufi-chip gray" data-role="entryLock-floating" style="display:none">最少留 1 个</span></div><div class="ufi-item-note">可拖到任意位置，常驻展开不自动收起</div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="entryFloatingEnabled" aria-label="悬浮窗按钮"><i></i></label>',
    '</div>',
    '<div class="ufi-item" data-role="entryRow-qr">',
    '<div class="ufi-item-main"><div class="ufi-item-title">快捷栏按钮 <span class="ufi-chip gray" data-role="entryLock-qr" style="display:none">最少留 1 个</span></div><div class="ufi-item-note">输入框上方那一排</div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="entryQrEnabled" aria-label="快捷栏按钮"><i></i></label>',
    '</div>',
    '<div class="ufi-item" data-role="entryRow-menu">',
    '<div class="ufi-item-main"><div class="ufi-item-title">扩展页面 <span class="ufi-chip gray" data-role="entryLock-menu" style="display:none">最少留 1 个</span></div><div class="ufi-item-note">侧栏「双马尾插件」独立页面</div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="entryMenuEnabled" aria-label="扩展页面"><i></i></label>',
    '</div>',
    '<div class="ufi-tip" data-role="fabStatus">悬浮球：Pi Bot 悬浮球由工作台页面托管</div>',
    '</section>',

    '<section class="ufi-view hide" data-view="update">',
    '<div class="ufi-sec">云端版本</div>',
    '<div class="ufi-verblock"><div class="ufi-bigver">v' + VERSION + '</div><div class="ufi-vertag" data-role="updateBadge">已是最新</div></div>',
    '<div class="ufi-item ufi-first">',
    '<div class="ufi-item-main"><div class="ufi-item-title">自动检查更新</div><div class="ufi-item-note">每小时检查 GitHub 清单，兼容配置保留</div></div>',
    '<label class="ufi-sw"><input type="checkbox" data-setting="autoUpdateEnabled" aria-label="自动检查更新"><i></i></label>',
    '</div>',
    '<div class="ufi-btns">',
    '<button class="ufi-btn" type="button" data-action="checkUpdate">立即检查</button>',
    '<a class="ufi-btn link" href="' + repoUrl + '" target="_blank" rel="noopener noreferrer">GitHub 仓库</a>',
    '<button class="ufi-btn warn" type="button" data-action="applyUpdate" style="display:none">立即更新</button>',
    '<button class="ufi-btn warn" type="button" data-action="reloadForUpdate" style="display:none">刷新页面生效</button>',
    '</div>',
    '<div class="ufi-tip" data-role="updateStatusText">当前 v' + VERSION + ' · 等待检查</div>',
    '</section>',
    '</main>',
    '<footer class="ufi-foot">',
    '<div class="ufi-health" data-role="status">底层防路由、System 隔离与双重稀释库已默认后台常驻</div>',
    '<div class="ufi-actions"><button class="ufi-done" type="button" data-action="close">完成</button></div>',
    '</footer>',
    '</div>',
  ].join('')
}

export interface PanelHandle {
  element: HTMLElement
  refresh(): Promise<any>
  applyStatus(status: any): void
  destroy(): void
  open?(): void
  close?(): void
}

const RADIO_KEYS: Record<string, string> = {
  'ufi-routing-level': 'routingLevel',
  'ufi-ext-policy-mode': 'externalPluginPolicyMode',
  'ufi-input-mode': 'inputMode',
  'ufi-plugin-conflict': 'pluginSanitizeThinkingConflict',
  'ufi-plugin-extra-inj': 'pluginExtraInjection',
  'ufi-plugin-routing': 'externalPluginRoutingLevel',
  'ufi-plugin-jailbreak': 'externalPluginJailbreak',
  'ufi-plugin-input-mode': 'pluginInputMode',
}

function renderLogs(status: any): string {
  const history = Array.isArray(status.runHistory) ? status.runHistory : []
  if (!history.length) return '<div class="ufi-log-empty">暂无生成记录，发送一条消息后自动在此显示详情</div>'
  const escMap: Record<string, string> = {
    json_escape: '一·整包 \\uXXXX',
    compact: '二·码点 ⟦U:...⟧',
    hybrid_image: '三·转图片',
    full_armor: '四·深度破盾',
    off: '未开启',
  }
  const routeMap: Record<string, string> = { off: '关', clean: '1档', demote: '2档' }
  return history.map((item: any) => {
    const isStory = item.requestTier === 'story'
    const isBypassed = Boolean(item.bypassed)
    const isActive = status.activeRequests > 0 && item.phase !== 'completed' && item.phase !== 'error' && item.phase !== 'cancelled'
    const isErr = !isActive && (item.phase === 'error' || item.error)
    const isCancelled = !isActive && (item.phase === 'cancelled' || item.cancelled) && !(item.recoveredChars > 0)
    const cardCls = isErr || isCancelled
      ? 'ufi-log-card err'
      : (isBypassed ? 'ufi-log-card bypass' : (isStory ? 'ufi-log-card story' : 'ufi-log-card plugin'))
    const d = new Date(item.time || Date.now())
    const pad = (n: number) => String(n).padStart(2, '0')
    const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
    const tierChip = isStory
      ? '<span class="ufi-chip">正文请求</span>'
      : item.requestTier === 'baibai_query_rewrite'
        ? '<span class="ufi-chip gray">柏宝书·向量重写</span>'
        : String(item.requestTier || '').startsWith('baibai_memory')
          ? '<span class="ufi-chip gray">柏宝书·记忆摘要</span>'
          : (item.requestTier === 'script' ? '<span class="ufi-chip gray">后台脚本/辅助</span>' : '<span class="ufi-chip gray">插件/后台</span>')
    let stateChip = '<span class="ufi-chip">✅ 完成</span>'
    if (isActive) stateChip = '<span class="ufi-chip warn">🟢 流式传输中…</span>'
    else if (isErr) stateChip = `<span class="ufi-chip warn">⚠️ 异常 (${escapeHtml(item.error || '中断')})</span>`
    else if (isCancelled) stateChip = '<span class="ufi-chip gray">⏹ 手动停止</span>'
    else if (isBypassed) stateChip = `<span class="ufi-chip gray">⏭ 原样放行 (${escapeHtml(item.bypassReason || 'bypassed')})</span>`
    let toolStatus = '未开启'
    if (isBypassed) toolStatus = '已放行 (未改动)'
    else if (item.maintenanceMode) toolStatus = 'Google原生跳过'
    else if (item.outputMode === 'tool') {
      toolStatus = item.syntheticHit
        ? '✅ 已注入并命中剥壳'
        : (isActive ? '⏳ 已注入 (等待首包命中)' : '⚠️ 已注入但上游未调用工具')
    } else if (item.transportBypassReason === 'jailbreak-disabled') toolStatus = '未开启 (破甲关)'
    else if (item.transportBypassReason && item.transportBypassReason !== 'transport-disabled') {
      toolStatus = `未注入 (${escapeHtml(item.transportBypassReason)})`
    }
    const effInMode = item.inputModeApplied || item.inputMode || 'off'
    const escStatus = isBypassed ? '已放行' : (escMap[effInMode] || '未开启')
    const ttftStr = item.firstContentMs != null
      ? (item.firstContentMs / 1000).toFixed(1) + 's'
      : (item.firstByteMs != null ? (item.firstByteMs / 1000).toFixed(1) + 's (首字节)' : '等待中')
    const durStr = ((item.duration || 0) / 1000).toFixed(1) + 's'
    const fmtTok = (n: any) => (typeof n === 'number' && Number.isFinite(n)) ? n.toLocaleString('en-US') : '0'
    const hasActualInTok = typeof item.actualInputTokens === 'number' && item.actualInputTokens >= 0
    const hasEstInTok = typeof item.estimatedInputTokens === 'number' && item.estimatedInputTokens > 0
    const cachedNote = (typeof item.cachedInputTokens === 'number' && item.cachedInputTokens > 0) ? ` · 缓存${fmtTok(item.cachedInputTokens)}` : ''
    const sendTokStr = hasActualInTok
      ? `${fmtTok(item.actualInputTokens)} tok (实测${cachedNote})`
      : (hasEstInTok ? `~${fmtTok(item.estimatedInputTokens)} tok (本地估算)` : '未统计')
    const addedTok = typeof item.pluginAddedInputTokens === 'number' ? item.pluginAddedInputTokens : 0
    const rawTok = typeof item.rawEstimatedInputTokens === 'number' ? item.rawEstimatedInputTokens : 0
    const injectTokStr = addedTok > 0 ? `约 +${fmtTok(addedTok)} tok (原 ~${fmtTok(rawTok)})` : `+0 tok (原 ~${fmtTok(rawTok)})`
    const thinkVal = item.thinkingLevelApplied || 'auto'
    const conflictVal = item.sanitizeThinkingConflictApplied ? '开' : '关'
    const routeVal = routeMap[item.routingLevelApplied] || '1档'
    const jbVal = item.jailbreakApplied ? '开' : '关'
    const extInjVal = item.extraInjectionApplied ? '开' : '关'
    const libStr = `Sys:${item.textLibraryPromptMatches || 0} / User:${item.textLibraryUserMatches || 0}`
    const sysDemoteStr = item.demotedSystemCount ? `降权 ${item.demotedSystemCount} 条` : '保持原样'
    const extraNotes: string[] = []
    if (item.toolPlusArmorInjected) extraNotes.push('工具+排版协同已注入')
    if (typeof item.actualOutputTokens === 'number' && item.actualOutputTokens > 0) extraNotes.push('上游输出Token: ' + fmtTok(item.actualOutputTokens))
    if (item.finishReasons?.length) extraNotes.push('结束原因: ' + item.finishReasons.join(','))
    if (item.errorMessage) extraNotes.push('详情: ' + item.errorMessage)
    if (item.warning) extraNotes.push('提示: ' + item.warning)
    return [
      `<div class="${cardCls}">`,
      '<div class="ufi-log-top">',
      `<span>#${item.id}</span>`,
      tierChip,
      stateChip,
      `<span class="ufi-log-time">${timeStr}</span>`,
      '</div>',
      '<div class="ufi-log-grid">',
      `<div>模型/通道：<b>${escapeHtml(item.detectedModel || item.modelProfile || '未知')}${item.maintenanceMode ? ' · 原生维护' : ''}</b></div>`,
      `<div>思考/原生：<b>${escapeHtml(thinkVal)} · 允许原生思考 ${conflictVal}</b></div>`,
      `<div>防路由/破甲/塞垃圾：<b>${routeVal} · ${jbVal} · ${extInjVal}</b></div>`,
      `<div>工具抗截断：<b>${toolStatus}</b></div>`,
      `<div>输入转义：<b>${escStatus}</b></div>`,
      isBypassed
        ? `<div>放行字数：<b>${fmtTok(item.upstreamBytes || 0)}</b> (直连未拆帧)</div>`
        : `<div>实收字数：<b>${item.recoveredChars || 0} 字</b> (${item.upstreamRecords || 0} 帧)</div>`,
      `<div>发送 Token：<b>${sendTokStr}</b></div>`,
      `<div>注入开销（本地估算）：<b>${injectTokStr}</b></div>`,
      `<div>首字/总耗时：<b>${ttftStr} / ${durStr}</b></div>`,
      `<div>稀释命中/Sys：<b>${libStr} · ${sysDemoteStr}</b></div>`,
      '</div>',
      extraNotes.length ? `<div class="ufi-log-foot">${escapeHtml(extraNotes.join(' | '))}</div>` : '',
      '</div>',
    ].join('')
  }).join('')
}

function buildPreviewHtml(settings: any, modelCtx: any): string {
  const masterOn = settings.pluginEnabled !== false
  const extEnabled = settings.externalPluginEnabled !== false
  if (!masterOn) return '<div class="ufi-preview-title">实时生效预览</div><div class="ufi-preview-line">总开关已关闭：所有插件与后台请求均 0 改动原样放行。</div>'
  if (!extEnabled) return '<div class="ufi-preview-title">实时生效预览</div><div class="ufi-preview-line">插件接管已关闭：所有正文外插件与后台请求均原样放行。</div>'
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
    let conflict = pickBool(settings.pluginSanitizeThinkingConflict, settings.sanitizeThinkingConflict !== false)
    const thinkLevel = pick(settings.pluginThinkingLevel, settings.hydrogenThinkingLevel)
    const native = tier === 'baibai_query_rewrite'
    if (native) {
      extra = false
      if (inputMode === 'compact' || inputMode === 'full_armor') inputMode = 'json_escape'
      else if (inputMode === 'hybrid_image') inputMode = 'off'
    }
    if (!jailbreak) inputMode = 'off'
    return { thinkingLevel: thinkLevel === 'follow' ? settings.hydrogenThinkingLevel : thinkLevel, sanitizeThinkingConflict: conflict, extraInjection: extra, routingLevel: routing, jailbreak, inputMode }
  }
  const fmt = (label: string, p: any) =>
    `${label}：思考 <b>${escapeHtml(p.thinkingLevel || 'auto')}</b> · 允许原生思考 <b>${p.sanitizeThinkingConflict ? '开' : '关'}</b> · 塞垃圾 <b>${p.extraInjection ? '开' : '关'}</b> · 防路由 <b>${rText(p.routingLevel)}</b> · 破甲 <b>${p.jailbreak ? '开' : '关'}</b> · 转义 <b>${iText(p.inputMode)}</b>`
  return [
    '<div class="ufi-preview-title">实时生效预览</div>',
    `<div class="ufi-preview-line">${fmt('记忆/通用插件', resolve('baibai_memory'))}</div>`,
    `<div class="ufi-preview-line">${fmt('向量重写', resolve('baibai_query_rewrite'))}</div>`,
  ].join('')
}

export function createPanel(api: any, options: { modal: boolean; root?: HTMLElement; onClose?: () => void }): PanelHandle {
  ensurePanelCss()
  const modal = options.modal
  const id = modal ? PANEL_ID : PAGE_PANEL_ID
  const existing = document.getElementById(id)
  if (existing) existing.remove()
  const panel = document.createElement('div')
  panel.id = id
  panel.setAttribute('aria-hidden', modal ? 'true' : 'false')
  panel.innerHTML = panelMarkup(modal)
  if (!modal) {
    panel.style.cssText = 'position:relative;inset:auto;width:100%;height:auto;opacity:1;visibility:visible;pointer-events:auto;background:transparent;padding:0;'
  }
  if (modal) document.body.appendChild(panel)
  else options.root!.appendChild(panel)

  let closed = false
  let currentStatus: any = null
  let currentTab = 'story'
  let libraryLoaded = false

  const q = <T extends HTMLElement = HTMLElement>(sel: string) => panel.querySelector(sel) as T | null
  const setFlash = (text: string) => {
    const el = q('[data-role="status"]')
    if (el) el.textContent = text
  }
  const setActiveTab = (name: string) => {
    currentTab = name
    panel.querySelectorAll('[data-tab]').forEach(btn => {
      btn.classList.toggle('active', (btn as HTMLElement).dataset.tab === name)
    })
    panel.querySelectorAll('[data-view]').forEach(view => {
      view.classList.toggle('hide', (view as HTMLElement).dataset.view !== name)
    })
    if (name === 'library') void loadLibrary()
  }

  async function loadLibrary() {
    try {
      const data = await api.call('get-text-library')
      applyLibrary(data)
      libraryLoaded = true
    } catch (error: any) {
      setFlash('文本库读取失败：' + (error?.message || String(error)))
    }
  }

  function applyLibrary(data: any) {
    if (!data) return
    const setVal = (role: string, value: any) => {
      const el = q(`[data-role="${role}"]`) as HTMLInputElement | HTMLTextAreaElement | null
      if (el) el.value = String(value ?? '')
    }
    const setText = (role: string, value: any) => {
      const el = q(`[data-role="${role}"]`)
      if (el) el.textContent = String(value ?? '')
    }
    setVal('library-system-slot', data.systemPromptSlot)
    setVal('library-user-slot', data.userInputSlot)
    const sysText = q('[data-role="library-system-text"]') as HTMLTextAreaElement | null
    const userText = q('[data-role="library-user-text"]') as HTMLTextAreaElement | null
    if (sysText) {
      sysText.value = String(data.systemPromptSlotText ?? '')
      sysText.readOnly = Number(data.systemPromptSlot) === 0
    }
    if (userText) {
      userText.value = String(data.userInputSlotText ?? '')
      userText.readOnly = Number(data.userInputSlot) === 0
    }
    setText('sysTargetChars', data.systemPromptTargetChars ?? 14460)
    setText('userTargetChars', data.userInputTargetChars ?? 7514)
    setText('library-system-note', Number(data.systemPromptSlot) === 0
      ? `当前为槽位 0（内置默认，${Number(data.systemPromptDefaultLength || 0).toLocaleString()} 字，只读）。选择槽位 1–3 可保存自定义文本。`
      : `当前为自定义槽位 ${data.systemPromptSlot}，发送时随机截取 ${data.systemPromptTargetChars} 字。`)
    setText('library-user-note', Number(data.userInputSlot) === 0
      ? `当前为槽位 0（内置默认，${Number(data.userInputDefaultLength || 0).toLocaleString()} 字，只读）。选择槽位 1–3 可保存自定义文本。`
      : `当前为自定义槽位 ${data.userInputSlot}，发送时随机截取 ${data.userInputTargetChars} 字。`)
    const sysBtn = q('[data-action="save-library"][data-kind="system"]') as HTMLButtonElement | null
    const userBtn = q('[data-action="save-library"][data-kind="user"]') as HTMLButtonElement | null
    if (sysBtn) sysBtn.disabled = Number(data.systemPromptSlot) === 0
    if (userBtn) userBtn.disabled = Number(data.userInputSlot) === 0
  }

  function applyStatus(status: any) {
    if (!status || closed) return
    currentStatus = status
    const s = status.settings || {}
    const masterOn = s.pluginEnabled !== false
    const setChecked = (key: string, value: boolean) => {
      const el = q(`[data-setting="${key}"]`) as HTMLInputElement | null
      if (el) el.checked = value
    }
    const setRadio = (name: string, value: string) => {
      panel.querySelectorAll(`input[name="${name}"]`).forEach(inp => {
        const checked = (inp as HTMLInputElement).value === value
        ;(inp as HTMLInputElement).checked = checked
        inp.closest('.ufi-choice')?.classList.toggle('active', checked)
      })
    }
    const toggle = (sel: string, show: boolean) => q(sel)?.classList.toggle('hide', !show)
    const toggleClass = (sel: string, cls: string, on: boolean) => q(sel)?.classList.toggle(cls, on)

    for (const key of [ 'pluginEnabled','autoBypassVertex','sanitizeThinkingConflict','extraInjectionEnabled','jailbreakEnabled','toolTransport','inputEscapeEnabled','preserveTrailingPrefill','externalPluginEnabled','externalPluginOnly','autoUpdateEnabled','entryFloatingEnabled','entryQrEnabled','entryMenuEnabled' ]) {
      setChecked(key, Boolean(s[key]))
    }
    toggleClass('[data-role="masterCard"]', 'off', !masterOn)
    q('[data-role="masterState"]')!.textContent = masterOn ? '已开启' : '已关闭'
    q('[data-role="masterState"]')!.className = 'ufi-state' + (masterOn ? '' : ' saving')
    toggleClass('[data-role="headDot"]', 'off', !masterOn)
    q('[data-role="headState"]')!.textContent = masterOn ? '运行中 · 按当前策略协同保护中' : '已关闭 · 0 改动原样直连'
    toggleClass('[data-role="subControlsWrap"]', 'ufi-disabled', !masterOn)
    toggleClass('[data-role="pluginControlsWrap"]', 'ufi-disabled', !masterOn)
    toggle('[data-role="pluginMasterOffBanner"]', masterOn)

    const modelCtx = status.modelCtx || {}
    const modelValueEl = q('[data-role="detectedModelDesc"]')!
    modelValueEl.textContent = modelCtx.detectedModel || '未读取到 Pi Bot 当前模型'
    modelValueEl.title = modelCtx.detectedModel || ''
    modelValueEl.classList.toggle('muted', !modelCtx.detectedModel)
    const archChipEl = q('[data-role="detectedArchChip"]')!
    archChipEl.textContent = modelCtx.archLabel || '未知架构'
    archChipEl.className = modelCtx.archClass || 'ufi-chip warn'

    const matchedProf = modelCtx.matchedProfile || ''
    const profileLevels: Record<string, string[]> = {
      '4h': ['auto', 'low', 'medium', 'high', 'xhigh'],
      '4c': ['auto', 'low', 'medium', 'high'],
      '4n': ['auto', 'low', 'medium', 'high', 'xhigh'],
      '4a': ['auto', 'low', 'high'],
      '38f': ['auto', 'low', 'medium', 'high'],
    }
    const isProfileModel = Boolean(matchedProf && profileLevels[matchedProf])
    const allowedLevels = isProfileModel ? profileLevels[matchedProf]! : ['auto', 'low', 'medium', 'high']
    const rawVal = isProfileModel ? (s.hydrogenThinkingLevel || 'low') : (s.otherThinkingLevel || 'low')
    let displayVal = rawVal
    if (!allowedLevels.includes(displayVal)) {
      if (matchedProf === '4a') displayVal = (displayVal === 'high' || displayVal === 'xhigh') ? 'high' : 'low'
      else if (displayVal === 'xhigh') displayVal = 'high'
      else displayVal = allowedLevels[0]!
    }
    const sel = q('[data-role="storyThinkingLevel"]') as HTMLSelectElement | null
    if (sel) {
      sel.dataset.boundKey = isProfileModel ? 'hydrogenThinkingLevel' : 'otherThinkingLevel'
      const html = allowedLevels.map(level => `<option value="${level}">${level === 'auto' ? 'auto（默认）' : level}</option>`).join('')
      if (sel.innerHTML !== html) sel.innerHTML = html
      sel.value = displayVal
    }
    q('[data-role="thinkingScopeChip"]')!.textContent = isProfileModel ? matchedProf.toUpperCase() : '通用'
    q('[data-role="thinkingScopeChip"]')!.className = 'ufi-chip ' + (isProfileModel ? '' : 'gray')

    setRadio('ufi-routing-level', s.routingLevel || 'demote')
    const jailbreakOn = s.jailbreakEnabled !== false
    toggle('[data-role="jailbreakOffBadge"]', !jailbreakOn)
    toggleClass('[data-role="jailbreakSubBox"]', 'ufi-disabled', !jailbreakOn)
    const escOn = s.inputEscapeEnabled === true
    toggleClass('[data-role="inputEscapeBox"]', 'open', escOn)
    setRadio('ufi-input-mode', s.inputMode || 'json_escape')

    const extEnabled = s.externalPluginEnabled !== false
    const extOnly = s.externalPluginOnly === true
    const extPolicyMode = s.externalPluginPolicyMode === 'custom' ? 'custom' : 'follow'
    toggleClass('[data-role="externalPluginBox"]', 'open', extEnabled)
    toggleClass('[data-role="storyOnlyControlsWrap"]', 'ufi-disabled', extEnabled && extOnly)
    toggle('[data-role="pluginOnlyStoryBanner"]', extEnabled && extOnly)
    toggleClass('[data-role="pluginCustomBox"]', 'open', extPolicyMode === 'custom')
    const pluginChip = q('[data-role="pluginTabChip"]')!
    pluginChip.textContent = !extEnabled ? '关' : (extPolicyMode === 'custom' ? '独立' : '跟随')
    pluginChip.className = 'ufi-cnt'
    setRadio('ufi-ext-policy-mode', extPolicyMode)
    const pThink = q('[data-setting="pluginThinkingLevel"]') as HTMLSelectElement | null
    if (pThink) pThink.value = s.pluginThinkingLevel || 'low'
    setRadio('ufi-plugin-conflict', s.pluginSanitizeThinkingConflict || 'off')
    setRadio('ufi-plugin-extra-inj', s.pluginExtraInjection || 'off')
    setRadio('ufi-plugin-routing', s.externalPluginRoutingLevel || 'clean')
    setRadio('ufi-plugin-jailbreak', s.externalPluginJailbreak || 'on')
    setRadio('ufi-plugin-input-mode', s.pluginInputMode || 'off')
    const effPluginJailbreak = (s.externalPluginJailbreak === 'follow' || extPolicyMode === 'follow')
      ? jailbreakOn
      : s.externalPluginJailbreak === 'on'
    toggleClass('[data-role="pluginInputModeRow"]', 'ufi-disabled', !effPluginJailbreak)
    toggle('[data-role="pluginInputOffNote"]', effPluginJailbreak)
    const previewEl = q('[data-role="pluginLivePreview"]')
    if (previewEl) previewEl.innerHTML = buildPreviewHtml(s, modelCtx)

    const entries = status.entries || { floating: true, qr: true, menu: true }
    const enabledCount = [entries.floating, entries.qr, entries.menu].filter(Boolean).length
    q('[data-role="entryTabCount"]')!.textContent = String(enabledCount)
    for (const [key, role, enabled] of [
      ['floating', 'entryFloatingEnabled', entries.floating],
      ['qr', 'entryQrEnabled', entries.qr],
      ['menu', 'entryMenuEnabled', entries.menu],
    ] as const) {
      const input = q(`[data-setting="${role}"]`) as HTMLInputElement | null
      if (input) input.checked = Boolean(enabled)
      q(`[data-role="entryRow-${key}"]`)?.classList.toggle('active', Boolean(enabled))
      const lock = q(`[data-role="entryLock-${key}"]`) as HTMLElement | null
      if (lock) lock.style.display = enabled && enabledCount <= 1 ? 'inline-flex' : 'none'
    }
    q('[data-role="fabStatus"]')!.textContent = entries.floating
      ? (document.getElementById(FALLBACK_LAUNCHER_ID) ? '悬浮球：已挂载 · 可拖动 / 左键打开控制台 / 右键切换总开关' : '悬浮球：等待聊天页面挂载')
      : '悬浮球：入口开关已关闭，打开开关后立刻出现'

    const st = status.updateState || {}
    const autoUpdateOn = s.autoUpdateEnabled !== false
    let tagText = '已是最新'
    let tabText = autoUpdateOn ? '开' : '关'
    if (st.status === 'checking') { tagText = '检查中…'; tabText = '…' }
    else if (st.status === 'updated') { tagText = '已更新，待刷新'; tabText = '新' }
    else if (st.status === 'up-to-date') tagText = '已是最新'
    else if (st.status === 'manual-required' || st.status === 'not-installed') { tagText = '有新版 v' + (st.latestVersion || VERSION); tabText = '新' }
    else if (st.status === 'error') tagText = '离线 / 检查失败'
    q('[data-role="updateBadge"]')!.textContent = tagText
    q('[data-role="updateTabState"]')!.textContent = tabText
    q('[data-role="updateStatusText"]')!.textContent = st.message || ('当前 v' + VERSION + ' · 等待检查')
    const checkBtn = q('[data-action="checkUpdate"]') as HTMLButtonElement | null
    if (checkBtn) {
      checkBtn.disabled = st.status === 'checking'
      checkBtn.textContent = st.status === 'checking' ? '正在检查…' : '立即检查'
    }
    const applyBtn = q('[data-action="applyUpdate"]') as HTMLButtonElement | null
    if (applyBtn) applyBtn.style.display = (st.status === 'manual-required' || st.status === 'not-installed') ? 'inline-flex' : 'none'
    const reloadBtn = q('[data-action="reloadForUpdate"]') as HTMLButtonElement | null
    if (reloadBtn) {
      reloadBtn.style.display = st.needsReload ? 'inline-flex' : 'none'
      reloadBtn.style.alignItems = 'center'
    }

    q('[data-role="logTabCount"]')!.textContent = String((status.runHistory || []).length)
    const logList = q('[data-role="logList"]')
    if (logList) logList.innerHTML = renderLogs(status)
    q('[data-role="status"]')!.textContent = status.statusText || '底层防路由、System 隔离与双重稀释库已默认后台常驻'
  }

  async function refresh() {
    try {
      const status = await api.call('get-status')
      applyStatus(status)
      return status
    } catch (error: any) {
      setFlash('读取状态失败：' + (error?.message || String(error)))
      return null
    }
  }

  async function updateSetting(key: string, value: any) {
    try {
      setFlash('正在保存…')
      const res = await api.call('update-setting', { key, value })
      if (res?.status) applyStatus(res.status)
      setFlash(res?.status?.statusText || '已保存')
      try { window.dispatchEvent(new CustomEvent(UI_STATE_EVENT)) } catch { /* ignore */ }
    } catch (error: any) {
      setFlash('保存失败：' + (error?.message || String(error)))
      await refresh()
    }
  }

  function close() {
    if (closed) return
    closed = true
    panel.removeEventListener('click', onClick)
    panel.removeEventListener('change', onChange)
    document.removeEventListener('keydown', onKey, true)
    if (modal) panel.remove()
    options.onClose?.()
  }

  function onKey(ev: KeyboardEvent) {
    if (ev.key === 'Escape' && modal) close()
  }

  function onClick(ev: Event) {
    const target = ev.target as HTMLElement | null
    if (!target) return
    if (modal && target === panel) { close(); return }
    const tabBtn = target.closest('[data-tab]') as HTMLElement | null
    if (tabBtn) { setActiveTab(tabBtn.dataset.tab || 'story'); return }
    const actionEl = target.closest('[data-action]') as HTMLElement | null
    if (!actionEl) return
    const action = actionEl.dataset.action
    if (action === 'close') { close(); return }
    if (action === 'refreshModel') {
      void refresh().then((st: any) => {
        const mc = st?.modelCtx
        if (mc?.matchedProfile) setFlash(`已读取模型：${mc.detectedModel}（匹配 ${mc.matchedProfile.toUpperCase()}）`)
        else setFlash(mc?.detectedModel ? `通用模型：${mc.detectedModel}` : '未读取到当前模型')
      })
      return
    }
    if (action === 'clearLogs') {
      void api.call('clear-logs').then((res: any) => { if (res?.status) applyStatus(res.status); setFlash('已清空请求日志') }).catch((e: any) => setFlash('清空失败：' + e.message))
      return
    }
    if (action === 'checkUpdate') {
      setFlash('正在检查更新…')
      void api.call('check-update', { manual: true }).then((res: any) => { if (res?.status) applyStatus(res.status); setFlash(res?.message || (res?.status?.updateState?.message || '检查完成')) }).catch((e: any) => setFlash('检查失败：' + e.message))
      return
    }
    if (action === 'applyUpdate') {
      setFlash('正在安排更新…')
      void api.call('apply-update').then((res: any) => { if (res?.status) applyStatus(res.status); setFlash(res?.message || '已安排更新') }).catch((e: any) => setFlash('更新失败：' + e.message))
      return
    }
    if (action === 'reloadForUpdate') {
      try { window.location.reload() } catch { /* ignore */ }
      return
    }
    if (action === 'save-library') {
      const kind = actionEl.dataset.kind === 'user' ? 'user' : 'system'
      const slotSel = q(`[data-role="library-${kind}-slot"]`) as HTMLSelectElement | null
      const textarea = q(`[data-role="library-${kind}-text"]`) as HTMLTextAreaElement | null
      const stateEl = q(`[data-role="library-${kind}-state"]`)
      if (!textarea || !slotSel) return
      if (stateEl) stateEl.textContent = '保存中…'
      void api.call('save-text-library-text', { kind, slot: Number(slotSel.value), text: textarea.value })
        .then((data: any) => {
          applyLibrary(data)
          if (stateEl) stateEl.textContent = '已保存'
          setTimeout(() => { if (stateEl) stateEl.textContent = '' }, 1800)
        })
        .catch((e: any) => { if (stateEl) stateEl.textContent = '失败：' + e.message })
    }
  }

  function onChange(ev: Event) {
    const target = ev.target as HTMLInputElement | HTMLSelectElement | null
    if (!target) return
    if (target.matches('[data-role="library-system-slot"], [data-role="library-user-slot"]')) {
      const kind = target.dataset.role === 'library-user-slot' ? 'user' : 'system'
      void api.call('set-text-library-slot', { kind, slot: Number(target.value) })
        .then((data: any) => applyLibrary(data))
        .catch((e: any) => setFlash('切换槽位失败：' + e.message))
      return
    }
    if (target.matches('[data-setting]')) {
      const key = target.dataset.setting!
      if (key === 'storyThinkingLevel') return
      const value = target.type === 'checkbox' ? (target as HTMLInputElement).checked : target.value
      void updateSetting(key, value)
      return
    }
    if (target.matches('[data-role="storyThinkingLevel"]')) {
      const key = target.dataset.boundKey === 'otherThinkingLevel' ? 'otherThinkingLevel' : 'hydrogenThinkingLevel'
      void updateSetting(key, target.value)
      return
    }
    if (target.matches('input[type="radio"]')) {
      const name = target.getAttribute('name') || ''
      const key = RADIO_KEYS[name]
      if (key) void updateSetting(key, target.value)
    }
  }

  panel.addEventListener('click', onClick)
  panel.addEventListener('change', onChange)
  document.addEventListener('keydown', onKey, true)
  setActiveTab('story')
  void refresh()

  if (modal) {
    panel.classList.add('visible')
    requestAnimationFrame(() => {
      panel.classList.add('visible')
      panel.setAttribute('aria-hidden', 'false')
      const h = (window.innerHeight || 0)
      if (h > 0) panel.style.setProperty('--ufi-viewport-height', Math.round(h) + 'px')
    })
  } else {
    panel.classList.add('visible')
  }

  return {
    element: panel,
    refresh,
    applyStatus,
    destroy: close,
    open() {
      if (modal) {
        panel.classList.add('visible')
        panel.setAttribute('aria-hidden', 'false')
        void refresh()
      }
    },
    close() {
      if (modal) {
        panel.classList.remove('visible')
        panel.setAttribute('aria-hidden', 'true')
        close()
      }
    },
  }
}

export function openPanelModal(api: any): PanelHandle {
  const current = document.getElementById(PANEL_ID)
  if (current) current.remove()
  return createPanel(api, { modal: true })
}

import { FALLBACK_LAUNCHER_ID } from '../config/app.ts'

export const GUARD_STYLE_ID = 'gemini-guard-style'

export function guardCss(): string {
  return `
.gg-root{width:100%;max-width:980px;margin:0 auto;color:var(--fg, #172239);font:inherit;display:flex;flex-direction:column;gap:14px;}
.gg-root *{box-sizing:border-box;}
.gg-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;}
.gg-head h1{margin:0;font-size:22px;font-weight:650;display:flex;align-items:center;gap:8px;}
.gg-head h1 small{font:500 12px/19px ui-monospace,monospace;color:var(--muted);background:var(--soft);padding:0 7px;border-radius:6px;}
.gg-head .gg-grow{flex:1;min-width:8px;}
.gg-pill{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;background:var(--soft);color:var(--muted);font-size:12px;font-weight:600;white-space:nowrap;}
.gg-pill.good{color:#199765;background:color-mix(in srgb, #26af7c 14%, transparent);}
.gg-pill.warn{color:#b26a00;background:color-mix(in srgb, #f59e0b 16%, transparent);}
.gg-pill.blue{color:var(--blue);background:var(--selected);}
.gg-dot{width:7px;height:7px;border-radius:50%;background:#26af7c;display:inline-block;}
.gg-dot.off{background:#f59e0b;}
.gg-model{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:10px 12px;border:1px solid var(--line);border-radius:12px;background:var(--side);}
.gg-model-label{font-size:12px;color:var(--muted);white-space:nowrap;}
.gg-model-name{font-size:13px;font-weight:600;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:420px;}
.gg-model-name.muted{color:var(--muted);font-weight:500;}
.gg-tabs{display:flex;gap:6px;flex-wrap:wrap;padding-bottom:8px;border-bottom:1px solid var(--line);}
.gg-tab{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:9px;border:0;background:transparent;color:var(--muted);font:inherit;font-size:13px;font-weight:600;cursor:pointer;transition:background .15s,color .15s;}
.gg-tab:hover{background:var(--soft);color:var(--fg);}
.gg-tab.on{background:var(--selected);color:var(--blue);}
.gg-tab-cnt{display:inline-flex;align-items:center;justify-content:center;min-width:17px;height:17px;padding:0 5px;border-radius:6px;background:var(--soft);color:var(--muted);font-size:10.5px;font-weight:700;}
.gg-tab.on .gg-tab-cnt{background:var(--bg);color:var(--blue);}
.gg-card{background:var(--bg);border:1px solid var(--line);border-radius:14px;box-shadow:var(--shadow);overflow:hidden;}
.gg-card-head{display:flex;align-items:center;gap:8px;padding:11px 16px;border-bottom:1px solid var(--line);background:var(--side);font-size:13px;font-weight:650;color:var(--fg);}
.gg-card-head small{font-weight:500;color:var(--muted);}
.gg-card-body{padding:0;}
.gg-row{display:flex;align-items:center;gap:12px;padding:12px 16px;border-top:1px solid var(--line);}
.gg-row:first-child{border-top:0;}
.gg-row-sub{padding:9px 16px 9px 32px;background:color-mix(in srgb, var(--side) 55%, transparent);}
.gg-row-main{flex:1;min-width:0;}
.gg-title{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:600;color:var(--fg);line-height:1.35;}
.gg-title .gg-num{font-size:11.5px;font-weight:700;color:var(--muted);font-variant-numeric:tabular-nums;min-width:12px;}
.gg-note{margin-top:2px;font-size:12px;color:var(--muted);line-height:1.4;}
.gg-subbox{margin:0;border-top:1px dashed var(--line);padding:4px 16px 10px 28px;background:color-mix(in srgb, var(--side) 45%, transparent);}
.gg-subbox .gg-row{padding:8px 0;border-top:1px dashed var(--line);}
.gg-subbox .gg-row:first-child{border-top:0;}
.gg-subbox .gg-row-sub{padding-left:0;background:transparent;}
.gg-seg{display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:9px;background:var(--soft);flex-wrap:wrap;}
.gg-seg button{border:0;background:transparent;color:var(--muted);font:inherit;font-size:12px;font-weight:600;padding:5px 9px;border-radius:7px;cursor:pointer;white-space:nowrap;}
.gg-seg button:hover{color:var(--fg);}
.gg-seg button.on{background:var(--bg);color:var(--blue);box-shadow:0 1px 3px rgba(15,23,42,.12);}
.gg-switch{position:relative;width:40px;height:23px;border-radius:999px;border:0;background:var(--line);padding:0;cursor:pointer;flex:none;transition:background .16s;}
.gg-switch i{position:absolute;top:3px;left:3px;width:17px;height:17px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.28);transition:transform .16s;}
.gg-switch.on{background:var(--blue);}
.gg-switch.on i{transform:translateX(17px);}
.gg-switch.sm{width:34px;height:20px;}
.gg-switch.sm i{width:14px;height:14px;}
.gg-switch.sm.on i{transform:translateX(14px);}
.gg-select,.gg-input,.gg-textarea{font:inherit;font-size:12.5px;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:8px;padding:6px 9px;outline:none;}
.gg-select:focus,.gg-input:focus,.gg-textarea:focus{outline:2px solid var(--blue);}
.gg-select{min-width:112px;cursor:pointer;}
.gg-textarea{width:100%;min-height:220px;resize:vertical;font:12px/1.55 ui-monospace,SFMono-Regular,Menlo,monospace;}
.gg-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid var(--line);background:var(--side);color:var(--fg);font:inherit;font-size:12.5px;font-weight:600;padding:6px 12px;border-radius:8px;cursor:pointer;transition:background .15s,color .15s;white-space:nowrap;}
.gg-btn:hover:not(:disabled){background:var(--soft);}
.gg-btn:disabled{opacity:.5;cursor:default;}
.gg-btn.primary{background:var(--blue);color:#fff;border-color:transparent;}
.gg-btn.primary:hover:not(:disabled){filter:brightness(1.05);background:var(--blue);}
.gg-btn.warn{background:#f59e0b;color:#1c1917;border-color:transparent;}
.gg-btn.link{border-color:transparent;background:transparent;color:var(--blue);padding:6px 4px;}
.gg-banner{padding:9px 12px;border-radius:9px;border:1px solid color-mix(in srgb, #f59e0b 40%, var(--line));background:color-mix(in srgb, #f59e0b 10%, transparent);color:var(--fg);font-size:12px;line-height:1.45;}
.gg-banner.info{border-color:color-mix(in srgb, var(--blue) 35%, var(--line));background:color-mix(in srgb, var(--blue) 9%, transparent);}
.gg-preview{padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--side);font-size:12px;line-height:1.55;color:var(--muted);}
.gg-preview-title{font-size:11px;font-weight:700;letter-spacing:.04em;color:var(--muted);margin-bottom:4px;}
.gg-preview b{color:var(--fg);font-weight:600;}
.gg-library{display:flex;flex-direction:column;gap:12px;padding:14px 16px;}
.gg-lib-block{border:1px solid var(--line);border-radius:10px;padding:12px;background:var(--side);}
.gg-lib-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px;}
.gg-lib-title{flex:1;min-width:160px;font-size:13px;font-weight:600;}
.gg-lib-actions{display:flex;align-items:center;gap:8px;margin-top:8px;}
.gg-lib-state{font-size:12px;color:#199765;}
.gg-logs{display:flex;flex-direction:column;gap:10px;padding:12px;}
.gg-log{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--side);border-left:3px solid var(--blue);}
.gg-log.bypass{border-left-color:var(--faint);}
.gg-log.err{border-left-color:#f59e0b;}
.gg-log-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;font-weight:600;}
.gg-log-time{margin-left:auto;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums;}
.gg-log-grid{margin-top:7px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 12px;font-size:12px;color:var(--muted);line-height:1.45;}
.gg-log-grid b{color:var(--fg);font-weight:600;}
.gg-log-foot{margin-top:6px;padding-top:6px;border-top:1px dashed var(--line);font-size:11px;color:var(--muted);line-height:1.4;word-break:break-word;}
.gg-empty{padding:28px 16px;text-align:center;font-size:12.5px;color:var(--muted);}
.gg-foot{display:flex;align-items:center;gap:10px;padding:4px 2px 10px;font-size:12px;color:var(--muted);flex-wrap:wrap;}
.gg-foot .gg-health{flex:1;min-width:180px;}
.gg-flash{color:var(--blue);font-weight:600;}
.gg-verblock{display:flex;align-items:baseline;gap:10px;padding:14px 16px 6px;}
.gg-bigver{font-size:28px;font-weight:750;letter-spacing:-.02em;line-height:1;}
.gg-vertag{font-size:12px;font-weight:700;color:#199765;}
.gg-btns{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:8px 16px 12px;}
.gg-tip{padding:8px 16px 12px;font-size:12px;color:var(--muted);line-height:1.5;}
.gg-mono{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;}
.gg-hidden{display:none !important;}
.gg-dim{opacity:.5;pointer-events:none;}
.gg-modal-backdrop{position:fixed;inset:0;z-index:2147483644;background:rgba(4,7,13,.55);backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px;}
.gg-modal{position:relative;width:min(920px,100%);max-height:92vh;overflow:auto;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:16px;box-shadow:0 30px 80px rgba(0,0,0,.45);padding:18px 20px 16px;font:inherit;text-align:left;overscroll-behavior:contain;}
.gg-modal-close{position:absolute;top:12px;right:12px;width:30px;height:30px;border:0;border-radius:8px;background:var(--soft);color:var(--muted);font-size:18px;line-height:1;cursor:pointer;display:grid;place-items:center;}
.gg-modal-close:hover{background:var(--line);color:var(--fg);}
.gg-modal .gg-root{max-width:none;}
#${FALLBACK_LAUNCHER_ID}{position:fixed;z-index:2147483643;box-sizing:border-box;width:48px;height:48px;padding:0;margin:0;display:flex;align-items:center;justify-content:center;overflow:hidden;border:2px solid rgba(52,211,153,.85);border-radius:50%;background:linear-gradient(160deg,#0f2922,#141b27);box-shadow:0 6px 18px rgba(0,0,0,.45),0 0 0 1px rgba(0,0,0,.35);cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent;transition:border-color .18s ease,box-shadow .18s ease,transform .12s ease;}
#${FALLBACK_LAUNCHER_ID} .ufi-fab-img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:50% 50%;pointer-events:none;-webkit-user-drag:none;}
#${FALLBACK_LAUNCHER_ID}:hover{border-color:#6ee7b7;}
#${FALLBACK_LAUNCHER_ID}:active{transform:scale(.96);}
#${FALLBACK_LAUNCHER_ID}[data-state="off"]{border-color:rgba(251,191,36,.9);background:linear-gradient(160deg,#33240d,#141b27);}
#${FALLBACK_LAUNCHER_ID}[data-state="plugin"]{border-color:rgba(56,189,248,.85);}
.ufi-composer-btn{display:inline-flex !important;align-items:center;gap:4px;height:30px;padding:0 10px !important;border-radius:8px !important;border:1px solid var(--line) !important;background:var(--side) !important;color:var(--blue) !important;font-size:12px !important;font-weight:650 !important;cursor:pointer;white-space:nowrap;width:auto !important;}
.ufi-composer-btn:hover{background:var(--soft) !important;color:var(--fg) !important;}
.ufi-composer-btn[data-state="off"]{color:#b26a00 !important;border-color:color-mix(in srgb,#f59e0b 45%,var(--line)) !important;}
@media(max-width:640px){
  .gg-root{max-width:none;}
  .gg-modal{padding:14px 12px;}
  .gg-log-grid{grid-template-columns:1fr;}
  .gg-row{padding:11px 12px;gap:8px;}
  .gg-row-sub{padding-left:20px;}
  .gg-model-name{max-width:100%;}
}
`
}

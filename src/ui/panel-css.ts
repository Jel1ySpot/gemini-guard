// @ts-nocheck
import { FALLBACK_LAUNCHER_ID, PANEL_ID } from '../config/app.ts';
    function configPanelCss() {
        return `
#${PANEL_ID},#${FALLBACK_LAUNCHER_ID}{
  --ufi-bg:#0e131b;--ufi-ink:#f1f5f9;--ufi-text2:#c3ced9;--ufi-muted:#7d8b9d;
  --ufi-line:rgba(148,163,184,.11);--ufi-accent:#10b981;--ufi-accent-2:#34d399;--ufi-amber:#f59e0b;
  font-family:"Inter",ui-sans-serif,system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
}
#${PANEL_ID}{position:fixed;inset:0;z-index:2147483644;width:100%;height:var(--ufi-viewport-height,100%);
  display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(4,7,13,.72);
  -webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);
  opacity:0;visibility:hidden;pointer-events:none;overscroll-behavior:contain;-webkit-text-size-adjust:100%;text-size-adjust:100%;
  transition:opacity .18s ease,visibility .18s ease;color:var(--ufi-ink);}
#${PANEL_ID}.visible{opacity:1;visibility:visible;pointer-events:auto;}
#${PANEL_ID} *{box-sizing:border-box;}
#${PANEL_ID} .ufi-frame{width:min(560px,100%);max-height:min(740px,92vh);min-height:0;display:flex;flex-direction:column;
  overflow:hidden;border:1px solid rgba(148,163,184,.22);border-radius:16px;background:var(--ufi-bg);
  box-shadow:0 30px 80px rgba(0,0,0,.75);transform:translateY(8px) scale(.985);
  transition:transform .2s cubic-bezier(.22,.61,.36,1);}
#${PANEL_ID}.visible .ufi-frame{transform:none;}

#${PANEL_ID} .ufi-head{display:flex;flex:0 0 auto;align-items:center;gap:10px;padding:15px 16px 0 20px;}
#${PANEL_ID} .ufi-head-text{flex:1;min-width:0;}
#${PANEL_ID} .ufi-title{font-size:14.5px;font-weight:750;line-height:1.3;color:#f8fafc;letter-spacing:.01em;}
#${PANEL_ID} .ufi-sub{margin-top:3px;display:flex;align-items:center;gap:6px;font-size:11px;color:var(--ufi-muted);}
#${PANEL_ID} .ufi-dot{width:5px;height:5px;border-radius:50%;background:var(--ufi-accent);flex:none;}
#${PANEL_ID} .ufi-dot.off{background:var(--ufi-amber);}
#${PANEL_ID} .ufi-ver{flex:none;font-size:10.5px;font-weight:700;color:#93a4b8;letter-spacing:.03em;
  padding:2px 7px;border-radius:5px;background:rgba(148,163,184,.1);}
#${PANEL_ID} .ufi-close{width:28px;height:28px;display:grid;place-items:center;flex:none;border:0;border-radius:8px;
  background:transparent;color:#8fa0b3;font-size:18px;line-height:1;cursor:pointer;transition:.15s;}
#${PANEL_ID} .ufi-close:hover{background:rgba(255,255,255,.07);color:#fff;}

#${PANEL_ID} .ufi-tabs{display:flex;gap:14px;padding:12px 20px 0;flex:0 0 auto;border-bottom:1px solid var(--ufi-line);overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;}
#${PANEL_ID} .ufi-tabs::-webkit-scrollbar{display:none;}
#${PANEL_ID} .ufi-tab{position:relative;flex:none;white-space:nowrap;padding:0 0 10px;border:0;background:none;cursor:pointer;
  font:inherit;font-size:13px;font-weight:650;color:var(--ufi-muted);transition:.15s;}
#${PANEL_ID} .ufi-tab:hover{color:#cbd5e1;}
#${PANEL_ID} .ufi-tab.active{color:#f8fafc;}
#${PANEL_ID} .ufi-tab.active::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;border-radius:2px;background:var(--ufi-accent);}
#${PANEL_ID} .ufi-cnt{display:inline-flex;align-items:center;justify-content:center;min-width:15px;height:15px;padding:0 4px;
  margin-left:4px;border-radius:5px;background:rgba(16,185,129,.14);color:#6ee7b7;font-size:9.5px;font-weight:750;vertical-align:1px;}

#${PANEL_ID} .ufi-views{display:flex;min-height:0;flex:1 1 auto;}
#${PANEL_ID} .ufi-view{flex:1;min-width:0;overflow:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding-bottom:6px;}
#${PANEL_ID} .ufi-view.hide{display:none;}

#${PANEL_ID} .ufi-sec{padding:14px 20px 6px;font-size:10.5px;font-weight:750;letter-spacing:.09em;color:#5f7183;text-transform:uppercase;}
#${PANEL_ID} .ufi-tip{padding:0 20px 6px;font-size:11px;color:#6b7c8f;line-height:1.5;}

#${PANEL_ID} .ufi-master{display:flex;align-items:center;gap:12px;padding:16px 20px 16px 18px;
  border-left:2px solid var(--ufi-accent);border-bottom:1px solid var(--ufi-line);
  background:linear-gradient(90deg,rgba(16,185,129,.09),rgba(16,185,129,0) 72%);transition:.18s;}
#${PANEL_ID} .ufi-master.off{border-left-color:var(--ufi-amber);
  background:linear-gradient(90deg,rgba(245,158,11,.09),rgba(245,158,11,0) 72%);}
#${PANEL_ID} .ufi-master .ufi-num{color:var(--ufi-accent-2);}
#${PANEL_ID} .ufi-master.off .ufi-num{color:#fbbf24;}
#${PANEL_ID} .ufi-master .ufi-item-title{font-size:14.5px;font-weight:750;}

#${PANEL_ID} .ufi-item{display:flex;align-items:center;gap:12px;padding:13px 20px;
  border-top:1px solid var(--ufi-line);transition:background .14s;}
#${PANEL_ID} .ufi-item.ufi-first{border-top:0;}
#${PANEL_ID} .ufi-item:hover{background:rgba(255,255,255,.018);}
#${PANEL_ID} .ufi-num{width:14px;flex:none;font-size:11.5px;font-weight:750;color:#5f7183;font-variant-numeric:tabular-nums;}
#${PANEL_ID} .ufi-item-main{flex:1;min-width:0;}
#${PANEL_ID} .ufi-item-title{display:flex;align-items:center;gap:7px;font-size:13.5px;font-weight:650;color:#eef2f7;line-height:1.35;}
#${PANEL_ID} .ufi-item-note{margin-top:3px;font-size:11px;color:#7a8899;line-height:1.3;}
#${PANEL_ID} .ufi-state{font-size:11px;font-weight:700;color:#6ee7b7;}
#${PANEL_ID} .ufi-state.saving{color:#fcd34d;}
#${PANEL_ID} .ufi-chip{display:inline-flex;align-items:center;height:17px;padding:0 6px;border-radius:5px;
  font-size:10px;font-weight:700;letter-spacing:.02em;background:rgba(16,185,129,.13);color:#6ee7b7;}
#${PANEL_ID} .ufi-chip.gray{background:rgba(148,163,184,.12);color:#9fb0c3;}

#${PANEL_ID} .ufi-sw{position:relative;display:inline-flex;width:44px;height:26px;flex:none;cursor:pointer;}
#${PANEL_ID} .ufi-sw.sm{width:36px;height:21px;}
#${PANEL_ID} .ufi-sw input{position:absolute;inset:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;}
#${PANEL_ID} .ufi-sw i{pointer-events:none;position:absolute;inset:0;border-radius:999px;background:#2c3849;transition:.18s;}
#${PANEL_ID} .ufi-sw i::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;
  background:#e6edf5;box-shadow:0 1px 4px rgba(0,0,0,.4);transition:.18s;}
#${PANEL_ID} .ufi-sw.sm i::after{width:15px;height:15px;}
#${PANEL_ID} .ufi-sw input:checked+i{background:var(--ufi-accent);}
#${PANEL_ID} .ufi-sw input:checked+i::after{transform:translateX(18px);background:#fff;}
#${PANEL_ID} .ufi-sw.sm input:checked+i::after{transform:translateX(15px);}

#${PANEL_ID} .ufi-item.ufi-sub{padding:9px 20px 9px 36px;border-top:1px dashed rgba(148,163,184,.11);background:rgba(255,255,255,.01);}
#${PANEL_ID} .ufi-item.ufi-sub .ufi-item-title{font-size:12.5px;color:#dbe4ee;}
#${PANEL_ID} .ufi-item.ufi-sub .ufi-num{color:#4f6073;}

#${PANEL_ID} .ufi-fold{display:none;padding:0 20px 12px 46px;}
#${PANEL_ID} .ufi-fold.open{display:block;}
#${PANEL_ID} .ufi-fold.flat{padding:2px 18px 12px;}
#${PANEL_ID} .ufi-fold-in{border-left:1px solid rgba(148,163,184,.16);padding:2px 0 2px 14px;}
#${PANEL_ID} .ufi-fold-item{display:flex;align-items:center;gap:10px;margin-top:10px;}

#${PANEL_ID} .ufi-choice{position:relative;display:flex;align-items:center;justify-content:center;height:31px;padding:0 8px;
  border:1px solid rgba(148,163,184,.14);border-radius:7px;background:transparent;color:#9aa9bb;
  font-size:12px;font-weight:650;cursor:pointer;transition:.15s;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${PANEL_ID} .ufi-choice input{position:absolute;opacity:0;width:0;height:0;margin:0;}
#${PANEL_ID} .ufi-choice:hover{border-color:rgba(148,163,184,.3);color:#e2e8f0;}
#${PANEL_ID} .ufi-choice.active{border-color:rgba(16,185,129,.6);background:rgba(16,185,129,.13);color:#a7f3d0;}
#${PANEL_ID} .ufi-seg{display:flex;gap:6px;}
#${PANEL_ID} .ufi-seg .ufi-choice{flex:1;}
#${PANEL_ID} .ufi-seg.inline{flex:none;gap:4px;}
#${PANEL_ID} .ufi-seg.inline .ufi-choice{flex:none;height:28px;padding:0 10px;font-size:11.5px;}
#${PANEL_ID} .ufi-modes{display:grid;grid-template-columns:1fr 1fr;gap:6px;}
#${PANEL_ID} .ufi-select{width:100%;height:34px;padding:0 10px;border:1px solid rgba(148,163,184,.24);
  border-radius:7px;background:#131b26;color:#f1f5f9;font:inherit;font-size:12px;font-weight:650;outline:none;cursor:pointer;transition:.15s;}
#${PANEL_ID} .ufi-select:focus{border-color:var(--ufi-accent);}
#${PANEL_ID} .ufi-select:disabled{opacity:.45;cursor:not-allowed;}
#${PANEL_ID} .ufi-modelbox{margin:12px 16px 0;padding:10px 12px 11px;border:1px solid rgba(148,163,184,.16);
  border-radius:10px;background:rgba(148,163,184,.05);}
#${PANEL_ID} .ufi-modelbox-title{font-size:10.5px;font-weight:750;letter-spacing:.06em;color:#7a8899;}
#${PANEL_ID} .ufi-modelrow{display:flex;align-items:center;gap:8px;margin-top:9px;}
#${PANEL_ID} .ufi-modelrow-label{flex:none;min-width:46px;font-size:11.5px;color:#7a8899;}
#${PANEL_ID} .ufi-modelrow-value{flex:1;min-width:0;font-size:12px;font-weight:650;color:#e7eef6;
  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#${PANEL_ID} .ufi-modelrow-value.muted{color:#7a8899;font-weight:600;}
#${PANEL_ID} .ufi-modelrow .ufi-select{flex:0 0 auto;width:120px;height:28px;padding:0 8px;font-size:12px;}
#${PANEL_ID} .ufi-modelrow .ufi-btn{flex:none;margin-left:auto;height:28px;padding:0 10px;font-size:11.5px;}
#${PANEL_ID} .ufi-chip.warn{background:rgba(245,158,11,.15);color:#fcd34d;}
#${PANEL_ID} .ufi-chip.blue{background:rgba(56,189,248,.15);color:#7dd3fc;}
#${PANEL_ID} .ufi-banner{margin:10px 16px 4px;padding:9px 12px;border-radius:9px;border:1px solid rgba(245,158,11,.32);
  background:rgba(245,158,11,.08);color:#fde68a;font-size:11.5px;line-height:1.45;}
#${PANEL_ID} .ufi-banner.info{border-color:rgba(56,189,248,.3);background:rgba(56,189,248,.08);color:#bae6fd;}
#${PANEL_ID} .ufi-preview{margin:10px 0 2px;padding:9px 11px;border:1px solid rgba(148,163,184,.14);
  border-radius:9px;background:rgba(148,163,184,.04);font-size:11px;line-height:1.5;color:#cbd5e1;}
#${PANEL_ID} .ufi-preview-title{font-size:10.5px;font-weight:750;letter-spacing:.04em;color:#7a8899;margin-bottom:4px;}
#${PANEL_ID} .ufi-preview-line{word-break:break-word;}
#${PANEL_ID} .ufi-preview-line+.ufi-preview-line{margin-top:4px;padding-top:4px;border-top:1px dashed rgba(148,163,184,.12);}
#${PANEL_ID} .ufi-subnote{margin-top:4px;font-size:10.5px;color:#6b7c8f;line-height:1.35;}
#${PANEL_ID} .ufi-disabled{opacity:.42;pointer-events:none;}
#${PANEL_ID} .ufi-hide,.hide{display:none!important;}
#${PANEL_ID} .ufi-inline-select{flex:0 0 auto;width:auto;min-width:116px;max-width:160px;height:30px;padding:0 8px;font-size:12px;}
#${PANEL_ID} .ufi-seg.compact .ufi-choice{height:28px;padding:0 6px;font-size:11px;}
#${PANEL_ID} .ufi-fold-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 0;border-top:1px solid rgba(148,163,184,.1);}
#${PANEL_ID} .ufi-fold-row:first-child{border-top:0;padding-top:4px;}
#${PANEL_ID} .ufi-fold-row-title{font-size:12.5px;font-weight:650;color:#dbe4ee;line-height:1.35;display:flex;align-items:center;gap:6px;}
#${PANEL_ID} .ufi-fold-row-note{margin-top:2px;font-size:10.5px;color:#7a8899;line-height:1.3;}
#${PANEL_ID} .ufi-plugin-card{margin:6px 0 4px;padding:4px 12px 10px;border:1px solid rgba(148,163,184,.14);border-radius:10px;background:rgba(148,163,184,.03);}
#${PANEL_ID} .ufi-log-card.bypass{border-left:3px solid #64748b;}

#${PANEL_ID} .ufi-verblock{display:flex;align-items:baseline;gap:10px;padding:18px 20px 12px;}
#${PANEL_ID} .ufi-bigver{font-size:26px;font-weight:800;letter-spacing:-.02em;color:#f8fafc;line-height:1;}
#${PANEL_ID} .ufi-vertag{font-size:11px;font-weight:700;color:#6ee7b7;}
#${PANEL_ID} .ufi-btns{display:flex;gap:8px;padding:4px 20px 10px;flex-wrap:wrap;}
#${PANEL_ID} .ufi-btn{height:31px;padding:0 13px;border:1px solid rgba(148,163,184,.22);border-radius:8px;
  background:rgba(148,163,184,.07);color:#dbe4ee;font:inherit;font-size:12px;font-weight:700;cursor:pointer;transition:.15s;}
#${PANEL_ID} .ufi-btn:hover{background:rgba(148,163,184,.15);color:#fff;}
#${PANEL_ID} .ufi-btn.warn{background:rgba(245,158,11,.9);border-color:transparent;color:#1c1917;}
#${PANEL_ID} .ufi-btn.warn:hover{background:#fbbf24;}
#${PANEL_ID} .ufi-btn.link{border-color:transparent;background:transparent;color:#6ee7b7;padding:0 4px;}
#${PANEL_ID} .ufi-btn:disabled{opacity:.55;cursor:not-allowed;}
#${PANEL_ID} .ufi-log-head{display:flex;align-items:center;justify-content:space-between;padding:12px 20px 6px;}
#${PANEL_ID} .ufi-log-head .ufi-sec{padding:0;}
#${PANEL_ID} .ufi-log-list{padding:4px 16px 12px;display:flex;flex-direction:column;gap:8px;}
#${PANEL_ID} .ufi-log-empty{padding:28px 20px;text-align:center;font-size:12px;color:#6b7c8f;}
#${PANEL_ID} .ufi-log-card{padding:10px 12px;border:1px solid rgba(148,163,184,.16);border-radius:10px;background:rgba(148,163,184,.04);}
#${PANEL_ID} .ufi-log-card.story{border-left:3px solid var(--ufi-accent);}
#${PANEL_ID} .ufi-log-card.plugin{border-left:3px solid #38bdf8;}
#${PANEL_ID} .ufi-log-card.err{border-left:3px solid var(--ufi-amber);}
#${PANEL_ID} .ufi-log-top{display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:12px;font-weight:700;color:#eef2f7;}
#${PANEL_ID} .ufi-log-time{margin-left:auto;font-size:11px;font-weight:600;color:#7a8899;font-variant-numeric:tabular-nums;}
#${PANEL_ID} .ufi-log-grid{margin-top:7px;display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;font-size:11px;color:#9aa9bb;line-height:1.4;}
#${PANEL_ID} .ufi-log-grid b{color:#dbe4ee;font-weight:650;}
#${PANEL_ID} .ufi-log-foot{margin-top:6px;padding-top:6px;border-top:1px dashed rgba(148,163,184,.12);font-size:11px;color:#7a8899;line-height:1.35;word-break:break-all;}

#${PANEL_ID} .ufi-foot{display:flex;flex:0 0 auto;align-items:center;gap:12px;padding:10px 16px 10px 20px;
  border-top:1px solid var(--ufi-line);background:rgba(255,255,255,.012);}
#${PANEL_ID} .ufi-health{flex:1;min-width:0;font-size:11px;color:#6b7c8f;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}
#${PANEL_ID} .ufi-actions{display:flex;align-items:center;gap:8px;flex:none;}
#${PANEL_ID} .ufi-done{height:30px;padding:0 16px;border:0;border-radius:8px;background:var(--ufi-accent);color:#04231d;
  font:inherit;font-size:12.5px;font-weight:750;cursor:pointer;transition:.15s;}
#${PANEL_ID} .ufi-done:hover{background:var(--ufi-accent-2);}

#${FALLBACK_LAUNCHER_ID}{position:fixed;left:auto;top:auto;z-index:2147483643;box-sizing:border-box;width:48px;height:48px;
  padding:0;margin:0;display:flex;align-items:center;justify-content:center;overflow:hidden;
  border:2px solid rgba(52,211,153,.85);border-radius:50%;background:linear-gradient(160deg,#0f2922,#141b27);
  box-shadow:0 6px 18px rgba(0,0,0,.55),0 0 0 1px rgba(0,0,0,.45);
  cursor:pointer;user-select:none;-webkit-user-select:none;touch-action:none;-webkit-tap-highlight-color:transparent;
  transition:border-color .18s ease,box-shadow .18s ease,transform .12s ease;}
#${FALLBACK_LAUNCHER_ID} .ufi-fab-img{display:block;width:100%;height:100%;border-radius:50%;object-fit:cover;object-position:50% 50%;pointer-events:none;-webkit-user-drag:none;}
#${FALLBACK_LAUNCHER_ID}:hover{border-color:#6ee7b7;}
#${FALLBACK_LAUNCHER_ID}:active{transform:scale(.96);}
#${FALLBACK_LAUNCHER_ID}[data-state="off"]{border-color:rgba(251,191,36,.9);}
@media(max-width:560px){
  #${PANEL_ID}{padding:0;align-items:stretch;}
  #${PANEL_ID} .ufi-frame{width:100%;height:100%;max-height:none;border:0;border-radius:0;}
  #${PANEL_ID} .ufi-head{padding:calc(12px + env(safe-area-inset-top,0px)) 14px 0 16px;}
  #${PANEL_ID} .ufi-tabs{padding:10px 16px 0;gap:12px;}
  #${PANEL_ID} .ufi-modelbox{margin:10px 14px 0;}
  #${PANEL_ID} .ufi-item{padding:12px 16px;}
  #${PANEL_ID} .ufi-item.ufi-sub{padding:8px 16px 8px 30px;}
  #${PANEL_ID} .ufi-master{padding:14px 16px 14px 14px;}
  #${PANEL_ID} .ufi-fold{padding:0 16px 10px 32px;}
  #${PANEL_ID} .ufi-fold.flat{padding:2px 14px 10px;}
  #${PANEL_ID} .ufi-seg.inline .ufi-choice{padding:0 8px;}
  #${PANEL_ID} .ufi-sec,#${PANEL_ID} .ufi-tip{padding-left:16px;padding-right:16px;}
  #${PANEL_ID} .ufi-verblock,#${PANEL_ID} .ufi-btns{padding-left:16px;padding-right:16px;}
  #${PANEL_ID} .ufi-foot{padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px)) 16px;}
  #${PANEL_ID} .ufi-sw input{top:-8px;height:44px;}
}
`;
    }

export { configPanelCss };

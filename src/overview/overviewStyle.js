// Overview page: colours and CSS (presentation only — no figures here). Motion speeds: ../motion.js.

// ---- COLOURS: the dashboard's theme --------------------------------------------------------------
export const OV = {
  main: "linear-gradient(100deg,#7c3aed,#4f46e5 60%,#3b82f6)",
  exportCard: "linear-gradient(115deg,#7c3aed,#4f46e5 65%,#3b6fe8)",
  text: "#0b0b14", title: "#4f3fd0", line: "#e8ebf3",
  gold: "#f9a03f", silver: "#64748b", platinum: "#a855f7",
  exportBlue: "#4a84f0", casting: "#7c3aed", green: "#22a55b",
};
export const METAL_COLOR = { Gold: OV.gold, Silver: OV.silver, Platinum: OV.platinum, Other: OV.silver };

export const OVERVIEW_CSS = `
/* ---- sidebar & header parts of the design ---- */
.ov-live{display:inline-block;flex:none;width:8px;height:8px;border-radius:999px;background:${OV.green}}
.sidebar .sidebar-navitem.active{background:${OV.main}}
.sidebar-sub{margin:2px 0 6px 21px;padding-left:9px;border-left:1.5px solid ${OV.title}38}
.sidebar-sub .sidebar-navitem{padding:9px 12px;font-size:12.5px;font-weight:700}
.sidebar-note{margin:12px;padding:11px 12px;border-radius:12px;background:${OV.casting}14;display:flex;gap:9px;
  font-size:11px;font-weight:600;line-height:1.45;color:${OV.text}}
.sidebar-note .ov-live{margin-top:4px}
.sidebar.collapsed .sidebar-note{justify-content:center;padding:12px 0}
.sidebar.collapsed .sidebar-note .ov-live{margin-top:0}
.ov-pill{font-size:11.5px;font-weight:500;color:${OV.text};background:#f5f7fb;border:1px solid ${OV.line};border-radius:999px;
  padding:7px 13px;font-variant-numeric:tabular-nums;white-space:nowrap}

/* ---- cards ---- */
.ov{container-type:inline-size;container-name:ov;color:${OV.text}}
.ov-card{position:relative;min-width:0;overflow:hidden;background:#fff;border:1px solid ${OV.line};border-radius:18px;
  box-shadow:0 1px 2px rgba(15,23,42,.04),0 10px 24px -14px rgba(15,23,42,.14)}
.ov-panel{padding:18px clamp(14px,2.2cqw,19px)}
.ov-title{margin:0;font-size:13px;font-weight:800;letter-spacing:.04em;text-transform:uppercase;color:${OV.title}}
.ov-hint{font-size:11.5px;margin-top:3px}
.ov-label{font-size:11.5px;font-weight:800;letter-spacing:.03em;text-transform:uppercase;line-height:1.35}
.ov-num{font-family:'Fraunces',serif;font-weight:700;line-height:1;letter-spacing:-.01em;font-variant-numeric:tabular-nums;white-space:nowrap}
.ov-unit{font-size:12.5px;font-weight:700;margin-left:5px}
.ov-icon{display:flex;align-items:center;justify-content:center;flex:none;width:38px;height:38px;border-radius:11px}
.ov-chip{display:inline-block;border-radius:999px;padding:5px 11px;font-size:11.5px;font-weight:700;white-space:nowrap}
.ov-row{margin-bottom:17px}

/* ---- filters: Customer · Metal · Category in one row ---- */
.ov-filter{display:flex;flex-wrap:wrap;align-items:center;gap:12px 14px;padding:12px 15px}
.ov-filter .segmented-btn{padding:7px 10px;font-size:12px}
@container ov (min-width:1000px) and (max-width:1125px){
  .ov-filter{gap:12px 10px}
  .ov-filter .segmented-btn{padding:7px 8px;font-size:11.5px}
}
@container ov (max-width:1125px){.ov-filter .filter-divider{display:none}}
.ov .segmented-indicator{left:0;background:${OV.main}}

/* ---- key figures ---- */
.ov-kpis{display:grid;gap:17px;grid-template-columns:minmax(0,1fr)}
.ov-orders{display:grid;gap:17px;grid-template-columns:minmax(0,1fr)}
@container ov (min-width:560px){
  .ov-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .ov-export{grid-column:1/-1}
}
@container ov (min-width:940px){
  .ov-kpis{grid-template-columns:minmax(0,1.48fr) minmax(0,1.27fr) minmax(0,1fr)}
  .ov-export{grid-column:auto}
}
.ov-figure{display:flex;flex-direction:column;justify-content:space-between;gap:26px;min-height:216px;padding:20px}
.ov-figure-top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px}
.ov-figure-top .ov-label{padding-top:10px}
.ov-figure-main{display:flex;justify-content:space-between;align-items:flex-end;gap:18px}
.ov-figure-main .ov-candles{flex:1 1 0;min-width:72px;max-width:200px;height:114px;gap:8px}
.ov-chips{display:flex;flex-wrap:wrap;gap:7px;margin-top:14px}
.ov-export{border:0;color:#fff;background:${OV.exportCard};box-shadow:0 14px 30px -14px rgba(79,70,229,.6)}
.ov-order{padding:15px 17px 16px}
.ov-order-top{display:flex;justify-content:space-between;align-items:center;gap:10px}
.ov-order-top .ov-icon{width:30px;height:30px;border-radius:9px}
.ov-order-main{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 10px;margin:9px 0 11px;font-size:12px}
.ov-candles{display:flex;align-items:flex-end}
.ov-candles>span{display:block;flex:1;border-radius:4px}
.ov-track{height:7px;border-radius:999px;overflow:hidden}
.ov-fill{height:100%;border-radius:999px}

/* ---- metal weight ---- */
.ov-metals{display:grid;gap:14px;margin-top:15px;grid-template-columns:minmax(0,1fr)}
@container ov (min-width:760px){.ov-metals{grid-template-columns:repeat(3,minmax(0,1fr))}}
.ov-metal{position:relative;overflow:hidden;min-width:0;border-radius:15px;border:1px solid;padding:18px 17px 16px}
.ov-metal-strip{position:absolute;top:0;left:0;right:0;height:4px}
.ov-metal-main{display:flex;justify-content:space-between;align-items:flex-end;gap:14px;margin-top:13px}
.ov-metal-main .ov-candles{flex:0 1 98px;min-width:54px;height:66px;gap:5px}
.ov-metal-main .ov-candles>span{border-radius:3px}

/* ---- export vs casting + casting load ---- */
.ov-duo{display:grid;gap:17px;grid-template-columns:minmax(0,1fr)}
@container ov (min-width:940px){.ov-duo{grid-template-columns:minmax(0,1.77fr) minmax(0,1fr)}}
.ov-chart-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px 14px;margin:13px 0 10px}
.ov-legend{display:flex;gap:13px;font-size:12px;font-weight:600}
.ov-legend span{display:inline-flex;align-items:center;gap:6px}
.ov-legend i{width:10px;height:10px;border-radius:3px}
.ov-months{min-width:0;max-width:100%}
.ov-months .segmented-btn{padding:6px 7px;font-size:12px}
.ov-chart-scroll{overflow-x:auto;overflow-y:hidden}
.ov-plot{position:relative}
.ov-grid{position:absolute;left:0;right:0;height:1px;background:${OV.line}}
.ov-grid.base{background:#cfd5e3}
.ov-grid span{position:absolute;left:0;bottom:3px;font-size:11px;line-height:1;font-variant-numeric:tabular-nums}
.ov-groups{position:absolute;inset:0;display:flex}
.ov-month{display:flex;min-width:0}
.ov-pair{position:relative;flex:1;min-width:0}
.ov-col{position:absolute;bottom:0}
.ov-bar{height:100%;border-radius:5px 5px 0 0}
.ov-val{position:absolute;left:50%;bottom:100%;font-size:11px;font-weight:700;line-height:1;font-variant-numeric:tabular-nums;white-space:nowrap}
.ov-val.flat{transform:translate(-50%,-5px)}
.ov-val.tall{writing-mode:vertical-rl;transform:translate(-50%,-5px) rotate(180deg);font-size:10.5px}
.ov-names{display:flex}
.ov-names .ov-pair{text-align:center;font-size:11.5px;font-weight:500;padding:8px 0;white-space:nowrap}
.ov-names.tight .ov-pair{font-size:9.5px;letter-spacing:-.01em}
.ov-band{border-radius:8px;background:${OV.casting}12;color:${OV.title};font-size:12px;font-weight:700;text-align:center;
  padding:6px 2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

.ov-load-body{display:flex;flex-direction:column;align-items:center}
.ov-ring-box{position:relative;width:min(184px,70cqw);aspect-ratio:1;margin:16px 0 12px}
.ov-ring-box svg{display:block;width:100%;height:100%;transform:rotate(-90deg)}
.ov-ring-text{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12px}
.ov-load-list{width:100%;margin-top:14px;padding-top:13px;border-top:1px solid ${OV.line};display:grid;gap:11px}
.ov-load-item>div:first-child{display:flex;justify-content:space-between;gap:10px;font-size:12px;margin-bottom:5px;font-variant-numeric:tabular-nums}

/* ---- casting plan table ---- */
.table-wrap .ov-table thead{position:sticky;top:0;z-index:2}
.table-wrap .ov-table thead tr{background:${OV.main}}
.table-wrap .ov-table thead th{position:static;background:transparent;padding:12px 14px;font-weight:700;text-align:left;white-space:nowrap}
.table-wrap .ov-table td{padding:9px 14px;border-bottom:1px solid ${OV.line};white-space:nowrap}
.table-wrap .ov-table tr.hoverable:hover{background:${OV.casting}0f}
.table-wrap .ov-table tr.ov-total{background:${OV.green}17}
.table-wrap .ov-table tr.ov-total td{color:var(--success-dk);font-weight:800}
.ov-badge{display:inline-block;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:700}
.ov-qty{display:flex;align-items:center;justify-content:flex-end;gap:12px}
.ov-qty-slot{width:120px;height:7px;overflow:hidden;display:flex;justify-content:flex-end;border-radius:999px}
.ov-qty-num{min-width:46px}
@container ov (max-width:640px){.ov-qty-slot{width:56px}.table-wrap .ov-table td,.table-wrap .ov-table thead th{padding-left:10px;padding-right:10px}}
`;

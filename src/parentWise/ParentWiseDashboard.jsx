// Parent Wise Inventory — the daily report's Summary sheet (presentation only).
// Figures come from /api/inventory/parent-wise-* (useParentWise). Every number on this page is a
// cell of the report's Summary sheet or the share it makes of that column's Grand Total — nothing
// is invented, and columns keep the report's own names ("Sum of Gold Pure Wt", …). Some days'
// Summary has fewer columns (e.g. no "Sum of Dia Wt"); the page simply follows what is there.
import React, { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LabelList, Cell } from "recharts";
import { SHADOW_MD } from "../theme.js";
import { Panel, Segmented, CH } from "../ui.jsx";
import { runRight } from "../chartLight.jsx";
import {
  IconRefresh, IconSearch, IconDownload, IconFileWarning, IconSpinner, IconLock, IconChevronDown, IconInbox,
  IconGem, IconPackage, IconBars, IconSitemap, IconTrendingUp, IconChevronLeft, IconSortUp, IconLayers,
} from "../icons.jsx";
import { useSession } from "../auth/session.js";
import { useParentWise } from "./useParentWise.js";
import { fmtNum, fmtCompact, fmtPct, fmtDateTime } from "./parentWiseFormat.js";
import { exportParentWiseExcel } from "./parentWiseExport.js";

// One hue for magnitude (bars, meters); its ordinal ramp for the rank tiers. Validated with the
// dataviz palette checks: monotone lightness, visible steps, light end clears the white surface.
const INK = "#4F46E5";
const INK_SELECTED = "#312E81";
const TRACK = "#E6E4FB";
const TIER_RAMP = ["#312E81", "#4F46E5", "#7C78EE", "#A5A1F4"];
const TIER_TEXT = ["#FFFFFF", "#FFFFFF", "#000000", "#000000"];

// Layout only — cards, tables and buttons come from the shared GLOBAL_CSS. Container queries follow
// the real content width (sidebar open or collapsed).
const PW_CSS = `
.pw-page{container-type:inline-size;container-name:pw}
.pw-page .select-wrap select{max-width:100%}
.pw-bar{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;padding:14px 18px;margin-bottom:18px;border-radius:18px}
.pw-status{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:800;border-radius:999px;padding:5px 12px;white-space:nowrap}
.pw-status .dot{width:9px;height:9px}
.pw-flabel{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;flex:none}
.pw-updated{font-size:12px;font-weight:600;line-height:1.5}
.pw-push{margin-left:auto}
.pw-note{flex-basis:100%;font-size:12px;font-weight:700;border-radius:10px;padding:7px 11px}
.pw-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:16px;margin-bottom:18px}
.pw-kpi{position:relative;overflow:hidden;border-radius:20px;padding:18px 18px 16px;background:var(--kbg);border:1px solid var(--kring);
  box-shadow:var(--shadow-sm);transition:transform .24s cubic-bezier(.16,1,.3,1),box-shadow .24s cubic-bezier(.16,1,.3,1);min-width:0}
.pw-kpi:hover{transform:translateY(-4px);box-shadow:var(--shadow-lg)}
.pw-kpi.hero{background:var(--grad-primary);border-color:transparent;color:#fff;box-shadow:var(--shadow-glow-primary)}
.pw-kpi-top{display:flex;align-items:center;gap:12px;min-width:0}
.pw-kpi-icon{width:42px;height:42px;border-radius:13px;display:flex;align-items:center;justify-content:center;flex:none;
  background:rgba(255,255,255,.8);color:var(--kaccent);box-shadow:0 8px 16px -10px var(--kaccent)}
.pw-kpi.hero .pw-kpi-icon{background:rgba(255,255,255,.18);color:#fff;box-shadow:none}
.pw-kpi-label{font-size:12px;font-weight:700;line-height:1.3;min-width:0}
.pw-kpi-value{font-family:'Inter',system-ui,sans-serif;font-weight:800;font-size:clamp(21px,9cqi,27px);letter-spacing:-.02em;margin-top:14px;line-height:1.1;white-space:nowrap}
.pw-kpi{container-type:inline-size}
.pw-kpi-sub{font-size:11.5px;font-weight:600;margin-top:7px;line-height:1.4}
.pw-kpi-deco{position:absolute;right:-22px;bottom:-30px;width:104px;height:104px;border-radius:50%;background:var(--kaccent);opacity:.09;pointer-events:none}
.pw-kpi.hero .pw-kpi-deco{background:#fff;opacity:.12}
.pw-filters{display:flex;align-items:center;gap:12px 20px;flex-wrap:wrap;padding:12px 16px;border-radius:18px;margin-bottom:18px}
.pw-filters .pw-hint{font-size:11.5px;font-weight:600;margin-left:auto}
.pw-grid{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;margin-bottom:20px;align-items:start}
@container pw (min-width:980px){.pw-grid{grid-template-columns:minmax(0,1.45fr) minmax(0,1fr)}}
.pw-side{display:grid;gap:20px;min-width:0}
.pw-tiles{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.pw-tile{border-radius:16px;padding:14px 14px 13px;background:linear-gradient(135deg,#F8F7FF,#EEEBFF);min-width:0;display:flex;gap:11px;align-items:flex-start}
.pw-tile-icon{width:34px;height:34px;border-radius:11px;background:#fff;color:${INK};display:flex;align-items:center;justify-content:center;flex:none;box-shadow:var(--shadow-sm)}
.pw-tile-label{font-size:11.5px;font-weight:700}
.pw-tile-value{font-size:18px;font-weight:800;margin-top:4px;line-height:1.2;word-break:break-word}
.pw-tile-sub{font-size:11px;font-weight:600;margin-top:3px;line-height:1.35}
.pw-seg{display:flex;gap:2px;height:28px;margin:2px 0 14px}
.pw-seg-block{border-radius:4px;display:flex;flex-wrap:wrap;font-size:11.5px;font-weight:800;white-space:nowrap;min-width:3px;outline-offset:2px;background:var(--tier)}
.pw-seg-block::before{content:"";height:28px} /* a share that does not fit beside this wraps out of sight instead of being cut */
.pw-seg-block span{position:relative;z-index:1;height:18px;line-height:18px;margin:5px 0 5px 5px;padding:0 3px;background:var(--tier);box-shadow:0 0 5px 3px var(--tier)} /* the light passes behind the number */
.pw-legend{display:grid;gap:8px;font-size:12px}
.pw-legend-row{display:flex;align-items:center;gap:8px;min-width:0}
.pw-legend-row .name{font-weight:700}
.pw-legend-row .fig{margin-left:auto;font-variant-numeric:tabular-nums;font-weight:600;white-space:nowrap}
.pw-swatch{width:11px;height:11px;border-radius:3px;flex:none}
.pw-meters{display:grid;grid-template-columns:minmax(0,1fr);gap:16px 30px}
@container pw (min-width:760px){.pw-meters{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container pw (min-width:1240px){.pw-meters{grid-template-columns:repeat(3,minmax(0,1fr))}}
.pw-meter-head{display:flex;justify-content:space-between;align-items:baseline;gap:10px;font-size:12.5px}
.pw-meter-head .name{font-weight:700}
.pw-meter-head .fig{font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}
.pw-meter-track{height:8px;border-radius:999px;background:${TRACK};margin-top:7px;overflow:hidden}
.pw-meter-fill{height:100%;border-radius:999px;background:${INK};transition:width .5s cubic-bezier(.16,1,.3,1)}
.pw-meter-foot{display:flex;justify-content:space-between;gap:10px;font-size:11px;font-weight:600;margin-top:5px}
.pw-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.pw-tools .input-wrap{width:min(220px,100%)}
.pw-check{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:700;cursor:pointer;user-select:none}
.pw-check input{width:15px;height:15px;accent-color:${INK}}
.pw-table-scroll{max-height:620px}
.pw-table{font-size:12.5px}
.table-wrap .pw-table thead th{padding:10px 12px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;
  white-space:normal;min-width:88px;vertical-align:bottom;line-height:1.3;z-index:2}
.pw-sort{all:unset;cursor:pointer;display:inline-flex;align-items:flex-end;gap:4px;border-radius:6px}
.pw-sort:focus-visible{outline:2px solid #fff;outline-offset:2px}
.pw-sort .arrow{opacity:.35;flex:none;transition:transform .15s ease,opacity .15s ease}
.pw-sort.on .arrow{opacity:1}
.pw-table tbody td,.pw-table tbody th{padding:9px 12px;border-bottom:1px solid var(--line);white-space:nowrap}
.pw-table tbody th{text-align:left;font-weight:700}
.pw-table tbody tr{cursor:pointer}
.pw-table tbody tr:focus-visible{outline:2px solid ${INK};outline-offset:-2px}
.pw-table tbody tr.is-sel td,.pw-table tbody tr.is-sel th{background:rgba(79,70,229,.09)}
.pw-num{text-align:right;font-variant-numeric:tabular-nums}
.pw-zero{opacity:.38}
.pw-table tfoot td,.pw-table tfoot th{position:sticky;bottom:0;background:#EEEDFD;color:var(--primary-dk);font-weight:800;font-size:13px;
  padding:12px;border-top:2px solid rgba(79,70,229,.3);white-space:nowrap}
.pw-table tfoot th{text-align:left;letter-spacing:.04em;text-transform:uppercase}
.pw-pager{display:flex;align-items:center;justify-content:space-between;gap:10px 16px;flex-wrap:wrap;margin-top:12px;font-size:12px;font-weight:600}
.pw-pages{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.pw-page-btn{min-width:32px;height:32px;padding:0 8px;border-radius:10px;border:1px solid var(--line);background:var(--panel);color:var(--text);
  font-weight:700;font-size:12px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
.pw-page-btn:hover:not(:disabled){border-color:var(--primary-lt);background:var(--panel-2)}
.pw-page-btn.active{background:var(--grad-primary);color:#fff;border-color:transparent}
.pw-page-btn:disabled{opacity:.4;cursor:not-allowed}
.pw-state{max-width:640px;margin:26px auto;padding:42px 26px;text-align:center}
.pw-state-icon{width:56px;height:56px;border-radius:16px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center}
.pw-empty{font-size:12.5px;font-weight:600;padding:22px 8px;text-align:center}
`;

const STATUS_LOOK = {
  ok: { text: "Report loaded", color: "var(--success-dk)", bg: "rgba(34,197,94,.12)", dot: "var(--success)" },
  failed: { text: "Couldn't load the report", color: "var(--danger-dk)", bg: "rgba(239,68,68,.12)", dot: "var(--danger)" },
  loading: { text: "Loading…", color: "var(--mut)", bg: "var(--panel-2)", dot: "var(--faint)" },
};

// Card look by what the column measures (by its name in the report). Text stays black (white on the
// one hero card); the tint only says which metal / stone a card is about.
const TONES = {
  pcs: { hero: true, accent: "#4F46E5", Icon: IconPackage },
  gold: { bg: "linear-gradient(135deg,#FFF9E8 0%,#FFE9B3 100%)", ring: "rgba(245,158,11,.30)", accent: "#D97706", Icon: IconBars },
  silver: { bg: "linear-gradient(135deg,#F4F7FB 0%,#DDE5F1 100%)", ring: "rgba(100,116,139,.28)", accent: "#64748B", Icon: IconBars },
  plat: { bg: "linear-gradient(135deg,#F8F3FF 0%,#E9DCFF 100%)", ring: "rgba(168,85,247,.28)", accent: "#9333EA", Icon: IconBars },
  dia: { bg: "linear-gradient(135deg,#ECFBF6 0%,#CDF3E6 100%)", ring: "rgba(16,163,127,.28)", accent: "#0F9F77", Icon: IconGem },
  lgd: { bg: "linear-gradient(135deg,#FFF2F8 0%,#FBD9E9 100%)", ring: "rgba(219,39,119,.25)", accent: "#DB2777", Icon: IconGem },
  other: { bg: "linear-gradient(135deg,#F5F4FF 0%,#E4E1FF 100%)", ring: "rgba(79,70,229,.25)", accent: "#4F46E5", Icon: IconLayers },
};
function toneOf(name) {
  const n = name.toLowerCase();
  if (/\bpcs\b|pieces/.test(n)) return TONES.pcs;
  if (/gold/.test(n)) return TONES.gold;
  if (/silver/.test(n)) return TONES.silver;
  if (/platinum/.test(n)) return TONES.plat;
  if (/\blgd\b/.test(n)) return TONES.lgd;
  if (/\bdia\b|diamond/.test(n)) return TONES.dia;
  return TONES.other;
}

// Weight columns always show 3 decimals (so 7 g reads 7.000 like its neighbours), piece counts none;
// any other column goes by its values.
function decimalsFor(name, values) {
  const n = String(name).toLowerCase();
  if (/\b(wt|weight)\b/.test(n)) return 3;
  if (/\b(pcs|pieces|qty|count)\b/.test(n)) return 0;
  return values.every((v) => v == null || Number.isInteger(v)) ? 0 : 3;
}

// The Summary sheet as the page uses it: measure columns (with their Grand Total and decimals) and
// one entry per parent (its row cells, aligned with the report's columns).
function buildModel(summary) {
  const { columns, kinds, rows, total } = summary;
  const labelAt = kinds.indexOf("label");
  const seqAt = kinds.indexOf("seq");
  const measures = [];
  kinds.forEach((kind, k) => {
    if (kind !== "measure") return;
    const vals = rows.map((r) => r[k]).filter((v) => typeof v === "number");
    const reportTotal = total && typeof total[k] === "number" ? total[k] : null;
    measures.push({
      k,
      name: columns[k],
      total: reportTotal ?? vals.reduce((s, v) => s + v, 0),
      totalFromReport: reportTotal != null,
      decimals: decimalsFor(columns[k], [...vals, reportTotal]),
    });
  });
  const parents = rows.map((cells, i) => ({ i, name: String(cells[labelAt] ?? ""), seq: seqAt >= 0 ? cells[seqAt] : i + 1, cells }));
  return { columns, kinds, labelAt, seqAt, measures, parents, total };
}

// KPI cards: one per measure, with its "Sum of Finding …" twin shown inside the card when the
// report has one (Gold Pure Wt + Finding Gold Pure Wt, …).
function kpiCards(measures) {
  const byName = new Map(measures.map((m) => [m.name.toLowerCase(), m]));
  const used = new Set();
  const cards = [];
  for (const m of measures) {
    if (used.has(m.k)) continue;
    const lower = m.name.toLowerCase();
    if (/^sum of finding /.test(lower) && byName.has(lower.replace(/^sum of finding /, "sum of "))) continue;
    const finding = /^sum of /.test(lower) ? byName.get(lower.replace(/^sum of /, "sum of finding ")) : null;
    used.add(m.k);
    if (finding) used.add(finding.k);
    cards.push({ main: m, finding: finding || null, tone: toneOf(m.name) });
  }
  return cards;
}

function StateCard({ tone = "info", icon, title, children }) {
  const look = { error: ["rgba(239,68,68,.12)", "var(--danger-dk)"], warn: ["rgba(245,158,11,.14)", "var(--warning-dk)"], info: ["rgba(124,58,237,.12)", "var(--primary-2)"] }[tone];
  return (
    <div className="card pw-state animate-in">
      <div className="pw-state-icon" style={{ background: look[0], color: look[1] }}>{icon}</div>
      <div style={{ fontSize: 16.5, fontWeight: 700, marginBottom: 8, color: "var(--text)" }}>{title}</div>
      <div style={{ fontSize: 12.5, color: "var(--mut)", lineHeight: 1.6, wordBreak: "break-word" }}>{children}</div>
    </div>
  );
}

// Password screen shown until the user enters their own Parent Wise password (set for them by the
// admin on /admin) — same look as the other protected sections.
function LockScreen({ onUnlock }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    const message = await onUnlock(password);
    setBusy(false);
    if (message) { setError(message); setPassword(""); }
  };
  return (
    <div className="card pw-state animate-in" style={{ maxWidth: 400 }}>
      <div className="pw-state-icon" style={{ background: "rgba(79,70,229,.12)", color: "var(--primary-2)" }}>
        <IconLock width={22} height={22} />
      </div>
      <h2 style={{ margin: "0 0 6px", fontFamily: "'Fraunces',serif", fontWeight: 700, fontSize: 21, color: "var(--text)" }}>Parent Wise</h2>
      <p style={{ margin: "0 0 20px", fontSize: 12.5, color: "var(--mut)", lineHeight: 1.6 }}>
        This section is password protected. Enter your Parent Wise password to view it — the admin gives it to you.
      </p>
      <form onSubmit={submit} style={{ textAlign: "left" }}>
        <input type="password" className="input" placeholder="Parent Wise password" autoFocus autoComplete="off"
          aria-label="Parent Wise password" value={password} onChange={(e) => setPassword(e.target.value)}
          style={{ paddingLeft: 14, marginBottom: 14 }} />
        {error && <div role="alert" style={{ fontSize: 12, color: "var(--danger-dk)", marginBottom: 14, textAlign: "center", fontWeight: 600 }}>{error}</div>}
        <button type="submit" className="btn btn-primary" disabled={busy || !password}
          style={{ width: "100%", justifyContent: "center", padding: "11px 16px" }}>
          {busy ? "Checking…" : "Unlock"}
        </button>
      </form>
    </div>
  );
}

// Status · report date · last updated · Refresh · Lock.
function StatusBar({ pw, onLock }) {
  const look = STATUS_LOOK[pw.status] || STATUS_LOOK.loading;
  const d = pw.data;
  const newer = !pw.following && pw.latest && pw.effectiveDate !== pw.latest ? pw.dates.find((x) => x.date === pw.latest) : null;
  return (
    <div className="card pw-bar animate-in">
      <span className="pw-status" style={{ color: look.color, background: look.bg }} role="status">
        <span className="dot" style={{ background: look.dot }} />{look.text}
      </span>

      {pw.dates.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
          <span className="pw-flabel">Report date</span>
          <div className="select-wrap" style={{ minWidth: 0 }}>
            <select value={pw.effectiveDate || ""} onChange={(e) => pw.selectDate(e.target.value)} aria-label="Report date">
              {pw.dates.map((x) => (
                <option key={x.date} value={x.date} disabled={x.invalid}>
                  {x.long}{x.date === pw.latest ? " (latest)" : ""}{x.invalid ? " (couldn't read)" : ""}
                </option>
              ))}
            </select>
            <IconChevronDown className="chev" />
          </div>
        </div>
      )}

      {d && (
        <div className="pw-updated">
          Last updated <b>{fmtDateTime(d.mtimeMs)}</b>
          {d.uploadedAt && <> · on the website since {fmtDateTime(d.uploadedAt)}</>}
        </div>
      )}

      <button type="button" className="btn btn-ghost pw-push" onClick={pw.refresh} disabled={pw.refreshing} title="Check the report folder for a new report now">
        <IconRefresh width={14} height={14} style={pw.refreshing ? { animation: "spin .8s linear infinite" } : undefined} /> Refresh
      </button>
      {onLock && ( /* admins open it without a password, so they get no Lock button */
        <button type="button" className="btn btn-ghost" onClick={onLock} title="Lock this section again; your password is asked next time">
          <IconLock width={14} height={14} /> Lock
        </button>
      )}

      {newer && (
        <div className="pw-note" style={{ background: "rgba(79,70,229,.08)", color: "var(--primary-dk)" }}>
          You're viewing an older report. The newest is {newer.long}.{" "}
          <button type="button" className="btn btn-ghost" style={{ padding: "3px 10px", marginLeft: 6 }} onClick={() => pw.selectDate(pw.latest)}>Show latest</button>
        </div>
      )}
      {pw.staleError && <div className="pw-note" style={{ background: "rgba(245,158,11,.12)", color: "var(--warning-dk)" }}>Couldn't refresh just now ({pw.staleError}). Showing the last report loaded.</div>}
      {d && d.dateWarning && <div className="pw-note" style={{ background: "rgba(245,158,11,.12)", color: "var(--warning-dk)" }}>{d.dateWarning}</div>}
      {d && d.summary.mismatches && d.summary.mismatches.length > 0 && (
        <div className="pw-note" style={{ background: "rgba(245,158,11,.12)", color: "var(--warning-dk)" }}>
          Note: in this report the Grand Total of {d.summary.mismatches.map((m) => `"${m.column}"`).join(", ")} differs from the sum of its parent rows. The Grand Total is shown as in the report.
        </div>
      )}
    </div>
  );
}

function KpiCard({ card, delay }) {
  const { main, finding, tone } = card;
  const Icon = tone.Icon;
  const style = tone.hero ? { animationDelay: `${delay}ms` } : { animationDelay: `${delay}ms`, "--kbg": tone.bg, "--kring": tone.ring, "--kaccent": tone.accent };
  return (
    <div className={`pw-kpi animate-in${tone.hero ? " hero" : ""}`} style={style}>
      <div className="pw-kpi-deco" />
      <div className="pw-kpi-top">
        <div className="pw-kpi-icon"><Icon width={20} height={20} /></div>
        <div className="pw-kpi-label">{main.name}</div>
      </div>
      <div className="pw-kpi-value">{fmtNum(main.total, main.decimals)}</div>
      <div className="pw-kpi-sub">
        {finding ? <>{finding.name}: <b>{fmtNum(finding.total, finding.decimals)}</b></> : main.totalFromReport ? "Grand Total" : "Total of the parent rows"}
      </div>
    </div>
  );
}

function BarTip({ active, payload, metric, total, rankOf }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0].payload;
  return (
    <div style={{ background: "var(--panel)", border: `1px solid ${CH.line}`, borderRadius: 12, padding: "10px 13px", fontSize: 12, color: "var(--text)", boxShadow: SHADOW_MD, maxWidth: 260 }}>
      <div style={{ marginBottom: 6, fontWeight: 800 }}>{p.name}</div>
      <div>{metric.name}: <b style={{ fontVariantNumeric: "tabular-nums" }}>{fmtNum(p.value, metric.decimals)}</b></div>
      {total > 0 && <div style={{ marginTop: 3 }}>Share of Grand Total: <b>{fmtPct(p.value / total)}</b></div>}
      <div style={{ marginTop: 3 }}>Rank: <b>#{rankOf(p.name)}</b> of {p.ranked} parents with a value</div>
      <div style={{ marginTop: 6, fontSize: 11, fontWeight: 600 }}>Click to see this parent's profile</div>
    </div>
  );
}

// Value at the end of each bar (only when the chart shows ten bars or fewer).
const barLabel = (decimals) => function BarValueLabel({ x, y, width, height, value }) {
  const text = fmtNum(value, decimals);
  return (
    <text x={x + width + 6} y={y + height / 2} dy={4} fontSize={11} fontWeight={700} textAnchor="start" fill="#000" style={{ fontVariantNumeric: "tabular-nums" }}>{text}</text>
  );
};

// Ranked horizontal bars, one hue: parents by the chosen column, largest first.
function ComparisonChart({ ranked, metric, topN, selected, onSelect }) {
  const shown = topN === "all" ? ranked : ranked.slice(0, topN);
  const withLabels = shown.length <= 10;
  const rankOf = (name) => ranked.findIndex((r) => r.name === name) + 1;
  const data = shown.map((r) => ({ ...r, ranked: ranked.length }));
  const longest = Math.max(...shown.map((r) => r.name.length), 6);
  return (
    <Panel title="Parent-wise comparison" delay={80}
      hint={`${metric.name} by Parent Dept · largest first${ranked.length < topN || topN === "all" ? "" : ` · top ${topN} of ${ranked.length}`}`}>
      {shown.length === 0 ? (
        <div className="empty-state"><IconInbox width={28} height={28} /><div style={{ fontSize: 13 }}>No parent has a value in “{metric.name}” in this report.</div></div>
      ) : (
        <div role="img" aria-label={`${metric.name} by parent department, largest first: ${shown.slice(0, 5).map((r) => `${r.name} ${fmtNum(r.value, metric.decimals)}`).join(", ")}`}>
          <ResponsiveContainer width="100%" height={Math.max(180, shown.length * (withLabels ? 38 : 26) + 34)}>
            <BarChart data={data} layout="vertical" margin={{ top: 4, right: withLabels ? 84 : 18, left: 4, bottom: 0 }} barCategoryGap={withLabels ? "28%" : "18%"}>
              <CartesianGrid stroke={CH.line} horizontal={false} />
              <XAxis type="number" tickFormatter={fmtCompact} tick={{ fill: "#000", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis type="category" dataKey="name" width={Math.min(170, Math.max(90, longest * 6.6))} interval={0}
                tick={{ fill: "#000", fontSize: 11.5, fontWeight: 600 }} axisLine={false} tickLine={false} />
              <Tooltip content={<BarTip metric={metric} total={metric.total} rankOf={rankOf} />} cursor={{ fill: "rgba(79,70,229,.06)" }} />
              <Bar dataKey="value" name={metric.name} radius={[0, 4, 4, 0]} maxBarSize={22} isAnimationActive={false} shape={runRight}
                onClick={(d) => d && onSelect(d.name)} style={{ cursor: "pointer" }}>
                {data.map((r) => <Cell key={r.name} fill={r.name === selected ? INK_SELECTED : INK} />)}
                {withLabels && <LabelList dataKey="value" content={barLabel(metric.decimals)} />}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}

// Key highlights for the chosen column — all read straight off the Summary.
function Highlights({ model, metric, ranked }) {
  const top = ranked[0];
  const top5 = ranked.slice(0, 5).reduce((s, r) => s + r.value, 0);
  const tiles = [
    { label: `Top parent · ${metric.name.replace(/^sum of /i, "")}`, value: top ? top.name : "—", sub: top ? fmtNum(top.value, metric.decimals) : "no values", Icon: IconTrendingUp },
    { label: "Top 5 parents hold", value: metric.total > 0 ? fmtPct(top5 / metric.total) : "—", sub: `of the Grand Total of ${metric.name}`, Icon: IconBars },
    { label: "Parents with a value", value: `${ranked.length} of ${model.parents.length}`, sub: `in ${metric.name}`, Icon: IconSitemap },
    { label: "Grand Total", value: fmtNum(metric.total, metric.decimals), sub: metric.totalFromReport ? `${metric.name} · from the report` : `${metric.name} · sum of the parent rows`, Icon: IconLayers },
  ];
  return (
    <Panel title="Key highlights" hint={`for ${metric.name}`} delay={120}>
      <div className="pw-tiles">
        {tiles.map((t) => (
          <div key={t.label} className="pw-tile">
            <div className="pw-tile-icon"><t.Icon width={17} height={17} /></div>
            <div style={{ minWidth: 0 }}>
              <div className="pw-tile-label">{t.label}</div>
              <div className="pw-tile-value">{t.value}</div>
              <div className="pw-tile-sub">{t.sub}</div>
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

// How concentrated the chosen column is: one tall segmented bar of rank tiers (ordered, so one hue
// light -> dark), each block printing its share of the Grand Total, with a legend.
function Distribution({ ranked, metric }) {
  const tiers = [
    { label: "Top 5 parents", from: 0, to: 5 },
    { label: "Parents ranked 6–10", from: 5, to: 10 },
    { label: "Parents ranked 11–20", from: 10, to: 20 },
    { label: "All other parents", from: 20, to: Infinity },
  ].map((t, i) => {
    const part = ranked.slice(t.from, t.to);
    return { ...t, i, count: part.length, value: part.reduce((s, r) => s + Math.max(0, r.value), 0) };
  }).filter((t) => t.count > 0);
  const sum = tiers.reduce((s, t) => s + t.value, 0);
  return (
    <Panel title="Distribution" hint={`share of the Grand Total of ${metric.name}, by parent rank`} delay={160}>
      {sum <= 0 ? (
        <div className="pw-empty">No positive values in “{metric.name}” in this report.</div>
      ) : (<>
        <div className="pw-seg" role="img" aria-label={tiers.map((t) => `${t.label}: ${fmtPct(t.value / sum)}`).join(", ")}>
          {tiers.map((t) => {
            const share = t.value / sum;
            return (
              <div key={t.label} className="pw-seg-block mv-run" tabIndex={0}
                title={`${t.label} (${t.count}): ${fmtNum(t.value, metric.decimals)} · ${fmtPct(share)}`}
                style={{ flex: `${share} 0 0`, "--tier": TIER_RAMP[t.i], color: TIER_TEXT[t.i] }}>
                <span>{fmtPct(share)}</span>
              </div>
            );
          })}
        </div>
        <div className="pw-legend">
          {tiers.map((t) => (
            <div key={t.label} className="pw-legend-row">
              <span className="pw-swatch" style={{ background: TIER_RAMP[t.i] }} />
              <span className="name">{t.label}</span>
              <span style={{ fontWeight: 600 }}>({t.count})</span>
              <span className="fig">{fmtNum(t.value, metric.decimals)}</span>
            </div>
          ))}
        </div>
      </>)}
    </Panel>
  );
}

// One parent across every column of the Summary: its figure, its share of that column's Grand
// Total (a meter, one hue) and its rank among the parents.
function ParentProfile({ model, parent, onSelect }) {
  const rankIn = (m) => {
    const v = parent.cells[m.k];
    if (typeof v !== "number" || v === 0) return null;
    return 1 + model.parents.filter((p) => typeof p.cells[m.k] === "number" && p.cells[m.k] > v).length;
  };
  const withValue = (m) => model.parents.filter((p) => typeof p.cells[m.k] === "number" && p.cells[m.k] !== 0).length;
  return (
    <Panel title="Parent profile" delay={120} style={{ marginBottom: 20 }}
      hint="one parent across every column of the Summary · share of each column's Grand Total"
      right={
        <div className="select-wrap" style={{ minWidth: 0 }}>
          <select value={parent.name} onChange={(e) => onSelect(e.target.value)} aria-label="Parent Dept">
            {model.parents.map((p) => <option key={p.i} value={p.name}>{p.name}</option>)}
          </select>
          <IconChevronDown className="chev" />
        </div>
      }>
      <div className="pw-meters">
        {model.measures.map((m) => {
          const v = parent.cells[m.k];
          const share = m.total > 0 && typeof v === "number" ? Math.max(0, v) / m.total : 0;
          const rank = rankIn(m);
          return (
            <div key={m.k}>
              <div className="pw-meter-head"><span className="name">{m.name}</span><span className="fig">{fmtNum(v, m.decimals)}</span></div>
              <div className="pw-meter-track" role="img" aria-label={`${m.name}: ${fmtPct(share)} of the Grand Total`}>
                <div className="pw-meter-fill mv-run" style={{ width: `${Math.min(100, share * 100)}%` }} />
              </div>
              <div className="pw-meter-foot">
                <span>{fmtPct(share)} of {fmtNum(m.total, m.decimals)}</span>
                <span>{rank ? `#${rank} of ${withValue(m)}` : "no value"}</span>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

const PAGE_SIZES = [10, 25, 50, "all"];

// The Summary sheet itself: the report's own columns and every parent row, with search, a filter,
// sorting, pagination, a sticky header, the Grand Total row and Excel export.
function SummaryTable({ model, metric, selected, onSelect, info }) {
  const [query, setQuery] = useState("");
  const [onlyMetric, setOnlyMetric] = useState(false);
  const [sort, setSort] = useState({ k: model.seqAt >= 0 ? model.seqAt : model.labelAt, dir: "asc" });
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(0);

  const q = query.trim().toLowerCase();
  const rows = useMemo(() => {
    const list = model.parents.filter((p) => (!q || p.name.toLowerCase().includes(q))
      && (!onlyMetric || (typeof p.cells[metric.k] === "number" && p.cells[metric.k] !== 0)));
    const { k, dir } = sort;
    const sign = dir === "asc" ? 1 : -1;
    return [...list].sort((a, b) => {
      const x = a.cells[k], y = b.cells[k];
      if (typeof x === "number" && typeof y === "number") return (x - y) * sign || a.i - b.i;
      if (x == null || y == null) return (x == null) - (y == null);
      return String(x).localeCompare(String(y), "en", { numeric: true }) * sign || a.i - b.i;
    });
  }, [model, q, onlyMetric, metric, sort]);

  useEffect(() => { setPage(0); }, [q, onlyMetric, metric, sort, pageSize, model]);
  const pages = pageSize === "all" ? 1 : Math.max(1, Math.ceil(rows.length / pageSize));
  const cur = Math.min(page, pages - 1);
  const shown = pageSize === "all" ? rows : rows.slice(cur * pageSize, cur * pageSize + pageSize);
  const from = rows.length ? (pageSize === "all" ? 1 : cur * pageSize + 1) : 0;
  const to = pageSize === "all" ? rows.length : Math.min(rows.length, cur * pageSize + pageSize);
  const decimalsAt = new Map(model.measures.map((m) => [m.k, m.decimals]));

  const toggleSort = (k) => setSort((s) => (s.k === k ? { k, dir: s.dir === "asc" ? "desc" : "asc" } : { k, dir: model.kinds[k] === "measure" ? "desc" : "asc" }));
  const total = model.total;

  const pageButtons = [];
  for (let i = 0; i < pages; i++) {
    if (pages > 7 && i > 0 && i < pages - 1 && Math.abs(i - cur) > 1) {
      if (pageButtons[pageButtons.length - 1] !== "…") pageButtons.push("…");
      continue;
    }
    pageButtons.push(i);
  }

  return (
    <Panel title="Parent wise summary" delay={200}
      hint={`${model.parents.length} parents · ${model.columns.length} columns, as in the report's Summary sheet · click a row for its profile`}
      right={
        <div className="pw-tools">
          <div className="input-wrap">
            <IconSearch width={15} height={15} className="input-icon" />
            <input className="input" type="search" placeholder="Search Parent Dept" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search Parent Dept" />
          </div>
          <label className="pw-check" title={`Show only parents with a value in ${metric.name}`}>
            <input type="checkbox" checked={onlyMetric} onChange={(e) => setOnlyMetric(e.target.checked)} />
            Only with {metric.name.replace(/^sum of /i, "")}
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => exportParentWiseExcel(model, rows, total, info)}
            title="Download the rows that match the search, in this order, with the Grand Total, as an Excel file">
            <IconDownload width={14} height={14} /> Excel
          </button>
        </div>
      }>
      <div className="table-wrap">
        <div className="table-scroll pw-table-scroll">
          <table className="pw-table">
            <thead>
              <tr>
                {model.columns.map((name, k) => {
                  const on = sort.k === k;
                  const numeric = model.kinds[k] !== "label";
                  return (
                    <th key={k} scope="col" className={numeric ? "pw-num" : undefined} style={{ textAlign: numeric ? "right" : "left" }}
                      aria-sort={on ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                      <button type="button" className={`pw-sort${on ? " on" : ""}`} onClick={() => toggleSort(k)} title={`Sort by ${name}`}>
                        <span>{name}</span>
                        <IconSortUp width={12} height={12} className="arrow" style={{ transform: on && sort.dir === "desc" ? "rotate(180deg)" : "none" }} />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.i} className={`hoverable${p.name === selected ? " is-sel" : ""}`} tabIndex={0}
                  onClick={() => onSelect(p.name)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelect(p.name); } }}
                  aria-selected={p.name === selected}>
                  {p.cells.map((v, k) => {
                    if (model.kinds[k] === "label") return <th key={k} scope="row">{v}</th>;
                    if (model.kinds[k] === "seq") return <td key={k} className="pw-num">{v ?? ""}</td>;
                    return <td key={k} className={`pw-num${v === 0 ? " pw-zero" : ""}`}>{fmtNum(v, decimalsAt.get(k))}</td>;
                  })}
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={model.columns.length} className="pw-empty">No parent matches{q ? ` “${query}”` : ""}{onlyMetric ? ` with a value in ${metric.name}` : ""}.</td></tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                {model.columns.map((name, k) => {
                  if (model.kinds[k] === "label") return <th key={k} scope="row">{total ? "Grand Total" : "Total (sum of rows)"}</th>;
                  if (model.kinds[k] === "seq") return <td key={k} />;
                  const m = model.measures.find((x) => x.k === k);
                  return <td key={k} className="pw-num">{fmtNum(m.total, m.decimals)}</td>;
                })}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
      <div className="pw-pager">
        <span>
          {rows.length ? `Showing ${from}–${to} of ${rows.length} parent${rows.length === 1 ? "" : "s"}` : "No rows"}
          {(q || onlyMetric) && ` (filtered from ${model.parents.length})`} · the Grand Total is for all parents
        </span>
        <div className="pw-pages">
          <span className="pw-flabel">Rows</span>
          <div className="select-wrap">
            <select value={String(pageSize)} onChange={(e) => setPageSize(e.target.value === "all" ? "all" : Number(e.target.value))} aria-label="Rows per page">
              {PAGE_SIZES.map((s) => <option key={s} value={String(s)}>{s === "all" ? "All" : s}</option>)}
            </select>
            <IconChevronDown className="chev" />
          </div>
          <button type="button" className="pw-page-btn" disabled={cur === 0} onClick={() => setPage(cur - 1)} aria-label="Previous page">
            <IconChevronLeft width={14} height={14} />
          </button>
          {pageButtons.map((b, i) => (b === "…"
            ? <span key={`gap${i}`} style={{ padding: "0 2px" }}>…</span>
            : <button key={b} type="button" className={`pw-page-btn${b === cur ? " active" : ""}`} onClick={() => setPage(b)} aria-current={b === cur ? "page" : undefined}>{b + 1}</button>))}
          <button type="button" className="pw-page-btn" disabled={cur >= pages - 1} onClick={() => setPage(cur + 1)} aria-label="Next page">
            <IconChevronLeft width={14} height={14} style={{ transform: "rotate(180deg)" }} />
          </button>
        </div>
      </div>
    </Panel>
  );
}

// metricName / topN live in the page, so the chosen column and Top N stay while another date loads.
function ReportView({ data, metricName, setMetricName, topN, setTopN }) {
  const model = useMemo(() => buildModel(data.summary), [data.summary]);
  const cards = useMemo(() => kpiCards(model.measures), [model]);
  const [selectedName, setSelectedName] = useState(null);

  // The chosen column survives a date change when the new day's Summary has it.
  const metric = model.measures.find((m) => m.name === metricName) || model.measures[0];
  const ranked = useMemo(() => (metric ? model.parents
    .map((p) => ({ name: p.name, value: p.cells[metric.k] }))
    .filter((r) => typeof r.value === "number" && r.value !== 0)
    .sort((a, b) => b.value - a.value) : []), [model, metric]);
  const selected = model.parents.find((p) => p.name === selectedName) || model.parents.find((p) => p.name === ranked[0]?.name) || model.parents[0];

  if (!metric) {
    return <StateCard tone="warn" icon={<IconFileWarning width={24} height={24} />} title="No figures in this report">The Summary sheet has no “Sum of …” columns.</StateCard>;
  }
  const missingStones = ["Sum of Dia Wt", "Sum of LGD Wt"].filter((n) => !model.columns.some((c) => c.toLowerCase() === n.toLowerCase()));

  return (
    <>
      <div className="pw-kpis">
        {cards.map((c, i) => <KpiCard key={c.main.k} card={c} delay={i * 40} />)}
      </div>

      <div className="card pw-filters animate-in" style={{ animationDelay: "60ms" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
          <span className="pw-flabel">Compare by</span>
          <div className="select-wrap" style={{ minWidth: 0 }}>
            <select value={metric.name} onChange={(e) => setMetricName(e.target.value)} aria-label="Column to compare by">
              {model.measures.map((m) => <option key={m.k} value={m.name}>{m.name}</option>)}
            </select>
            <IconChevronDown className="chev" />
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0, maxWidth: "100%" }}>
          <span className="pw-flabel">Show</span>
          <Segmented options={[5, 10, "all"]} value={topN} onChange={setTopN} getLabel={(o) => (o === "all" ? "All parents" : `Top ${o}`)} />
        </div>
        <span className="pw-hint">
          {missingStones.length > 0 ? `${missingStones.join(" and ")} ${missingStones.length > 1 ? "are" : "is"} not in this day's Summary sheet.` : "Charts follow the column chosen here."}
        </span>
      </div>

      <div className="pw-grid">
        <ComparisonChart ranked={ranked} metric={metric} topN={topN} selected={selected?.name} onSelect={setSelectedName} />
        <div className="pw-side">
          <Highlights model={model} metric={metric} ranked={ranked} />
          <Distribution ranked={ranked} metric={metric} />
        </div>
      </div>

      {selected && <ParentProfile model={model} parent={selected} onSelect={setSelectedName} />}

      <SummaryTable key={data.date} model={model} metric={metric} selected={selected?.name} onSelect={setSelectedName}
        info={{ date: data.date, long: data.long, fileName: data.fileName }} />
    </>
  );
}

// date: the picked DD-MM-YYYY or null (= newest) · onDateChange(dateOrNull) ·
// onInfo({ long, date }) | null: the shown report date, for the page header.
export default function ParentWiseDashboard({ date, onDateChange, onInfo }) {
  const { session } = useSession();
  const pw = useParentWise({ date, onDateChange });
  const data = pw.data;
  const [metricName, setMetricName] = useState(null);
  const [topN, setTopN] = useState(10);

  useEffect(() => {
    if (onInfo) onInfo(data ? { long: data.long, date: data.date } : null);
  }, [data, onInfo]);

  // Locked (needs the user's Parent Wise password) or no access: only the gate shows — no dates, no figures.
  if (pw.gate) {
    return (
      <div className="pw-page">
        <style>{PW_CSS}</style>
        {pw.gate === "locked" ? (
          <LockScreen onUnlock={pw.unlock} />
        ) : (
          <StateCard tone="error" icon={<IconLock width={24} height={24} />} title="No access to Parent Wise">
            {pw.error || "You don't have access to this section. Ask the admin if you need it."}
          </StateCard>
        )}
      </div>
    );
  }

  return (
    <div className="pw-page">
      <style>{PW_CSS}</style>
      <StatusBar pw={pw} onLock={session?.isAdmin ? null : pw.lock} />

      {data ? (
        <ReportView data={data} metricName={metricName} setMetricName={setMetricName} topN={topN} setTopN={setTopN} />
      ) : pw.status === "failed" ? (
        <StateCard tone="error" icon={<IconFileWarning width={24} height={24} />} title="Couldn't load the Parent Wise report">
          <div>{pw.error}</div>
          {!pw.notHere && <div style={{ marginTop: 10 }}>Daily reports are read from <b>V:\Auto_Report\Inventory_Parent_Wise</b> (InventoryParentwise &lt;date&gt;.xlsx).</div>}
          <button type="button" className="btn btn-ghost" onClick={pw.refresh} style={{ marginTop: 16 }}>
            <IconRefresh width={15} height={15} /> Try again
          </button>
        </StateCard>
      ) : (
        <StateCard icon={<IconSpinner width={24} height={24} />} title="Loading the Parent Wise report…">
          Reading the Summary sheet of the newest daily report.
        </StateCard>
      )}
    </div>
  );
}

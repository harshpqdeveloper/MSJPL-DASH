// Diamond & LGD Inventory page — presentation only.
// All figures come from buildInventoryModel() in ./inventoryData.js; this file never
// computes a total or holds a number of its own.
import React, { useMemo, useEffect, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LabelList } from "recharts";
import { SHADOW_MD } from "../theme.js";
import { Panel, useCountUp, CH } from "../ui.jsx";
import { runUp } from "../chartLight.jsx";
import { IconGem, IconFlask, IconPlane, IconInfo, IconLayers, IconSpinner, IconFileWarning, IconCheckCircle, IconRefresh, IconDownload, IconLock } from "../icons.jsx";
import { STONES, buildInventoryModel } from "./inventoryData.js";
import { fmtCts, fmtUsd, fmtCtsShort, fmtUsdShort, fmtCtsTick, fmtUsdTick, fmtShare, fmtCount } from "./inventoryFormat.js";
import { useInventoryReport } from "./useInventoryReport.js";
import { useSession } from "../auth/session.js";

// Chart series colours: Diamond = blue, LGD = green. Both clear 3:1 contrast on white
// and stay distinct for colour-blind readers.
const STONE_COLOR = { diamond: "#2563EB", lgd: "#16A34A" };

// Accent per headline card (blue · green · purple · orange).
const CARD_LOOK = {
  diamondWip: { accent: "#2563EB", tint: "rgba(37,99,235,.12)", grad: "var(--grad-blue)", Icon: IconGem },
  lgdWip: { accent: "#16A34A", tint: "rgba(22,163,74,.12)", grad: "var(--grad-success)", Icon: IconFlask },
  advanceExportDia: { accent: "#7C3AED", tint: "rgba(124,58,237,.12)", grad: "var(--grad-purple)", Icon: IconPlane },
  advanceExportLgd: { accent: "#EA580C", tint: "rgba(234,88,12,.12)", grad: "linear-gradient(135deg,#FDBA74,#EA580C)", Icon: IconPlane },
};

// Layout only — colours, cards, tables and buttons come from the shared GLOBAL_CSS.
// Container queries (not media queries) so the layout follows the real content width,
// whether the sidebar is open or collapsed.
const INVENTORY_CSS = `
.inv-page{container-type:inline-size;container-name:inv}
.inv-cards{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;margin-bottom:28px}
@container inv (min-width:440px){.inv-cards{grid-template-columns:repeat(2,minmax(0,1fr))}}
@container inv (min-width:940px){.inv-cards{grid-template-columns:repeat(4,minmax(0,1fr))}}
.inv-grid2{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
@container inv (min-width:800px){.inv-grid2{grid-template-columns:repeat(2,minmax(0,1fr))}}
.inv-section{margin-bottom:28px}

.inv-notice{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:14px 18px;margin-bottom:20px;border-radius:18px;
  background:linear-gradient(90deg,rgba(124,58,237,.07),rgba(59,130,246,.05));border:1px solid rgba(124,58,237,.16)}
.inv-source{display:flex;align-items:center;gap:14px;flex-wrap:wrap;padding:14px 18px;margin-bottom:20px;border-radius:18px;
  background:var(--panel);box-shadow:var(--shadow-sm)}
.inv-source-file{font-size:13px;font-weight:800;color:var(--text);word-break:break-word}
.inv-source-meta{font-size:11.5px;font-weight:600;color:var(--mut);margin-top:3px;line-height:1.5;word-break:break-word}
.inv-warn{flex-basis:100%;font-size:12px;font-weight:700;color:var(--warning-dk);background:rgba(245,158,11,.1);border-radius:10px;padding:7px 11px}
.inv-state{max-width:620px;margin:36px auto;padding:46px 26px;text-align:center}
.inv-state-icon{width:58px;height:58px;border-radius:17px;margin:0 auto 16px;display:flex;align-items:center;justify-content:center}
.inv-row-sub{display:block;font-size:11px;font-weight:500;color:var(--mut);margin-top:2px}
.inv-chip{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:700;color:var(--text);background:var(--panel);
  border:1px solid var(--line);border-radius:999px;padding:5px 12px;white-space:nowrap}

.inv-card{container-type:inline-size;padding:clamp(16px,4vw,20px) clamp(16px,4vw,22px)}
.inv-card-label{font-size:11px;letter-spacing:.07em;text-transform:uppercase;font-weight:800;color:var(--mut);line-height:1.35}
.inv-card-caption{font-size:11.5px;font-weight:600;color:var(--mut);margin-top:4px}
.inv-metric-label{font-size:10.5px;letter-spacing:.06em;text-transform:uppercase;font-weight:700;color:var(--mut);margin-bottom:6px}
.inv-card-weight{font-family:'Fraunces',serif;font-weight:700;line-height:1;letter-spacing:-.01em;font-variant-numeric:tabular-nums;
  font-size:clamp(24px,12cqi,32px);color:var(--text);white-space:nowrap}
.inv-card-value{font-weight:800;line-height:1.1;font-variant-numeric:tabular-nums;font-size:clamp(16px,8.5cqi,21px);color:var(--text);white-space:nowrap}
.inv-unit{font-family:'Inter',system-ui,sans-serif;font-size:12.5px;font-weight:700;color:var(--mut);margin-left:5px;letter-spacing:0}

.inv-section-head{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 14px}
.inv-section-head h2{margin:0;font-family:'Fraunces',serif;font-size:18px;font-weight:700;letter-spacing:-.005em;color:var(--text)}
.inv-section-bar{width:4px;height:20px;border-radius:4px;background:var(--grad-primary);flex:none}
.inv-section-hint{font-size:12px;color:var(--mut);font-weight:500}

.inv-table{font-size:12.5px}
.table-wrap .inv-table thead tr{background:var(--grad-primary)}
.table-wrap .inv-table thead th{background:transparent;padding:11px 14px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#fff;white-space:nowrap}
.inv-table tbody th,.inv-table tbody td{padding:11px 14px;border-bottom:1px solid var(--line)}
.inv-table tbody th{text-align:left;font-weight:600;color:var(--text)}
.inv-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.inv-table tbody td.inv-num{font-weight:700;color:var(--text)}
.inv-table tr.inv-total th,.inv-table tr.inv-total td{background:rgba(79,70,229,.1);color:var(--primary-dk);font-weight:800;font-size:13.5px;
  padding:13px 14px;border-bottom:none;border-top:2px solid rgba(79,70,229,.28)}
.inv-table tr.inv-total th{letter-spacing:.05em;text-transform:uppercase}

.inv-chart-empty{position:absolute;left:58px;right:8px;top:26px;bottom:34px;display:flex;align-items:center;justify-content:center;pointer-events:none}
.inv-chart-empty span{font-size:12px;font-weight:600;color:var(--mut);background:var(--panel-2);border:1px dashed var(--line);border-radius:999px;padding:6px 14px}

.inv-summary{position:relative;overflow:hidden;border-radius:22px;padding:clamp(18px,3cqi,28px);color:#fff;
  background:var(--grad-primary);box-shadow:var(--shadow-glow-primary)}
.inv-summary::before,.inv-summary::after{content:"";position:absolute;border-radius:50%;pointer-events:none}
.inv-summary::before{width:520px;height:520px;right:-160px;top:-300px;background:radial-gradient(closest-side,rgba(255,255,255,.22),transparent)}
.inv-summary::after{width:380px;height:380px;left:-140px;bottom:-240px;background:radial-gradient(closest-side,rgba(255,255,255,.12),transparent)}
.inv-summary-head{position:relative;display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px}
.inv-summary-grid{position:relative;display:grid;gap:14px;grid-template-columns:minmax(0,1fr);
  grid-template-areas:"dw" "dv" "lw" "lv" "gt"}
@container inv (min-width:440px){.inv-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr));grid-template-areas:"dw lw" "dv lv" "gt gt"}}
@container inv (min-width:860px){.inv-summary-grid{grid-template-columns:repeat(2,minmax(0,1fr)) minmax(0,1.25fr);grid-template-areas:"dw lw gt" "dv lv gt"}}
.inv-tile{min-width:0;border-radius:16px;padding:15px 17px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.22)}
.inv-tile-label{font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;font-weight:800;color:rgba(255,255,255,.86);margin-bottom:8px}
.inv-tile-num{font-family:'Fraunces',serif;font-weight:700;line-height:1.05;font-variant-numeric:tabular-nums;font-size:clamp(20px,2.6cqi,26px);overflow-wrap:anywhere}
.inv-tile-num .inv-unit{color:rgba(255,255,255,.8)}
.inv-tile-grand{display:flex;flex-direction:column;justify-content:center;background:#fff;color:var(--text);border-color:#fff;
  box-shadow:0 20px 44px -20px rgba(30,27,75,.6)}
.inv-tile-grand .inv-tile-label{color:var(--primary-dk)}
.inv-tile-grand .inv-tile-num{font-size:clamp(26px,3.6cqi,38px);color:var(--text)}
.inv-split{display:flex;height:8px;border-radius:6px;overflow:hidden;background:var(--panel-2);gap:2px;margin:14px 0 9px}
.inv-split > span{height:100%;transition:width .5s cubic-bezier(.16,1,.3,1)}
.inv-split-legend{display:flex;gap:14px;flex-wrap:wrap;font-size:11.5px;font-weight:600;color:var(--mut)}
`;

function SampleNotice() {
  return (
    <div className="inv-notice animate-in" role="note">
      <div className="icon-badge" style={{ width: 38, height: 38, borderRadius: 12, "--tint": "rgba(124,58,237,.12)", "--accent": "var(--primary-1)" }}>
        <IconInfo width={18} height={18} />
      </div>
      <div style={{ flex: 1, minWidth: 220, fontSize: 12.5, lineHeight: 1.55, color: "var(--text)" }}>
        <b>Sample data.</b> The inventory Excel file isn't connected yet, so every figure shows 0.00.
        Cards, tables, charts and totals fill in automatically once it is linked.
      </div>
      <span className="inv-chip">Weight in cts · Value in US$</span>
    </div>
  );
}

function InventoryStatCard({ card, delay }) {
  const { accent, tint, grad, Icon } = CARD_LOOK[card.key];
  const weight = useCountUp(card.weight);
  const value = useCountUp(card.value);
  return (
    <div className="card card-hover animate-in inv-card" style={{ animationDelay: `${delay}ms`, "--grad": grad }}>
      <div className="grad-top" />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 18 }}>
        <div style={{ minWidth: 0 }}>
          <div className="inv-card-label">{card.label}</div>
          <div className="inv-card-caption">{card.caption}</div>
        </div>
        <div className="icon-badge" style={{ width: 44, height: 44, borderRadius: 13, "--tint": tint, "--accent": accent }}>
          <Icon width={20} height={20} />
        </div>
      </div>

      <div className="inv-metric-label">Total weight</div>
      <div className="inv-card-weight">{fmtCts(weight)}<span className="inv-unit">cts</span></div>

      <div style={{ height: 1, background: "var(--line)", margin: "15px 0 13px" }} />

      <div className="inv-metric-label">Total value</div>
      <div className="inv-card-value">{fmtUsd(value)}</div>
    </div>
  );
}

function SectionHeading({ title, hint }) {
  return (
    <div className="inv-section-head">
      <span className="inv-section-bar" />
      <h2>{title}</h2>
      {hint && <span className="inv-section-hint">{hint}</span>}
    </div>
  );
}

function StoneTitle({ stone, text }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
      <span className="dot" style={{ width: 10, height: 10, background: STONE_COLOR[stone.key] }} />
      {text}
    </span>
  );
}

// Password screen shown in place of the page until the user enters their own inventory password
// (set for them by the admin on /admin). Same centred-card look as the dashboard sign-in page.
function InventoryLockScreen({ onUnlock }) {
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
    <div className="card inv-state animate-in" style={{ maxWidth: 400 }}>
      <div className="inv-state-icon" style={{ background: "rgba(79,70,229,.12)", color: "var(--primary-2)" }}>
        <IconLock width={22} height={22} />
      </div>
      <h2 style={{ margin: "0 0 6px", fontFamily: "'Fraunces',serif", fontWeight: 700, fontSize: 21, color: "var(--text)" }}>
        Diamond &amp; LGD Inventory
      </h2>
      <p style={{ margin: "0 0 20px", fontSize: 12.5, color: "var(--mut)", lineHeight: 1.6 }}>
        This section is password protected. Enter your inventory password to view it — the admin gives it to you.
      </p>
      <form onSubmit={submit} style={{ textAlign: "left" }}>
        <input type="password" className="input" placeholder="Inventory password" autoFocus autoComplete="off"
          aria-label="Inventory password" value={password} onChange={(e) => setPassword(e.target.value)}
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

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayText = (d) => `${String(d.getDate()).padStart(2, "0")} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`; // same form as reportDate

// "Report as of 20 Dec 2026, 11:48 pm": the report's date + the time the file was saved. A report
// saved after midnight (the next day) shows that save day too, so the time is never misread.
function reportAsOf(report) {
  const savedAt = report.mtimeMs ? new Date(report.mtimeMs) : null;
  if (!savedAt) return report.reportDate || "";
  const time = savedAt.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  const savedDay = dayText(savedAt);
  if (!report.reportDate || savedDay === report.reportDate) return `${savedDay}, ${time}`;
  return `${report.reportDate} · saved ${savedDay}, ${time}`;
}

// Which report was read, when, and how the values were worked out.
function ReportSource({ report, warning, onLock }) {
  return (
    <div className="inv-source animate-in" role="note">
      <div className="icon-badge" style={{ width: 38, height: 38, borderRadius: 12, "--tint": "rgba(22,163,74,.12)", "--accent": "#15803D" }}>
        <IconCheckCircle width={18} height={18} />
      </div>
      <div style={{ flex: 1, minWidth: 220 }}>
        <div className="inv-source-file">{report.fileName}</div>
        <div className="inv-source-meta">
          Report as of {reportAsOf(report)}
        </div>
      </div>
      <span className="inv-chip" title="The report's Value column is blank, so each stone line is valued at its Weight × Rate">Value = Weight × Rate</span>
      {report.fileAvailable ? (
        <a className="btn btn-primary" href="/api/inventory/file" title={`Download ${report.fileName}`} style={{ textDecoration: "none" }}>
          <IconDownload width={15} height={15} /> Download Excel
        </a>
      ) : (
        <button type="button" className="btn btn-ghost" disabled title="The Excel file becomes available after the next sync from the office PC">
          <IconDownload width={15} height={15} /> Download Excel
        </button>
      )}
      {onLock && ( /* admins open it without a password, so they get no Lock button */
        <button type="button" className="btn btn-ghost" onClick={onLock} title="Lock this section again; the password is asked next time">
          <IconLock width={15} height={15} /> Lock
        </button>
      )}
      {warning && <div className="inv-warn">{warning}</div>}
    </div>
  );
}

function StateCard({ tone, icon, title, children }) {
  const err = tone === "error";
  return (
    <div className="card inv-state animate-in">
      <div className="inv-state-icon" style={{ background: err ? "rgba(239,68,68,.12)" : "rgba(124,58,237,.12)", color: err ? "var(--danger-dk)" : "var(--primary-2)" }}>
        {icon}
      </div>
      <div style={{ fontSize: 16.5, fontWeight: 700, marginBottom: 8, color: "var(--text)" }}>{title}</div>
      <div style={{ fontSize: 12.5, color: "var(--mut)", lineHeight: 1.6, wordBreak: "break-word" }}>{children}</div>
    </div>
  );
}

const linesText = (n, word) => (n ? `${fmtCount(n)} ${word}${n === 1 ? "" : "s"}` : `no ${word}s`);

// Category · Weight (Cts) · Value ($), with a highlighted total row.
function StockTable({ title, stone, rows, total, lineWord, showLines, delay }) {
  return (
    <Panel title={<StoneTitle stone={stone} text={title} />} hint="weight in carats · value in US dollars" delay={delay}>
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="inv-table">
            <thead>
              <tr>
                <th scope="col" style={{ textAlign: "left" }}>Category</th>
                <th scope="col" className="inv-num">Weight (Cts)</th>
                <th scope="col" className="inv-num">Value ($)</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="hoverable">
                  <th scope="row">{r.label}{showLines && <span className="inv-row-sub">{linesText(r.lines, lineWord)}</span>}</th>
                  <td className="inv-num">{fmtCts(r.weight)}</td>
                  <td className="inv-num">{fmtUsd(r.value)}</td>
                </tr>
              ))}
              <tr className="inv-total">
                <th scope="row">Total</th>
                <td className="inv-num">{fmtCts(total.weight)}</td>
                <td className="inv-num">{fmtUsd(total.value)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </Panel>
  );
}

function SeriesLegend() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      {STONES.map((s) => (
        <span key={s.key} style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 700, color: "var(--text)" }}>
          <span style={{ width: 10, height: 10, borderRadius: 3, background: STONE_COLOR[s.key], flex: "none" }} />
          {s.label}
        </span>
      ))}
    </div>
  );
}

// Tooltip with full two-decimal figures (bar labels use the short form).
function ChartTooltip({ active, payload, label, format }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div style={{ background: "var(--panel)", border: `1px solid ${CH.line}`, borderRadius: 12, padding: "10px 13px", fontSize: 12, color: "var(--text)", boxShadow: SHADOW_MD }}>
      <div style={{ marginBottom: 5, fontWeight: 700 }}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} style={{ display: "flex", alignItems: "center", gap: 6, padding: "1px 0" }}>
          <span className="dot" style={{ background: p.color }} />{p.name}: <b style={{ fontVariantNumeric: "tabular-nums" }}>{format(p.value)}</b>
        </div>
      ))}
    </div>
  );
}

// Grouped columns: one group per stock category, one bar per stone. One unit per chart.
function ComparisonChart({ title, hint, rows, fullFormat, labelFormat, tickFormat, delay }) {
  const max = Math.max(0, ...rows.flatMap((r) => STONES.map((s) => r[s.key])));
  const empty = max <= 0;
  return (
    <Panel title={title} hint={hint} delay={delay} right={<SeriesLegend />}>
      <div style={{ position: "relative" }}>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={rows} margin={{ top: 26, right: 8, left: 0, bottom: 4 }} barGap={22} barCategoryGap="20%">
            <CartesianGrid strokeDasharray="3 3" stroke={CH.line} vertical={false} />
            <XAxis dataKey="name" interval={0} tick={{ fill: CH.mut, fontSize: 11.5, fontWeight: 600 }} axisLine={{ stroke: CH.line }} tickLine={false} />
            <YAxis width={58} tickFormatter={tickFormat} tick={{ fill: CH.mut, fontSize: 11 }} axisLine={false} tickLine={false}
              domain={empty ? [0, 1] : [0, "auto"]} ticks={empty ? [0] : undefined} />
            <Tooltip content={<ChartTooltip format={fullFormat} />} cursor={{ fill: "rgba(79,70,229,.06)" }} />
            {STONES.map((s) => (
              <Bar key={s.key} dataKey={s.key} name={s.label} fill={STONE_COLOR[s.key]} barSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} shape={runUp}>
                <LabelList dataKey={s.key} position="top" offset={8} formatter={labelFormat} fill={CH.mut} fontSize={11} fontWeight={700} />
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
        {empty && <div className="inv-chart-empty"><span>No stock recorded yet</span></div>}
      </div>
    </Panel>
  );
}

function SummaryTile({ area, label, children }) {
  return (
    <div className="inv-tile" style={{ gridArea: area }}>
      <div className="inv-tile-label">{label}</div>
      <div className="inv-tile-num">{children}</div>
    </div>
  );
}

function InventorySummary({ summary }) {
  const { totals, grandTotalValue } = summary;
  const grand = useCountUp(grandTotalValue);
  return (
    <section className="inv-summary animate-in" style={{ animationDelay: "200ms" }} aria-label="Total inventory summary">
      <div className="inv-summary-head">
        <div className="icon-badge" style={{ width: 44, height: 44, borderRadius: 13, "--tint": "rgba(255,255,255,.18)", "--accent": "#fff" }}>
          <IconLayers width={20} height={20} />
        </div>
        <div style={{ minWidth: 0 }}>
          <h3 style={{ margin: 0, fontSize: 13, fontWeight: 800, letterSpacing: ".06em", textTransform: "uppercase" }}>Total Inventory Summary</h3>
          <div style={{ fontSize: 11.5, color: "rgba(255,255,255,.85)", marginTop: 3, fontWeight: 500 }}>Diamond &amp; LGD · WIP bag studded + WIP loose + advance export</div>
        </div>
      </div>

      <div className="inv-summary-grid">
        <SummaryTile area="dw" label="Total Diamond Weight">{fmtCts(totals.diamond.weight)}<span className="inv-unit">cts</span></SummaryTile>
        <SummaryTile area="lw" label="Total LGD Weight">{fmtCts(totals.lgd.weight)}<span className="inv-unit">cts</span></SummaryTile>
        <SummaryTile area="dv" label="Total Diamond Value">{fmtUsd(totals.diamond.value)}</SummaryTile>
        <SummaryTile area="lv" label="Total LGD Value">{fmtUsd(totals.lgd.value)}</SummaryTile>

        <div className="inv-tile inv-tile-grand" style={{ gridArea: "gt" }}>
          <div className="inv-tile-label">Grand Total Inventory Value</div>
          <div className="inv-tile-num">{fmtUsd(grand)}</div>
          <div className="inv-split" aria-hidden="true">
            {grandTotalValue > 0 && STONES.map((s) => (
              <span key={s.key} className="mv-run" style={{ width: `${(100 * totals[s.key].value) / grandTotalValue}%`, background: STONE_COLOR[s.key] }} />
            ))}
          </div>
          <div className="inv-split-legend">
            {STONES.map((s) => (
              <span key={s.key} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span className="dot" style={{ background: STONE_COLOR[s.key] }} />
                {s.label} {fmtShare(totals[s.key].value, grandTotalValue)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// Normally loads the daily report from the server. Pass `data` (an inventory object, shape
// in inventoryData.js) to show fixed figures instead, e.g. SAMPLE_INVENTORY for a preview.
// `onReport` receives { reportDate, mtimeMs, fileName } whenever a report loads (header text),
// and null when none is shown (e.g. while the page is locked).
// The live page is password protected (lib/inventoryLock.js): until the password is entered it
// shows only the password screen, and the server sends no figures.
export default function InventoryDashboard({ data, refreshToken = 0, onReport }) {
  const { session } = useSession();
  const live = useInventoryReport({ enabled: data === undefined, refreshToken });
  const report = data === undefined ? live.report : null;
  const source = data !== undefined ? data : report && report.data;
  const model = useMemo(() => (source ? buildInventoryModel(source) : null), [source]);

  useEffect(() => {
    if (onReport) onReport(report ? { reportDate: report.reportDate, mtimeMs: report.mtimeMs, fileName: report.fileName } : null);
  }, [report, onReport]);

  if (!model) {
    return (
      <div className="inv-page">
        <style>{INVENTORY_CSS}</style>
        {live.status === "locked" ? (
          <InventoryLockScreen onUnlock={live.unlock} />
        ) : live.status === "noaccess" ? (
          <StateCard tone="error" icon={<IconLock width={24} height={24} />} title="No access to Diamond & LGD Inventory">
            Your access to this section has been removed. Ask the admin if you need it.
          </StateCard>
        ) : live.status === "error" ? (
          <StateCard tone="error" icon={<IconFileWarning width={24} height={24} />} title="Couldn't load the Diamond & LGD report">
            <div>{live.error}</div>
            <div style={{ marginTop: 10 }}>The page looks for the newest <b>DIA &amp; LGD STOCK SUMMARY dd.mm.yyyy.xlsx</b> in the daily report folders.</div>
            <button type="button" className="btn btn-ghost" onClick={live.retry} style={{ marginTop: 18 }}>
              <IconRefresh width={15} height={15} /> Try again
            </button>
          </StateCard>
        ) : (
          <StateCard icon={<IconSpinner width={24} height={24} />} title="Loading the Diamond & LGD report…">
            Reading the latest DIA &amp; LGD STOCK SUMMARY from the daily report folder.
          </StateCard>
        )}
      </div>
    );
  }

  return (
    <div className="inv-page">
      <style>{INVENTORY_CSS}</style>

      {model.isSample && <SampleNotice />}
      {report && <ReportSource report={report} warning={live.warning} onLock={session?.isAdmin ? null : live.lock} />}

      <div className="inv-cards">
        {model.cards.map((c, i) => <InventoryStatCard key={c.key} card={c} delay={i * 40} />)}
      </div>

      {model.sections.map((sec, si) => (
        <section key={sec.key} className="inv-section" aria-label={sec.label}>
          <SectionHeading title={sec.label} hint={sec.hint} />
          <div className="inv-grid2">
            {STONES.map((s, i) => (
              <StockTable key={s.key} title={`${sec.label} – ${s.label}`} stone={s} lineWord={sec.lineWord} showLines={!model.isSample}
                rows={sec.byStone[s.key].rows} total={sec.byStone[s.key].total} delay={80 + si * 40 + i * 20} />
            ))}
          </div>
        </section>
      ))}

      <section className="inv-section" aria-label="Diamond vs LGD comparison">
        <SectionHeading title="Diamond vs LGD" hint="weight and value compared by stock category" />
        <div className="inv-grid2">
          <ComparisonChart title="Stock Weight Comparison (Cts)" hint="carats by stock category" rows={model.charts.weight}
            fullFormat={(v) => `${fmtCts(v)} cts`} labelFormat={fmtCtsShort} tickFormat={fmtCtsTick} delay={160} />
          <ComparisonChart title="Stock Value Comparison ($)" hint="US dollars by stock category" rows={model.charts.value}
            fullFormat={fmtUsd} labelFormat={fmtUsdShort} tickFormat={fmtUsdTick} delay={180} />
        </div>
      </section>

      <InventorySummary summary={model.summary} />
    </div>
  );
}

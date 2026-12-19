// ACC STORE REPORT — Stock Ledger · Material Receipt · Consumption Register (presentation only).
// Figures come from the local data service (lib/accStoreFile.js via useAccStore); totals are the
// Excel's own Grand Total rows. Each report shows only its three approved columns.
import React, { useEffect, useMemo, useState } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, LabelList } from "recharts";
import { REDUCED_MOTION, SHADOW_MD } from "../theme.js";
import { Panel, Segmented, CH, useCountUp } from "../ui.jsx";
import {
  IconRefresh, IconSearch, IconDownload, IconPrinter, IconFileWarning, IconInbox, IconSpinner, IconPackage, IconLayers, IconChevronDown, IconLock,
} from "../icons.jsx";
import { ACC_REPORTS, accReportByNav } from "./accStoreConfig.js";
import { fmtMoney, fmtMoneyCompact, CURRENCY_NOTE, fmtQty, fmtCount, fmtTime, fmtDateTime } from "./accStoreFormat.js";
import { useAccStore } from "./useAccStore.js";
import { useSession } from "../auth/session.js";
import { exportExcel, exportPdf } from "./accStoreExport.js";

// Layout only — colours, cards, tables and buttons come from the shared GLOBAL_CSS. Container
// queries follow the real content width (sidebar open or collapsed).
const ACC_CSS = `
.acc-page{container-type:inline-size;container-name:acc}
.acc-bar{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap;padding:14px 18px;margin-bottom:16px;border-radius:18px}
.acc-status{display:inline-flex;align-items:center;gap:8px;font-size:12px;font-weight:800;border-radius:999px;padding:5px 12px;white-space:nowrap}
.acc-status .dot{width:9px;height:9px}
.acc-meta{flex:1;min-width:220px;font-size:11.5px;font-weight:600;color:var(--mut);line-height:1.55;word-break:break-word}
.acc-meta b{color:var(--text)}
.acc-note{flex-basis:100%;font-size:12px;font-weight:700;border-radius:10px;padding:7px 11px}
.acc-tabs{margin-bottom:18px;max-width:100%}
.acc-kpis{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;margin-bottom:16px}
@container acc (min-width:620px){.acc-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}
.acc-kpi{container-type:inline-size;padding:clamp(16px,4vw,20px) clamp(16px,4vw,22px)}
.acc-kpi-label{font-size:11px;letter-spacing:.07em;text-transform:uppercase;font-weight:800;color:var(--mut);line-height:1.35}
.acc-kpi-num{font-family:'Fraunces',serif;font-weight:700;line-height:1.05;letter-spacing:-.01em;font-variant-numeric:tabular-nums;
  font-size:clamp(22px,11cqi,32px);color:var(--text);white-space:nowrap;margin-top:16px}
.acc-kpi-sub{font-size:11.5px;font-weight:600;color:var(--mut);margin-top:8px}
.acc-file{font-size:11.5px;font-weight:600;color:var(--mut);margin:0 2px 16px;line-height:1.6;word-break:break-word}
.acc-grid2{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-items:start}
@container acc (min-width:880px){.acc-grid2{grid-template-columns:repeat(2,minmax(0,1fr))}}
.acc-table{font-size:12.5px}
.table-wrap .acc-table thead tr{background:var(--grad-primary)}
.table-wrap .acc-table thead th{background:transparent;padding:11px 14px;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:#fff;white-space:nowrap}
.acc-table tbody th,.acc-table tbody td{padding:10px 14px;border-bottom:1px solid var(--line)}
.acc-table tbody th{text-align:left;font-weight:600;color:var(--text)}
.acc-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.acc-table tbody td.acc-num{font-weight:700;color:var(--text)}
.acc-table tr.acc-total th,.acc-table tr.acc-total td{background:rgba(79,70,229,.1);color:var(--primary-dk);font-weight:800;font-size:13.5px;
  padding:13px 14px;border-bottom:none;border-top:2px solid rgba(79,70,229,.28)}
.acc-table tr.acc-total th{letter-spacing:.05em;text-transform:uppercase}
.acc-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.acc-tools .input-wrap{width:min(210px,100%)}
.acc-state{max-width:640px;margin:26px auto;padding:42px 26px;text-align:center}
.acc-state-icon{width:56px;height:56px;border-radius:16px;margin:0 auto 14px;display:flex;align-items:center;justify-content:center}
`;

const STATUS_LOOK = {
  ok: { text: "All 3 reports loaded", color: "var(--success-dk)", bg: "rgba(34,197,94,.12)", dot: "var(--success)" },
  partial: { text: "Some reports not available", color: "var(--warning-dk)", bg: "rgba(245,158,11,.14)", dot: "var(--warning)" },
  failed: { text: "Couldn't load data", color: "var(--danger-dk)", bg: "rgba(239,68,68,.12)", dot: "var(--danger)" },
  loading: { text: "Loading…", color: "var(--mut)", bg: "var(--panel-2)", dot: "var(--faint)" },
};

function StateCard({ tone = "info", icon, title, children }) {
  const look = { error: ["rgba(239,68,68,.12)", "var(--danger-dk)"], warn: ["rgba(245,158,11,.14)", "var(--warning-dk)"], info: ["rgba(124,58,237,.12)", "var(--primary-2)"] }[tone];
  return (
    <div className="card acc-state animate-in">
      <div className="acc-state-icon" style={{ background: look[0], color: look[1] }}>{icon}</div>
      <div style={{ fontSize: 16.5, fontWeight: 700, marginBottom: 8, color: "var(--text)" }}>{title}</div>
      <div style={{ fontSize: 12.5, color: "var(--mut)", lineHeight: 1.6, wordBreak: "break-word" }}>{children}</div>
    </div>
  );
}

// "C:\\…\\ACC STORE REPORT\\18-12-2026" -> "ACC STORE REPORT\\18-12-2026" (the full path shows on hover).
const shortPath = (p) => String(p || "").split(/[\\/]/).filter(Boolean).slice(-2).join("\\");

// Status · date picker · last refresh · source folder · Refresh.
// Password screen shown in place of the module until the user enters their own ACC STORE REPORT
// password (set for them by the admin on /admin) — same look as the inventory's.
function AccLockScreen({ onUnlock }) {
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
    <div className="card acc-state animate-in" style={{ maxWidth: 400 }}>
      <div className="acc-state-icon" style={{ background: "rgba(79,70,229,.12)", color: "var(--primary-2)" }}>
        <IconLock width={22} height={22} />
      </div>
      <h2 style={{ margin: "0 0 6px", fontFamily: "'Fraunces',serif", fontWeight: 700, fontSize: 21, color: "var(--text)" }}>A/C Store Report</h2>
      <p style={{ margin: "0 0 20px", fontSize: 12.5, color: "var(--mut)", lineHeight: 1.6 }}>
        This section is password protected. Enter your A/C Store Report password to view it — the admin gives it to you.
      </p>
      <form onSubmit={submit} style={{ textAlign: "left" }}>
        <input type="password" className="input" placeholder="A/C Store Report password" autoFocus autoComplete="off"
          aria-label="A/C Store Report password" value={password} onChange={(e) => setPassword(e.target.value)}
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

function StatusBar({ acc, dayFolder, okCount, onLock }) {
  const look = STATUS_LOOK[acc.status];
  const missingNames = acc.data ? ACC_REPORTS.filter((r) => acc.data.reports[r.key].status !== "ok").map((r) => r.label) : [];
  const statusText = acc.status === "partial" ? `${okCount} of 3 reports loaded · not available: ${missingNames.join(", ")}` : look.text;
  const newer = !acc.following && acc.latest && acc.effectiveDate !== acc.latest
    ? acc.dates.find((d) => d.date === acc.latest) : null;
  return (
    <div className="card acc-bar animate-in">
      <span className="acc-status" style={{ color: look.color, background: look.bg }} role="status">
        <span className="dot" style={{ background: look.dot }} />{statusText}
      </span>

      {acc.dates.length > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0 }}>
          <span style={{ fontSize: 11, color: "var(--mut)", fontWeight: 800, textTransform: "uppercase", letterSpacing: ".05em", flex: "none" }}>Report date</span>
          <div className="select-wrap" style={{ minWidth: 0 }}>
            <select value={acc.effectiveDate || ""} onChange={(e) => acc.selectDate(e.target.value)} aria-label="Report date">
              {acc.dates.map((d) => (
                <option key={d.date} value={d.date}>{d.long}{d.date === acc.latest ? " (latest)" : ""}</option>
              ))}
            </select>
            <IconChevronDown className="chev" />
          </div>
        </div>
      )}

      <div className="acc-meta">
        {acc.syncedAt && <>Last refreshed <b>{fmtTime(acc.syncedAt)}</b></>}
        {(dayFolder || acc.folder) && <>{acc.syncedAt ? " · " : ""}Source: <b title={dayFolder || acc.folder}>{shortPath(dayFolder || acc.folder)}</b></>}
        {acc.data?.uploadedAt && <> · Uploaded from the office PC <b>{fmtDateTime(acc.data.uploadedAt)}</b></>}
      </div>

      <button type="button" className="btn btn-ghost" onClick={acc.refresh} disabled={acc.refreshing} title="Re-read the selected date's reports now">
        <IconRefresh width={14} height={14} style={acc.refreshing ? { animation: "spin .8s linear infinite" } : undefined} /> Refresh
      </button>
      {onLock && ( /* admins open it without a password, so they get no Lock button */
        <button type="button" className="btn btn-ghost" onClick={onLock} title="Lock this section again; your password is asked next time">
          <IconLock width={14} height={14} /> Lock
        </button>
      )}

      {newer && (
        <div className="acc-note" style={{ background: "rgba(79,70,229,.08)", color: "var(--primary-dk)" }}>
          You're viewing an older report. The newest is {newer.long}.{" "}
          <button type="button" className="btn btn-ghost" style={{ padding: "3px 10px", marginLeft: 6 }} onClick={() => acc.selectDate(acc.latest)}>Show latest</button>
        </div>
      )}
      {acc.staleError && <div className="acc-note" style={{ background: "rgba(245,158,11,.12)", color: "var(--warning-dk)" }}>Couldn't refresh just now ({acc.staleError}). Showing the last data loaded.</div>}
    </div>
  );
}

function Kpi({ label, value, format, sub, def, icon, delay }) {
  const animated = useCountUp(value ?? 0);
  return (
    <div className="card card-hover animate-in acc-kpi" style={{ animationDelay: `${delay}ms`, "--grad": def.grad }}>
      <div className="grad-top" />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
        <div className="acc-kpi-label">{label}</div>
        <div className="icon-badge" style={{ width: 42, height: 42, borderRadius: 13, "--tint": def.tint, "--accent": def.color }}>{icon}</div>
      </div>
      <div className="acc-kpi-num">{value == null ? "—" : format(animated)}</div>
      {sub && <div className="acc-kpi-sub">{sub}</div>}
    </div>
  );
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  const p = payload[0];
  return (
    <div style={{ background: "var(--panel)", border: `1px solid ${CH.line}`, borderRadius: 12, padding: "10px 13px", fontSize: 12, color: "var(--text)", boxShadow: SHADOW_MD }}>
      <div style={{ marginBottom: 5, fontWeight: 700 }}>{p.payload.full || label}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span className="dot" style={{ background: p.color }} />{p.name}: <b style={{ fontVariantNumeric: "tabular-nums" }}>{fmtMoney(p.value)}</b>
      </div>
      {p.payload.qty != null && <div style={{ marginTop: 3, color: "var(--mut)" }}>Qty: <b style={{ color: "var(--text)" }}>{fmtQty(p.payload.qty)}</b></div>}
    </div>
  );
}

// Value label at the end of each bar (inside when it fits, otherwise just past it).
const BarValueLabel = ({ x, y, width, height, value }) => {
  const text = fmtMoneyCompact(value);
  const inside = width >= text.length * 6.5 + 16;
  return (
    <text x={inside ? x + width - 6 : x + width + 6} y={y + height / 2} dy={4} fontSize={11} fontWeight={700}
      textAnchor={inside ? "end" : "start"} fill={inside ? "#fff" : CH.mut} style={{ fontVariantNumeric: "tabular-nums" }}>{text}</text>
  );
};

function CategoryChart({ def, report }) {
  const data = useMemo(() => [...report.rows]
    .filter((r) => r.amount != null)
    .sort((a, b) => b.amount - a.amount)
    .map((r) => ({ name: r.name, full: r.fullName || r.name, amount: r.amount, qty: r.qty })), [report]);
  return (
    <Panel title={def.chart.title} hint={def.chart.hint} delay={120}>
      {data.length === 0 ? (
        <div className="empty-state"><IconInbox width={28} height={28} /><div style={{ fontSize: 13 }}>No categories in this report.</div></div>
      ) : (
        <ResponsiveContainer width="100%" height={Math.max(220, data.length * 30 + 20)}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 70, left: 4, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={CH.line} horizontal={false} />
            <XAxis type="number" tickFormatter={fmtMoneyCompact} tick={{ fill: CH.faint, fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis type="category" dataKey="name" width={160} interval={0} tick={{ fill: CH.mut, fontSize: 11 }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(79,70,229,.06)" }} />
            <Bar dataKey="amount" name={def.chart.series} fill={def.color} barSize={18} radius={[0, 4, 4, 0]} isAnimationActive={!REDUCED_MOTION}>
              <LabelList dataKey="amount" content={BarValueLabel} />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Panel>
  );
}

function ReportTable({ def, report, date, dayLong }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const shown = q ? report.rows.filter((r) => [r.name, r.fullName, r.code].some((v) => v && v.toLowerCase().includes(q))) : report.rows;
  const [c0, c1, c2] = report.columns;
  return (
    <Panel title={def.title} hint={`${fmtCount(report.count)} categories · ${c2} in ${CURRENCY_NOTE}`} delay={160}
      right={
        <div className="acc-tools">
          <div className="input-wrap">
            <IconSearch width={15} height={15} className="input-icon" />
            <input className="input" type="search" placeholder="Search category" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Search category" />
          </div>
          <button type="button" className="btn btn-ghost" onClick={() => exportExcel(def, report, date, dayLong)} title="Download this report as an Excel file">
            <IconDownload width={14} height={14} /> Excel
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => exportPdf(def, report, date, dayLong)} title='Opens the print dialog — choose "Save as PDF"'>
            <IconPrinter width={14} height={14} /> PDF
          </button>
        </div>
      }>
      <div className="table-wrap">
        <div className="table-scroll">
          <table className="acc-table">
            <thead>
              <tr>
                <th scope="col" style={{ textAlign: "left" }}>{c0}</th>
                <th scope="col" className="acc-num">{c1}</th>
                <th scope="col" className="acc-num">{c2}</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={`${r.excelRow}`} className="hoverable">
                  <th scope="row" title={r.fullName && r.fullName !== r.name ? r.fullName : undefined}>{r.name}</th>
                  <td className="acc-num">{fmtQty(r.qty)}</td>
                  <td className="acc-num">{fmtMoney(r.amount)}</td>
                </tr>
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={3} style={{ textAlign: "center", color: "var(--mut)", padding: 18 }}>No category matches “{query}”.</td></tr>
              )}
              <tr className="acc-total">
                <th scope="row">Grand Total</th>
                <td className="acc-num">{fmtQty(report.totals.qty)}</td>
                <td className="acc-num">{fmtMoney(report.totals.amount)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      {q && <div style={{ fontSize: 11.5, color: "var(--mut)", marginTop: 10 }}>Showing {shown.length} of {report.count} categories · the Grand Total is for all categories.</div>}
    </Panel>
  );
}

function ReportView({ def, report, data }) {
  if (report.status !== "ok") {
    const missing = report.status === "missing";
    return (
      <StateCard tone={missing ? "warn" : "error"} icon={<IconFileWarning width={24} height={24} />}
        title={missing ? `${def.title} not available for ${data.long}` : `Couldn't read the ${def.title}`}>
        <div>{report.message}</div>
        {report.fileName && <div style={{ marginTop: 6 }}>File: <b>{report.fileName}</b></div>}
        <div style={{ marginTop: 10 }}>Looked in: <span style={{ wordBreak: "break-all" }}>{data.dayFolder}</span></div>
        <div style={{ marginTop: 6 }}>The other reports for this date are not affected.</div>
      </StateCard>
    );
  }
  const Icon = def.icon;
  const totalsNote = report.totals.source === "grandTotal" ? "from the report's Grand Total row" : "sum of the categories (no Grand Total row in the file)";
  return (
    <>
      <div className="acc-kpis">
        <Kpi def={def} label={def.kpi.qty} value={report.totals.qty} format={fmtQty} sub={totalsNote} icon={<IconLayers width={19} height={19} />} delay={0} />
        <Kpi def={def} label={def.kpi.amount} value={report.totals.amount} format={fmtMoney} sub={totalsNote} icon={<Icon width={19} height={19} />} delay={40} />
        <Kpi def={def} label={def.kpi.count} value={report.count} format={fmtCount} sub={`${report.columns[0]} rows in the report`} icon={<IconPackage width={19} height={19} />} delay={80} />
      </div>

      <div className="acc-file">
        File <b style={{ color: "var(--text)" }}>{report.file || report.fileName}</b> · saved {fmtDateTime(report.mtimeMs)}
        {report.period && <> · report period {report.period.text.replace(/^date\s*:\s*/i, "")}</>}
        {report.periodWarning && <div style={{ color: "var(--warning-dk)", fontWeight: 700, marginTop: 4 }}>{report.periodWarning}</div>}
        {!report.checkOk && report.check && (
          <div style={{ color: "var(--warning-dk)", fontWeight: 700, marginTop: 4 }}>
            Note: the Excel's Grand Total differs from the sum of its category rows
            {report.check.qty ? ` (qty by ${fmtQty(report.check.qty)})` : ""}{report.check.amount ? ` (amount by ${fmtMoney(report.check.amount)})` : ""}. The Grand Total is shown as in the file.
          </div>
        )}
      </div>

      <div className="acc-grid2">
        <CategoryChart def={def} report={report} />
        <ReportTable key={`${data.date}-${def.key}`} def={def} report={report} date={data.date} dayLong={data.long} />
      </div>
    </>
  );
}

// nav: "acc-stock" | "acc-receipt" | "acc-consumption" · onNav(navKey) switches report.
// date: the picked DD-MM-YYYY or null (= newest) · onDateChange(dateOrNull).
// onInfo({ long }) | null: the shown date, for the page header.
export default function AccStoreDashboard({ nav, onNav, date, onDateChange, onInfo }) {
  const def = accReportByNav(nav) || ACC_REPORTS[0];
  const { session } = useSession();
  const acc = useAccStore({ date, onDateChange });
  const data = acc.data;

  useEffect(() => {
    if (onInfo) onInfo(data ? { long: data.long, date: data.date } : null);
  }, [data, onInfo]);

  // Locked (needs the user's ACC password) or no access: only the gate shows — no dates, no figures.
  if (acc.gate) {
    return (
      <div className="acc-page">
        <style>{ACC_CSS}</style>
        {acc.gate === "locked" ? (
          <AccLockScreen onUnlock={acc.unlock} />
        ) : (
          <StateCard tone="error" icon={<IconLock width={24} height={24} />} title="No access to A/C Store Report">
            {acc.error || "You don't have access to this section. Ask the admin if you need it."}
          </StateCard>
        )}
      </div>
    );
  }

  const okCount = data ? Object.values(data.reports).filter((r) => r.status === "ok").length : 0;

  return (
    <div className="acc-page">
      <style>{ACC_CSS}</style>
      <StatusBar acc={acc} dayFolder={data && data.dayFolder} okCount={okCount} onLock={session?.isAdmin ? null : acc.lock} />

      <div className="acc-tabs">
        <Segmented options={ACC_REPORTS} value={def} getKey={(r) => r.nav} getLabel={(r) => r.label} onChange={(r) => onNav(r.nav)} />
      </div>

      {data ? (
        <ReportView def={def} report={data.reports[def.key]} data={data} />
      ) : acc.status === "failed" ? (
        <StateCard tone="error" icon={<IconFileWarning width={24} height={24} />} title="Couldn't load the A/C Store Report">
          <div>{acc.error}</div>
          {!acc.notHere && <div style={{ marginTop: 10 }}>Daily reports go in <b>ACC STORE REPORT\DD-MM-YYYY</b> inside the dashboard folder.</div>}
          <button type="button" className="btn btn-ghost" onClick={acc.refresh} style={{ marginTop: 16 }}>
            <IconRefresh width={15} height={15} /> Try again
          </button>
        </StateCard>
      ) : (
        <StateCard icon={<IconSpinner width={24} height={24} />} title="Loading the store reports…">
          Reading the Stock Ledger, Material Receipt and Consumption reports.
        </StateCard>
      )}
    </div>
  );
}

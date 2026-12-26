import React, { useState, useMemo, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Cell, PieChart, Pie, Tooltip, CartesianGrid, LabelList } from "recharts";
import logoSmall from "./assets/logo-small.png";
import { C, GRAD_BLUE, GRAD_PURPLE, GRAD_GOLD, GRAD_SILVER, GRAD_PLAT, GRAD_SUCCESS, GLOBAL_CSS, REDUCED_MOTION } from "./theme.js";
import { Segmented, PopoverButton, CH, TT, useCountUp, MiniBars, StatCard, Panel } from "./ui.jsx";
import {
  IconChevronDown, IconInbox,
  IconMenu, IconChevronLeft, IconGrid, IconUser, IconGem,
  IconLayers, IconTrendingUp, IconShieldCheck, IconCalendar, IconX, IconSearch, IconUsers, IconLogOut, IconPackage,
  IconSitemap,
} from "./icons.jsx";
import { loadUiSession, saveUiSession } from "./sessionPersistence.js";
import { useSession } from "./auth/session.js";
import FooterTrigger from "./analytics/FooterTrigger.jsx";
import InventoryDashboard from "./inventory/InventoryDashboard.jsx";
import AccStoreDashboard from "./accStore/AccStoreDashboard.jsx";
import { ACC_REPORTS, ACC_NAV_KEYS, accReportByNav } from "./accStore/accStoreConfig.js";
import ParentWiseDashboard from "./parentWise/ParentWiseDashboard.jsx";
import { isDataDateBehind } from "./dataFreshness.js";

const METALS = ["Gold","Silver","Platinum","Other"];
// Literal hex (not CSS-var strings) — these feed both plain style backgrounds and
// hex+alpha-suffix tints (e.g. `${METALC[x]}1f`), which only work with real hex values.
const METALC = { Gold:"#B45309", Silver:"#000000", Platinum:"#6B21A8", Other:"#64748B" };
const fmt = (n) => Math.round(n).toLocaleString("en-IN");
const fmt2 = (n) => n.toLocaleString("en-IN", { minimumFractionDigits:2, maximumFractionDigits:2 });

// Calendar days as YYYY-MM-DD on the viewer's clock — same shape as each row's Order Dt (r.od).
const pad2 = (n) => String(n).padStart(2, "0");
const localYmd = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const ymdToDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const shiftYmd = (s, n) => { const d = ymdToDate(s); d.setDate(d.getDate() + n); return localYmd(d); };
const fmtDay = (s) => ymdToDate(s).toLocaleDateString("en-IN", { day:"2-digit", month:"short", year:"numeric" });


const CATC = [CH.primary, CH.gold, CH.steel, CH.emerald, CH.plat, CH.violet];

// Permanent data label for the "Balance by party" bars — inside the bar (right-aligned,
// white) when the bar is wide enough for the text, otherwise just past the bar's end
// (left-aligned, dark) so the value is always visible without hovering.
const PartyBarLabel = (props) => {
  const { x, y, width, height, value } = props;
  const text = `${fmt(value)} pcs`;
  const estTextWidth = text.length * 6.3 + 10;
  const inside = width >= estTextWidth + 10;
  return (
    <text
      x={inside ? x + width - 6 : x + width + 6}
      y={y + height / 2}
      dy={4}
      fontSize={11}
      fontWeight={700}
      style={{ fontVariantNumeric: "tabular-nums" }}
      textAnchor={inside ? "end" : "start"}
      fill={inside ? "#fff" : CH.mut}
    >
      {text}
    </text>
  );
};

function MetalCard({ name, grams, accent, tint, grad, sparkline, delay = 0 }) {
  const animated = useCountUp(grams);
  return (
    <div className="card card-hover animate-in" style={{ flex:1, minWidth:210, maxWidth:"100%", padding:"clamp(14px,4vw,18px) clamp(16px,4vw,20px)", animationDelay:`${delay}ms`, "--grad": grad }}>
      <div className="grad-top" />
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:14 }}>
        <div style={{ display:"flex", alignItems:"center", gap:11 }}>
          <div className="icon-badge round" style={{ "--tint": tint, "--accent": accent }}><IconGem width={19} height={19} /></div>
          <div style={{ fontSize:11.5, letterSpacing:".05em", textTransform:"uppercase", fontWeight:800, color:"var(--mut)" }}>{name}</div>
        </div>
        {sparkline && sparkline.length > 1 && <MiniBars data={sparkline} color={accent} />}
      </div>
      <div style={{ display:"flex", alignItems:"baseline", gap:5 }}>
        <span style={{ fontFamily:"'Fraunces',serif", fontSize:29, fontWeight:700, lineHeight:1, color:"var(--text)", fontVariantNumeric:"tabular-nums" }}>{fmt2(animated)}</span>
        <span style={{ fontSize:12.5, fontWeight:700, color:"var(--mut)" }}>g</span>
      </div>
      <div style={{ fontSize:12, marginTop:8, fontWeight:600, color:"var(--mut)" }}>{(grams/1000).toFixed(2)} kg to cast</div>
    </div>
  );
}

// Label · value · share bar, one row per group (same look as the Delivery Balance panel).
function BreakdownList({ title, items }) {
  const denom = items.reduce((s, x) => s + x.value, 0) || 1;
  return (
    <div className="card" style={{ padding:16 }}>
      <div style={{ fontSize:11, color:C.mut, textTransform:"uppercase", letterSpacing:".05em", marginBottom:11, fontWeight:800 }}>{title}</div>
      {/* Long lists (a customer with many parties) scroll inside the card instead of stretching it. */}
      <div className="table-scroll" style={{ maxHeight:176, paddingRight:items.length > 5 ? 8 : 0 }}>
        {items.map((m) => (
          <div key={m.name} style={{ marginBottom:10 }}>
            <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:4, alignItems:"center", gap:8 }}>
              <span style={{ fontWeight:600, display:"flex", alignItems:"center", gap:6 }}>{m.color && <span className="dot" style={{ background:m.color }} />}{m.name}</span>
              <span style={{ color:C.text, fontVariantNumeric:"tabular-nums", fontWeight:800 }}>{fmt(m.value)}</span>
            </div>
            <div style={{ height:6, background:C.panel2, borderRadius:5, overflow:"hidden" }}>
              <div style={{ width:`${100 * m.value / denom}%`, height:"100%", background:"var(--grad-primary)", borderRadius:5 }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Order lines listed per "Show more" step in the customer popup — the biggest customers have 1,500+.
const CUSTOMER_PAGE = 100;

// Overdue = BalDelvDays below -6 (i.e. -7, -8, -9 …). Lines 1–6 days late are not counted,
// and neither are lines with an Amend Qty — the order was amended, so it isn't treated as late.
const OVERDUE_BELOW = -6;
const isOverdue = (r) => r.d != null && r.d < OVERDUE_BELOW && !r.am;

// Popup opened from the "Customer wise balance" chart: everything the loaded Excel holds for
// one customer — totals, splits by metal / category / delivery month, and every order line.
function CustomerDetails({ name, lines, filterNote, onClose }) {
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(CUSTOMER_PAGE);
  const closeRef = useRef(null);

  // Esc closes; the page behind stops scrolling while the popup is open.
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); root.style.overflow = prevOverflow; };
  }, [onClose]);

  const t = useMemo(() => {
    const sum = (key) => lines.reduce((s, r) => s + r[key], 0);
    const balBy = (keyOf) => { const m = {}; lines.forEach((r) => { const g = keyOf(r); m[g] = (m[g] || 0) + r.bq; }); return m; };
    const desc = (m) => Object.entries(m).map(([n, value]) => ({ name:n, value })).sort((a, b) => b.value - a.value);
    const late = lines.filter(isOverdue);
    const byMetal = balBy((r) => (METALS.includes(r.mt) ? r.mt : "Other"));
    const byMonth = balBy((r) => r.mb);
    const monthOrder = {}; lines.forEach((r) => { monthOrder[r.mb] = r.ms; });
    return {
      bq:sum("bq"), eq:sum("eq"), oq:sum("oq"), cp:sum("cp"), cw:sum("cw"), fq:sum("fq"),
      latePcs:late.reduce((s, r) => s + r.bq, 0), lateLines:late.length,
      // "SO/26/LGP/784/9" is line 9 of order SO/26/LGP/784
      orders:new Set(lines.map((r) => r.sr.replace(/\/[^/]*$/, ""))).size,
      byMetal:METALS.filter((me) => byMetal[me]).map((me) => ({ name:me, value:byMetal[me], color:METALC[me] })),
      byCat:desc(balBy((r) => r.cat)),
      byParty:desc(balBy((r) => r.p)),
      byMonth:Object.keys(byMonth).sort((a, b) => monthOrder[a] - monthOrder[b]).map((n) => ({ name:n, value:byMonth[n] })),
    };
  }, [lines]);

  // Earliest delivery date first, so the most overdue lines lead.
  const matching = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? lines.filter((r) => r.sr.toLowerCase().includes(q) || r.st.toLowerCase().includes(q)) : lines;
    return [...list].sort((a, b) => a.due.localeCompare(b.due));
  }, [lines, query]);

  const multiParty = t.byParty.length > 1;
  const num = { textAlign:"right", fontVariantNumeric:"tabular-nums" };
  const th = { padding:"11px 10px", fontWeight:700, color:"#fff", whiteSpace:"nowrap" };
  const td = { padding:"8px 10px", borderBottom:`1px solid ${C.line}`, whiteSpace:"nowrap" };
  const tiles = [
    ["Order qty", fmt(t.oq), "pcs"], ["Export balance", fmt(t.eq), "pcs"],
    ["Casting pcs", fmt(t.cp), "pcs"], ["Casting wt", fmt2(t.cw), "g"], ["On floor", fmt(t.fq), "pcs"],
    ["Overdue", fmt(t.latePcs), "pcs", `${fmt(t.lateLines)} lines late`],
  ];

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={`${name} details`}>
        <div className="modal-head">
          <div style={{ minWidth:0 }}>
            <div style={{ fontFamily:"'Fraunces',serif", fontWeight:700, fontSize:"clamp(17px,4.5vw,22px)", color:C.text, wordBreak:"break-word" }}>{name}</div>
            <div style={{ fontSize:12, color:C.mut, marginTop:3, fontWeight:600 }}>
              {fmt(lines.length)} order {lines.length === 1 ? "line" : "lines"} · {fmt(t.orders)} {t.orders === 1 ? "order" : "orders"}{filterNote && <span style={{ color:"var(--primary-dk)" }}> · filtered: {filterNote}</span>}
            </div>
          </div>
          <button ref={closeRef} type="button" className="btn btn-icon" onClick={onClose} aria-label="Close" title="Close" style={{ flex:"none" }}>
            <IconX width={16} height={16} />
          </button>
        </div>

        <div className="modal-body">
          {lines.length === 0 ? (
            <div className="empty-state">
              <IconInbox width={30} height={30} />
              <div style={{ fontSize:13 }}>No order lines for this customer in the current selection.</div>
            </div>
          ) : (<>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(138px,1fr))", gap:12, marginBottom:16 }}>
              {tiles.map(([label, value, unit, sub]) => (
                <div key={label} className="card" style={{ padding:"13px 15px" }}>
                  <div style={{ fontSize:10.5, letterSpacing:".06em", textTransform:"uppercase", fontWeight:800, color:"var(--mut)", marginBottom:8 }}>{label}</div>
                  <div style={{ display:"flex", alignItems:"baseline", gap:5 }}>
                    <span style={{ fontFamily:"'Fraunces',serif", fontSize:21, fontWeight:700, lineHeight:1, color:label === "Overdue" && t.latePcs ? "var(--danger-dk)" : "var(--text)", fontVariantNumeric:"tabular-nums" }}>{value}</span>
                    <span style={{ fontSize:11.5, fontWeight:700, color:"var(--mut)" }}>{unit}</span>
                  </div>
                  {sub && <div style={{ fontSize:11, marginTop:7, fontWeight:600, color:"var(--mut)" }}>{sub}</div>}
                </div>
              ))}
            </div>

            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))", gap:12, marginBottom:16, alignItems:"start" }}>
              <BreakdownList title="Balance by metal" items={t.byMetal} />
              <BreakdownList title="Balance by category" items={t.byCat} />
              <BreakdownList title="Balance by delivery month" items={t.byMonth} />
              {multiParty && <BreakdownList title="Balance by party" items={t.byParty} />}
            </div>

            <div className="card" style={{ padding:16 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginBottom:12 }}>
                <div>
                  <h3 style={{ margin:0, fontSize:13, fontWeight:800, letterSpacing:".04em", color:"var(--primary-dk)", textTransform:"uppercase" }}>Order lines</h3>
                  <div style={{ fontSize:11, color:C.faint, marginTop:3 }}>earliest delivery date first</div>
                </div>
                <div className="input-wrap" style={{ width:"min(280px,100%)" }}>
                  <IconSearch width={15} height={15} className="input-icon" />
                  <input className="input" type="search" placeholder="Search order no. or style" value={query}
                    onChange={(e) => { setQuery(e.target.value); setShown(CUSTOMER_PAGE); }} />
                </div>
              </div>
              <div className="table-wrap">
                <div className="table-scroll" style={{ maxHeight:"min(52vh,480px)" }}>
                  <table style={{ fontSize:12.5 }}>
                    <thead><tr style={{ fontSize:10.5, textTransform:"uppercase", letterSpacing:".05em" }}>
                      <th style={{ ...th, textAlign:"left" }}>Order no.</th>
                      {multiParty && <th style={{ ...th, textAlign:"left" }}>Party</th>}
                      <th style={{ ...th, textAlign:"left" }}>Style</th>
                      <th style={{ ...th, textAlign:"left" }}>Category</th>
                      <th style={{ ...th, textAlign:"left" }}>Metal</th>
                      <th style={{ ...th, textAlign:"left" }}>Ordered</th>
                      <th style={{ ...th, textAlign:"left" }}>Delivery</th>
                      <th style={{ ...th, ...num }}>Days</th>
                      <th style={{ ...th, ...num }}>Order qty</th>
                      <th style={{ ...th, ...num }}>Balance</th>
                      <th style={{ ...th, ...num }}>Export bal</th>
                      <th style={{ ...th, ...num }}>Casting pcs</th>
                    </tr></thead>
                    <tbody>
                      {matching.slice(0, shown).map((r) => (
                        <tr key={r.sr} className="hoverable">
                          <td style={{ ...td, fontWeight:700, color:"var(--primary-dk)" }}>{r.sr}</td>
                          {multiParty && <td style={td}>{r.p}</td>}
                          <td style={td}>{r.st || "—"}</td>
                          <td style={td}>{r.cat}</td>
                          <td style={td}>
                            <span className="pill-soft" style={{ background:`${METALC[r.mt] || METALC.Other}1f`, color:METALC[r.mt] || METALC.Other }}>
                              <span className="dot" style={{ background:METALC[r.mt] || METALC.Other }} />{r.mt}{r.k && ` · ${r.k}`}
                            </span>
                          </td>
                          <td style={td}>{r.od ? fmtDay(r.od) : "—"}</td>
                          <td style={td}>{r.due ? fmtDay(r.due) : "—"}</td>
                          <td style={{ ...td, ...num, fontWeight:700, color:isOverdue(r) ? "var(--danger-dk)" : C.text }}>
                            {r.d == null ? "—" : r.d < 0 ? `${fmt(-r.d)} late` : r.d === 0 ? "today" : `${fmt(r.d)} left`}
                          </td>
                          <td style={{ ...td, ...num }}>{fmt(r.oq)}</td>
                          <td style={{ ...td, ...num, fontWeight:700 }}>{fmt(r.bq)}</td>
                          <td style={{ ...td, ...num, color:C.primaryDk, fontWeight:700 }}>{fmt(r.eq)}</td>
                          <td style={{ ...td, ...num, color:C.castBlue, fontWeight:700 }}>{fmt(r.cp)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {matching.length === 0 && <div className="empty-state" style={{ fontSize:13 }}>No order line matches “{query}”.</div>}
                </div>
              </div>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:12, flexWrap:"wrap", marginTop:12 }}>
                <span style={{ fontSize:11.5, color:C.mut, fontVariantNumeric:"tabular-nums" }}>
                  Showing {fmt(Math.min(shown, matching.length))} of {fmt(matching.length)} lines
                </span>
                {matching.length > shown && (
                  <button type="button" className="btn btn-ghost" onClick={() => setShown((n) => n + CUSTOMER_PAGE)}>
                    Show {fmt(Math.min(CUSTOMER_PAGE, matching.length - shown))} more
                  </button>
                )}
              </div>
            </div>
          </>)}
        </div>
      </div>
    </div>
  );
}

// The first four scroll to a section of the production page. The inventory item is a
// separate page: selecting it swaps the main content area (see `onInventory` below).
const INVENTORY_KEY = "inventory";
const NAV_SECTIONS = [
  { key: "overview", label: "Overview" },
  { key: "casting", label: "Casting Plan" },
  { key: "funnel", label: "Production Funnel" },
  { key: "partymix", label: "Party & Mix" },
  { key: INVENTORY_KEY, label: "Diamond & LGD Inventory", icon: IconGem },
];
// Parent Wise (daily Parent Wise Inventory report, Summary sheet): its own page, below Store
// Operation in the menu — only for the admin and users the admin gave access to.
const PARENT_WISE_KEY = "parent-wise";

// App.jsx also passes fileName and onRefresh; the sidebar that used them was removed.
export default function Dashboard({ rows: ROWS, meta, funnel, fileTime }) {
  const { session, logout } = useSession();

  // Restored once per mount (e.g. after a page refresh); filters/sidebar state persists
  // independently of which Excel file is currently loaded.
  const [savedUi] = useState(() => loadUiSession() || {});

  // Inventory page: the loaded report's date feeds the header. There is no manual refresh any
  // more — App.jsx re-checks the Excel every few seconds and the inventory page every minute.
  const [invReport, setInvReport] = useState(null);

  // Top filter: by Customer (column "Customer", r.c) — the same grouping as the "Customer wise
  // balance" chart. (It used to filter by Party; an old saved Party choice is ignored.)
  const [customer, setCustomer] = useState(savedUi.customer ?? "All");
  const [cat, setCat] = useState(savedUi.cat ?? "All");
  const [metal, setMetal] = useState(savedUi.metal ?? "All");

  const metalOf = (r) => (METALS.includes(r.mt) ? r.mt : "Other");

  const monthsOrder = useMemo(() => {
    const seen = {}; ROWS.forEach((r) => { seen[r.mb] = r.ms; });
    return Object.keys(seen).sort((a, b) => seen[a] - seen[b]);
  }, [ROWS]);

  // Customers, biggest balance first.
  const customerList = useMemo(() => {
    const m = {}; ROWS.forEach((r) => (m[r.c] = (m[r.c] || 0) + r.bq));
    return ["All", ...Object.entries(m).sort((a, b) => b[1] - a[1]).map((e) => e[0])];
  }, [ROWS]);
  // A saved customer missing from a newer Excel file falls back to "All" instead of showing nothing.
  const activeCustomer = customerList.includes(customer) ? customer : "All";
  const catList = useMemo(() => ["All", ...Array.from(new Set(ROWS.map((r) => r.cat)))], [ROWS]);
  const metalChips = useMemo(() => ["All", ...METALS.filter((me) => ROWS.some((r) => metalOf(r) === me))], [ROWS]);

  const rows = useMemo(() => ROWS.filter((r) =>
    (activeCustomer === "All" || r.c === activeCustomer) && (cat === "All" || r.cat === cat) && (metal === "All" || metalOf(r) === metal)
  ), [ROWS, activeCustomer, cat, metal]);

  const k = useMemo(() => {
    const oq = rows.reduce((s, r) => s + r.oq, 0), bq = rows.reduce((s, r) => s + r.bq, 0);
    const eq = rows.reduce((s, r) => s + r.eq, 0);
    const fq = rows.reduce((s, r) => s + r.fq, 0);
    const cp = rows.reduce((s, r) => s + r.cp, 0), cw = rows.reduce((s, r) => s + r.cw, 0);
    return { oq, eq, bq, fq, cp, cw, lines: rows.length };
  }, [rows]);

  // "Today" on the viewer's clock, re-checked each minute so the order cards roll over at midnight.
  const [today, setToday] = useState(() => localYmd());
  useEffect(() => {
    const id = setInterval(() => setToday(localYmd()), 60000);
    return () => clearInterval(id);
  }, []);
  const yesterday = shiftYmd(today, -1);
  // "Data as of" an earlier day than today -> red "not updated" note in the header. Re-evaluated
  // whenever a new file loads (meta.asOf) or the day rolls over (today, checked each minute).
  const dataOutdated = isDataDateBehind(meta.asOf, today);

  // Orders raised on a day = lines whose Order Dt is that day — respects current filters
  const ordersIn = useMemo(() => {
    const on = (day) => rows.reduce((a, r) => (r.od === day ? { pcs:a.pcs + r.oq, lines:a.lines + 1 } : a), { pcs:0, lines:0 });
    return { today:on(today), yesterday:on(yesterday) };
  }, [rows, today, yesterday]);

  // Casting weight split by metal (grams) — respects current filters
  const castWtByMetal = useMemo(() => {
    const m = { Gold:0, Silver:0, Platinum:0, Other:0 };
    rows.forEach((r) => { m[metalOf(r)] += r.cw; });
    return m;
  }, [rows]);

  const casting = useMemo(() => {
    const map = {};
    rows.forEach((r) => { const mk = r.mb, me = metalOf(r);
      map[mk] = map[mk] || {}; map[mk][me] = map[mk][me] || { bal:0, cp:0, cw:0 };
      map[mk][me].bal += r.bq; map[mk][me].cp += r.cp; map[mk][me].cw += r.cw; });
    return monthsOrder.filter((m) => map[m]).map((m) => {
      const mets = METALS.filter((me) => map[m][me] && (map[m][me].bal || map[m][me].cp));
      const tot = mets.reduce((a, me) => ({ bal:a.bal+map[m][me].bal, cp:a.cp+map[m][me].cp, cw:a.cw+map[m][me].cw }), { bal:0, cp:0, cw:0 });
      return { month:m, rows:mets.map((me) => ({ metal:me, ...map[m][me] })), total:tot };
    });
  }, [rows, monthsOrder]);
  const castGrand = useMemo(() => casting.reduce((a, m) => ({ bal:a.bal+m.total.bal, cp:a.cp+m.total.cp, cw:a.cw+m.total.cw }), { bal:0, cp:0, cw:0 }), [casting]);

  const byMetal = useMemo(() => { const m = {};
    rows.forEach((r) => { const me = metalOf(r); m[me] = m[me] || { bal:0, cp:0, cw:0 }; m[me].bal += r.bq; m[me].cp += r.cp; m[me].cw += r.cw; });
    return METALS.filter((me) => m[me]).map((me) => ({ name:me, ...m[me], fill:METALC[me] })); }, [rows]);

  // Sourced from the workbook's own totals row (see parseWorkbook.js's buildFunnel) —
  // a single pre-computed figure per stage, not summed from the currently filtered rows.
  const phase = useMemo(() => (funnel || []).filter((p) => p.qty > 0), [funnel]);
  const maxPhase = Math.max(...phase.map((p) => p.qty), 1);
  const phaseTotal = useMemo(() => phase.reduce((s, p) => s + p.qty, 0), [phase]);

  // "Balance by party" panel groups by the Customer column (r.c), not Party (r.p).
  const byParty = useMemo(() => { const base = ROWS.filter((r) => (cat === "All" || r.cat === cat) && (metal === "All" || metalOf(r) === metal));
    const m = {}; base.forEach((r) => { m[r.c] = (m[r.c] || 0) + r.bq; });
    return Object.entries(m).map(([name, bq]) => ({ name, bq })).sort((a, b) => b.bq - a.bq); }, [ROWS, cat, metal]);
  const byPartyTotal = useMemo(() => byParty.reduce((s, c) => s + c.bq, 0), [byParty]);

  // Customer picked in that chart -> details popup. Same rows the customer's bar is built
  // from (category + metal filters, not the Customer filter), so the popup total matches the bar.
  const [selCustomer, setSelCustomer] = useState(null);
  const closeCustomer = useCallback(() => setSelCustomer(null), []);
  const customerLines = useMemo(() => (selCustomer == null ? [] : ROWS.filter((r) =>
    r.c === selCustomer && (cat === "All" || r.cat === cat) && (metal === "All" || metalOf(r) === metal))), [ROWS, selCustomer, cat, metal]);

  const byCat = useMemo(() => { const m = {}; rows.forEach((r) => (m[r.cat] = (m[r.cat] || 0) + r.bq));
    return Object.entries(m).map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty); }, [rows]);
  const byCatTotal = useMemo(() => byCat.reduce((s, c) => s + c.qty, 0), [byCat]);

  // Real per-month distribution, used only for the KPI-card sparklines below — every value
  // here is a plain re-aggregation of `rows`, not a projection or fabricated trend.
  const monthlyTotals = useMemo(() => {
    const m = {};
    rows.forEach((r) => {
      m[r.mb] = m[r.mb] || { bq:0, cp:0 };
      m[r.mb].bq += r.bq; m[r.mb].cp += r.cp;
    });
    return monthsOrder.filter((mo) => m[mo]).map((mo) => m[mo]);
  }, [rows, monthsOrder]);
  const metalMonthly = (metalName) => casting.map((m) => (m.rows.find((x) => x.metal === metalName) || { cw: 0 }).cw);

  // ---- UI-only state below: sidebar, in-page search/export. No business data is altered. ----
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() =>
    typeof savedUi.sidebarCollapsed === "boolean" ? savedUi.sidebarCollapsed : (typeof window !== "undefined" && window.innerWidth < 768)
  );
  // Diamond & LGD Inventory is shown only to the admin and users the admin gave access to
  // (/admin). The server enforces this too; here it just hides the menu item.
  const canInventory = Boolean(session?.inventoryAccess);
  const navSections = NAV_SECTIONS.filter((s) => s.key !== INVENTORY_KEY || canInventory);
  // ACC STORE REPORT: likewise only for the admin and users the admin gave access to.
  const canAcc = Boolean(session?.accStoreAccess);
  // Parent Wise: likewise only for the admin and users the admin gave access to.
  const canParentWise = Boolean(session?.parentWiseAccess);
  const [activeSection, setActiveSection] = useState(() => {
    const saved = savedUi.activeSection ?? "overview";
    if (saved === INVENTORY_KEY && !canInventory) return "overview";
    if (ACC_NAV_KEYS.includes(saved) && !canAcc) return "overview";
    if (saved === PARENT_WISE_KEY && !canParentWise) return "overview";
    return saved;
  });
  const sectionRefs = { overview: useRef(null), casting: useRef(null), funnel: useRef(null), partymix: useRef(null) };

  // ACC STORE REPORT: its own pages (one per report), a picked report date (null = newest) that
  // survives a page refresh, the shown date for the header, and whether its submenu is open.
  const [accDate, setAccDate] = useState(savedUi.accDate ?? null);
  const [accInfo, setAccInfo] = useState(null);
  const [accOpen, setAccOpen] = useState(() => ACC_NAV_KEYS.includes(savedUi.activeSection));
  // Parent Wise: the picked report date (null = newest) and the shown one, for the header.
  const [pwDate, setPwDate] = useState(savedUi.pwDate ?? null);
  const [pwInfo, setPwInfo] = useState(null);

  // Persist filter/UI state on every change so a refresh restores it exactly.
  useEffect(() => {
    saveUiSession({ customer, cat, metal, sidebarCollapsed, activeSection, accDate, pwDate });
  }, [customer, cat, metal, sidebarCollapsed, activeSection, accDate, pwDate]);

  const onInventory = canInventory && activeSection === INVENTORY_KEY;
  const onAcc = canAcc && ACC_NAV_KEYS.includes(activeSection);
  const onParentWise = canParentWise && activeSection === PARENT_WISE_KEY;
  const onOwnPage = onInventory || onAcc || onParentWise; // the production sections aren't mounted on these pages
  // Section to scroll to once the production page has re-rendered (when coming back from another page).
  const pendingScrollRef = useRef(null);

  const goToSection = (key) => {
    setActiveSection(key);
    if (key === INVENTORY_KEY || key === PARENT_WISE_KEY || ACC_NAV_KEYS.includes(key)) {
      window.scrollTo({ top: 0, behavior: "auto" });
      if (ACC_NAV_KEYS.includes(key)) setAccOpen(true);
    } else if (onOwnPage) {
      // The production sections aren't mounted yet — scroll after they render.
      pendingScrollRef.current = key;
    } else {
      sectionRefs[key]?.current?.scrollIntoView({ behavior: REDUCED_MOTION ? "auto" : "smooth", block: "start" });
    }
    if (window.innerWidth < 768) setSidebarCollapsed(true);
  };

  // ACC STORE REPORT menu item: opens/closes its submenu (a collapsed sidebar opens up first).
  const toggleAccMenu = () => {
    if (sidebarCollapsed) { setSidebarCollapsed(false); setAccOpen(true); return; }
    setAccOpen((v) => !v);
  };

  useLayoutEffect(() => {
    const key = pendingScrollRef.current;
    if (!key || onOwnPage) return;
    pendingScrollRef.current = null;
    sectionRefs[key]?.current?.scrollIntoView({ behavior: "auto", block: "start" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onOwnPage]);

  // On restore after a refresh, jump straight to whichever section was active before —
  // keeps the sidebar highlight and the visible content in sync. Runs once on mount only.
  useEffect(() => {
    if (savedUi.activeSection && savedUi.activeSection !== "overview") {
      sectionRefs[savedUi.activeSection]?.current?.scrollIntoView({ behavior: "auto", block: "start" });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const num = { textAlign:"right", fontVariantNumeric:"tabular-nums" };

  return (
    <div style={{ background:C.bg, minHeight:"100vh", display:"flex", fontFamily:"'Inter',system-ui,sans-serif", color:C.text }}>
      <style>{GLOBAL_CSS}</style>

      {!sidebarCollapsed && <div className="sidebar-backdrop" onClick={() => setSidebarCollapsed(true)} />}

      {/* ---------- Sidebar: real in-page navigation + data actions, not fabricated links ---------- */}
      <aside className={`sidebar${sidebarCollapsed ? " collapsed" : ""}`} style={{ width: sidebarCollapsed ? 78 : 246 }}>
        {/* Collapsed, the logo doesn't fit the narrow bar, so only the expand (→) button shows,
            centred; the row keeps the same height either way so the menu below doesn't jump. */}
        <div style={{ display:"flex", alignItems:"center", justifyContent: sidebarCollapsed ? "center" : "flex-start", gap:10,
          padding: sidebarCollapsed ? "18px 0" : "18px 16px", borderBottom:"1px solid var(--sidebar-line)" }}>
          {!sidebarCollapsed && <img src={logoSmall} alt="m.suresh" style={{ height:30, width:"auto", flex:"none" }} />}
          <button type="button" className="sidebar-collapse-btn" style={{ marginLeft: sidebarCollapsed ? 0 : "auto" }}
            onClick={() => setSidebarCollapsed((v) => !v)} aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expand menu" : "Collapse menu"} title={sidebarCollapsed ? "Expand menu" : "Collapse menu"}>
            <IconChevronLeft width={15} height={15} style={{ transform: sidebarCollapsed ? "rotate(180deg)" : "none", transition:"transform .25s ease" }} />
          </button>
        </div>

        <div style={{ flex:1, overflowY:"auto", overflowX:"hidden", padding:"0 10px" }}>
          {!sidebarCollapsed && <div className="sidebar-section-title">Navigate</div>}
          {navSections.map((s) => {
            const NavIcon = s.icon || IconGrid;
            return (
              <div key={s.key} className={`sidebar-navitem${activeSection === s.key ? " active" : ""}`}
                onClick={() => goToSection(s.key)} title={sidebarCollapsed ? s.label : undefined}>
                <NavIcon width={16} height={16} style={{ flex:"none" }} />
                {!sidebarCollapsed && <span>{s.label}</span>}
              </div>
            );
          })}

          {/* Store Operation (reads the ACC STORE REPORT folder): a group with three report pages (submenu) — only with access */}
          {canAcc && (<>
          <div className={`sidebar-navitem${onAcc && (sidebarCollapsed || !accOpen) ? " active" : ""}`} onClick={toggleAccMenu}
            role="button" aria-expanded={accOpen && !sidebarCollapsed} title={sidebarCollapsed ? "Store Operation" : undefined}
            style={onAcc && accOpen && !sidebarCollapsed ? { color:"var(--primary-dk)" } : undefined}>
            <IconPackage width={16} height={16} style={{ flex:"none" }} />
            {!sidebarCollapsed && (<>
              <span style={{ flex:1, minWidth:0, overflow:"hidden", textOverflow:"ellipsis" }}>Store Operation</span>
              <IconChevronDown width={13} height={13} style={{ flex:"none", transform: accOpen ? "rotate(180deg)" : "none", transition:"transform .2s ease" }} />
            </>)}
          </div>
          {accOpen && !sidebarCollapsed && ACC_REPORTS.map((r) => {
            const SubIcon = r.icon;
            return (
              <div key={r.nav} className={`sidebar-navitem${activeSection === r.nav ? " active" : ""}`}
                onClick={() => goToSection(r.nav)} style={{ paddingLeft:34, fontSize:12.5, fontWeight:700 }}>
                <SubIcon width={15} height={15} style={{ flex:"none" }} />
                <span>{r.label}</span>
              </div>
            );
          })}
          </>)}

          {/* Parent Wise (reads the daily Parent Wise Inventory report) — only with access */}
          {canParentWise && (
            <div className={`sidebar-navitem${activeSection === PARENT_WISE_KEY ? " active" : ""}`}
              onClick={() => goToSection(PARENT_WISE_KEY)} title={sidebarCollapsed ? "Parent Wise" : undefined}>
              <IconSitemap width={16} height={16} style={{ flex:"none" }} />
              {!sidebarCollapsed && <span>Parent Wise</span>}
            </div>
          )}

          {/* Admin only: who can sign in, and who may open Diamond & LGD Inventory */}
          {session?.isAdmin && (<>
            {!sidebarCollapsed && <div className="sidebar-section-title">Admin</div>}
            <a href="/admin" className="sidebar-navitem" style={{ textDecoration:"none" }} title={sidebarCollapsed ? "Users & access" : undefined}>
              <IconUsers width={16} height={16} style={{ flex:"none" }} />
              {!sidebarCollapsed && <span>Users &amp; access</span>}
            </a>
          </>)}
        </div>

        <div style={{ padding:14, borderTop:"1px solid var(--sidebar-line)", display:"flex", alignItems:"center", gap:9 }}>
          <IconShieldCheck width={16} height={16} style={{ color:"var(--sidebar-text-dim)", flex:"none" }} />
          {!sidebarCollapsed && <span style={{ fontSize:10.5, color:"var(--sidebar-text-dim)", fontWeight:700, lineHeight:1.4 }}>Auto-loaded from the project's excel folder.</span>}
        </div>
      </aside>

      {/* ---------- Main column ---------- */}
      <div style={{ flex:1, minWidth:0, display:"flex", flexDirection:"column" }}>
        <header className="dash-header" style={{ padding:"14px clamp(14px,4vw,26px)" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", flexWrap:"wrap", gap:14 }}>
            <div style={{ display:"flex", alignItems:"center", gap:12, minWidth:0, maxWidth:"100%" }}>
              <button type="button" className="btn btn-icon mobile-menu-btn" onClick={() => setSidebarCollapsed((v) => !v)} aria-label="Menu">
                <IconMenu width={16} height={16} />
              </button>
              <div style={{ minWidth:0, maxWidth:"100%" }}>
                <h1 style={{ margin:0, fontFamily:"'Fraunces',serif", fontWeight:700, fontSize:"clamp(16px,4.5vw,21px)", color:C.text, letterSpacing:"-.01em", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>
                  {onInventory ? <>Diamond &amp; LGD Inventory WIP 1</> : onAcc ? <>Store Operation</> : onParentWise ? <>Parent Wise Inventory</> : <>Production &amp; Casting Dashboard</>}
                </h1>
                {onParentWise ? (
                  <div style={{ fontSize:12, color:"var(--primary-dk)", fontWeight:700, marginTop:2, wordBreak:"break-word" }}>
                    Parent Dept summary{pwInfo && <span style={{ fontWeight:600 }}> · Report date {pwInfo.long}</span>}
                  </div>
                ) : onAcc ? (
                  <div style={{ fontSize:12, color:"var(--primary-dk)", fontWeight:700, marginTop:2, wordBreak:"break-word" }}>
                    {(accReportByNav(activeSection) || ACC_REPORTS[0]).title}
                    {accInfo && <span style={{ fontWeight:600 }}> · Report date {accInfo.long}</span>}
                  </div>
                ) : onInventory ? (
                  <div style={{ fontSize:12, color:"var(--primary-dk)", fontWeight:700, marginTop:2, wordBreak:"break-word" }}>
                    {invReport ? (<>
                      Report as on {invReport.reportDate}
                      {/* The save time is shown on the report card below ("Report as of …"). */}
                    </>) : <>WIP &amp; advance export stone stock · weight (cts) · value ($)</>}
                  </div>
                ) : meta.asOf && (
                  <div style={{ fontSize:12, color:C.mut, marginTop:2, wordBreak:"break-word" }}>
                    <span style={{ color:"var(--primary-dk)", fontWeight:700 }}>Data as of {meta.asOf}</span>
                    {fileTime != null && (
                      <span style={{ color:"var(--primary-dk)", fontWeight:600 }}> · {new Date(fileTime).toLocaleTimeString("en-IN", { hour:"numeric", minute:"2-digit" })}</span>
                    )}
                    {dataOutdated && (
                      <span role="status" style={{ color:"var(--danger-dk)", fontWeight:800 }}> (Dashboard Not Updated – PC Is Locked)</span>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div style={{ display:"flex", alignItems:"center", gap:9, flexWrap:"wrap" }}>
              <PopoverButton icon={<IconUser width={16} height={16} />} label="Account" panelTitle="Account">
                <div style={{ fontSize:12.5, color:"var(--mut)", lineHeight:1.6, marginBottom:12, wordBreak:"break-word" }}>
                  Signed in as <b style={{ color:"var(--text)" }}>{session?.username}</b>{session?.isAdmin && " (admin)"}
                </div>
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {session?.isAdmin && (
                    <a href="/admin" className="btn btn-ghost" style={{ justifyContent:"center", textDecoration:"none" }}>
                      <IconUsers width={15} height={15} /> Manage users
                    </a>
                  )}
                  <button type="button" className="btn btn-ghost" onClick={logout} style={{ justifyContent:"center" }}>
                    <IconLogOut width={15} height={15} /> Log out
                  </button>
                </div>
              </PopoverButton>
            </div>
          </div>
        </header>

        <div style={{ padding:"22px clamp(14px,4vw,26px) 44px", maxWidth:"100%" }}>
          {/* ---------- Diamond & LGD Inventory: its own page, independent of the production data ---------- */}
          {onInventory ? <InventoryDashboard onReport={setInvReport} />
            : onAcc ? <AccStoreDashboard nav={activeSection} onNav={goToSection} date={accDate} onDateChange={setAccDate} onInfo={setAccInfo} />
            : onParentWise ? <ParentWiseDashboard date={pwDate} onDateChange={setPwDate} onInfo={setPwInfo} />
            : (<>
          {/* ---------- Filters ---------- */}
          <div className="card animate-in" style={{ padding:"14px clamp(12px,4vw,18px)", marginBottom:20, borderRadius:18, display:"flex", flexWrap:"wrap", alignItems:"center", gap:16 }}>
            <div style={{ display:"flex", alignItems:"center", gap:9, minWidth:0, maxWidth:"100%" }}>
              <span style={{ fontSize:11, color:C.mut, fontWeight:800, textTransform:"uppercase", letterSpacing:".05em", flex:"none" }}>Customer</span>
              <div className="select-wrap" style={{ minWidth:0, maxWidth:"100%" }}>
                <select value={activeCustomer} onChange={(e) => setCustomer(e.target.value)} aria-label="Customer">
                  {customerList.map((c) => (<option key={c} value={c}>{c === "All" ? "All customers" : c}</option>))}
                </select>
                <IconChevronDown className="chev" />
              </div>
            </div>
            <div className="filter-divider" style={{ width:1, alignSelf:"stretch", background:C.lineSoft }} />
            <Segmented options={metalChips} value={metal} onChange={setMetal} getLabel={(m) => (m === "All" ? "All metals" : m)} />
            <div className="filter-divider" style={{ width:1, alignSelf:"stretch", background:C.lineSoft }} />
            <Segmented options={catList} value={cat} onChange={setCat} />
            <span style={{ marginLeft:"auto", fontSize:11.5, color:C.mut, background:"var(--panel-2)", border:`1px solid ${C.line}`, borderRadius:999, padding:"5px 12px", fontVariantNumeric:"tabular-nums" }}>
              Showing {fmt(k.lines)} of {fmt(ROWS.length)} lines
            </span>
          </div>

          {/* ---------- Overview ---------- */}
          <div ref={sectionRefs.overview}>
            <div className="grid-stats" style={{ marginBottom:20 }}>
              <StatCard label="Export Balance Quantity" rawValue={k.bq} format={fmt} unit="pcs" sub={`${fmt(k.lines)} lines · ${fmt(k.fq)} on floor`}
                icon={<IconTrendingUp width={20} height={20} />} accent={CH.blue} tint="rgba(59,130,246,.13)" grad={GRAD_BLUE}
                sparkline={monthlyTotals.map((m) => m.bq)} delay={0} />
              <StatCard label="Casting Balance Quantity" rawValue={k.cp} format={fmt} unit="pcs" sub="in wax → casting"
                icon={<IconLayers width={20} height={20} />} accent={CH.violet} tint="rgba(124,58,237,.13)" grad={GRAD_PURPLE}
                sparkline={monthlyTotals.map((m) => m.cp)} delay={40} />
            </div>

            <div className="grid-stats" style={{ marginBottom:20 }}>
              <StatCard label="Orders Raised Today" rawValue={ordersIn.today.pcs} format={fmt} unit="pcs" sub={`${fmt(ordersIn.today.lines)} lines · ${fmtDay(today)}`}
                icon={<IconInbox width={20} height={20} />} accent={CH.emerald} tint="rgba(34,197,94,.13)" grad={GRAD_SUCCESS} delay={60} />
              <StatCard label="Orders Raised Yesterday" rawValue={ordersIn.yesterday.pcs} format={fmt} unit="pcs" sub={`${fmt(ordersIn.yesterday.lines)} lines · ${fmtDay(yesterday)}`}
                icon={<IconCalendar width={20} height={20} />} accent={CH.gold} tint="rgba(245,158,11,.14)" grad={GRAD_GOLD} delay={80} />
            </div>

            <Panel title="Metal weight of balance casting pieces" hint="pure weight to cast (g / kg) · metal from Karat" style={{ marginBottom:20 }} delay={100}>
              <div style={{ display:"flex", gap:14, flexWrap:"wrap" }}>
                <MetalCard name="Gold" grams={castWtByMetal.Gold} accent={CH.gold} tint="rgba(245,158,11,.14)" grad={GRAD_GOLD} sparkline={metalMonthly("Gold")} delay={0} />
                <MetalCard name="Silver" grams={castWtByMetal.Silver} accent="#64748B" tint="rgba(148,163,184,.18)" grad={GRAD_SILVER} sparkline={metalMonthly("Silver")} delay={30} />
                <MetalCard name="Platinum" grams={castWtByMetal.Platinum} accent={CH.steel} tint="rgba(168,85,247,.13)" grad={GRAD_PLAT} sparkline={metalMonthly("Platinum")} delay={60} />
              </div>
            </Panel>
          </div>

          {/* ---------- Casting plan ---------- */}
          <div ref={sectionRefs.casting}>
            <Panel title="Casting plan — month × metal" hint="Export balance qty · Casting balance pcs · Casting weight (g)" style={{ marginBottom:20 }} delay={140}>
              <div className="table-wrap">
                <div className="table-scroll" style={{ maxHeight:420 }}>
                  <table style={{ fontSize:12.5 }}>
                    <thead><tr style={{ fontSize:10.5, textTransform:"uppercase", letterSpacing:".05em" }}>
                      <th style={{ textAlign:"left", padding:"11px 14px", fontWeight:700, color:"#fff" }}>Month</th>
                      <th style={{ textAlign:"left", padding:"11px 14px", fontWeight:700, color:"#fff" }}>Metal</th>
                      <th style={{ ...num, padding:"11px 14px", fontWeight:700, color:"#fff" }}>Export balance qty</th>
                      <th style={{ ...num, padding:"11px 14px", fontWeight:700, color:"#fff" }}>Casting balance pcs</th>
                      <th style={{ ...num, padding:"11px 14px", fontWeight:700, color:"#fff" }}>Casting wt (g)</th>
                    </tr></thead>
                    <tbody>
                      {casting.map((m) => (
                        <React.Fragment key={m.month}>
                          {m.rows.map((r, i) => (
                            <tr key={r.metal} className="hoverable">
                              {i === 0 && <td rowSpan={m.rows.length + 1} style={{ padding:"9px 14px", borderBottom:`1px solid ${C.line}`, verticalAlign:"top", fontWeight:800, color:"var(--primary-dk)" }}>{m.month}</td>}
                              <td style={{ padding:"8px 14px", borderBottom:`1px solid ${C.line}`, color:C.text }}>
                                <span className="pill-soft" style={{ background:`${METALC[r.metal]}1f`, color:METALC[r.metal] }}>
                                  <span className="dot" style={{ background:METALC[r.metal] }} />{r.metal}
                                </span>
                              </td>
                              <td style={{ ...num, padding:"8px 14px", borderBottom:`1px solid ${C.line}`, fontWeight:700, color:C.text }}>{fmt(r.bal)}</td>
                              <td style={{ ...num, padding:"8px 14px", borderBottom:`1px solid ${C.line}`, color:C.castBlue, fontWeight:700 }}>{fmt(r.cp)}</td>
                              <td style={{ ...num, padding:"8px 14px", borderBottom:`1px solid ${C.line}`, color:C.goldDk, fontWeight:700 }}>{fmt2(r.cw)}</td>
                            </tr>
                          ))}
                          <tr style={{ background:"rgba(34,197,94,.08)" }}>
                            <td style={{ padding:"9px 14px", borderBottom:`1px solid ${C.line}`, color:"var(--success-dk)", fontWeight:800 }}>Total</td>
                            <td style={{ ...num, padding:"9px 14px", borderBottom:`1px solid ${C.line}`, color:"var(--success-dk)", fontWeight:800 }}>{fmt(m.total.bal)}</td>
                            <td style={{ ...num, padding:"9px 14px", borderBottom:`1px solid ${C.line}`, color:"var(--success-dk)", fontWeight:800 }}>{fmt(m.total.cp)}</td>
                            <td style={{ ...num, padding:"9px 14px", borderBottom:`1px solid ${C.line}`, color:"var(--success-dk)", fontWeight:800 }}>{fmt2(m.total.cw)}</td>
                          </tr>
                        </React.Fragment>
                      ))}
                      <tr style={{ background:"rgba(79,70,229,.1)" }}>
                        <td colSpan={2} style={{ padding:"13px 14px", color:"var(--primary-dk)", fontWeight:800, letterSpacing:".03em", fontSize:13 }}>GRAND TOTAL</td>
                        <td style={{ ...num, padding:"13px 14px", color:"var(--primary-dk)", fontWeight:800, fontSize:13.5 }}>{fmt(castGrand.bal)}</td>
                        <td style={{ ...num, padding:"13px 14px", color:"var(--primary-dk)", fontWeight:800, fontSize:13.5 }}>{fmt(castGrand.cp)}</td>
                        <td style={{ ...num, padding:"13px 14px", color:"var(--primary-dk)", fontWeight:800, fontSize:13.5 }}>{fmt2(castGrand.cw)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </Panel>

            <Panel title="Delivery Balance Quantity" hint="balance · casting pcs · casting weight" style={{ marginBottom:20 }} delay={180}>
              <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))", gap:24 }}>
                {[["Balance qty","bal",(v)=>fmt(v)],["Balance pcs","cp",(v)=>fmt(v)],["Casting Weight ( Balance pcs )","cw",(v)=>fmt2(v)]].map(([lab, key, f]) => {
                  const total = byMetal.reduce((s, x) => s + x[key], 0);
                  const denom = total || 1;
                  return (<div key={key}>
                    <div style={{ fontSize:11, color:C.mut, textTransform:"uppercase", letterSpacing:".05em", marginBottom:11, fontWeight:800 }}>{lab}</div>
                    {byMetal.map((m) => (<div key={m.name} style={{ marginBottom:11 }}>
                      <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:4, alignItems:"center" }}>
                        <span style={{ fontWeight:600, display:"flex", alignItems:"center", gap:6 }}><span className="dot" style={{ background:m.fill }} /> {m.name}</span>
                        <span style={{ color:C.text, fontVariantNumeric:"tabular-nums", fontWeight:800 }}>{f(m[key])}</span>
                      </div>
                      <div style={{ height:8, background:C.panel2, borderRadius:5, overflow:"hidden" }}>
                        <div style={{ width:`${100 * m[key] / denom}%`, height:"100%", background:"var(--grad-primary)", borderRadius:5, transition:"width .5s cubic-bezier(.16,1,.3,1)" }} />
                      </div></div>))}
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:12.5, alignItems:"center", marginTop:13, paddingTop:11, borderTop:`1px solid ${C.line}` }}>
                      <span style={{ fontWeight:800, textTransform:"uppercase", letterSpacing:".05em", color:"var(--primary-dk)" }}>Total</span>
                      <span style={{ color:"var(--primary-dk)", fontVariantNumeric:"tabular-nums", fontWeight:800 }}>{f(total)}</span>
                    </div>
                  </div>);
                })}
              </div>
            </Panel>
          </div>

          {/* ---------- Funnel ---------- */}
          <div ref={sectionRefs.funnel}>
            <Panel title="Production funnel" hint="balance pcs by stage, in process order" style={{ marginBottom:20 }} delay={220}
              right={
                <span style={{ fontSize:11.5, color:C.mut, background:"var(--panel-2)", border:`1px solid ${C.line}`, borderRadius:999, padding:"5px 12px", fontVariantNumeric:"tabular-nums" }}>
                  Total: <b style={{ color:C.text, fontWeight:800 }}>{fmt(phaseTotal)}</b> pcs
                </span>
              }
            >
              <div style={{ display:"flex", flexDirection:"column", gap:9 }}>
                {phase.map((p) => { const isStart = p.name === "New Order";
                  return (<div key={p.name}>
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:4 }}>
                      <span style={{ color:C.text, display:"flex", alignItems:"center", gap:6, fontWeight:400 }}>
                        {p.name}
                      </span>
                      <span style={{ color:C.text, fontVariantNumeric:"tabular-nums", fontWeight:700 }}>{fmt(p.qty)}</span>
                    </div>
                    <div style={{ height:9, background:C.panel2, borderRadius:5, overflow:"hidden" }}>
                      <div style={{ width:`${100 * p.qty / maxPhase}%`, height:"100%", borderRadius:5, transition:"width .5s cubic-bezier(.16,1,.3,1)",
                        background:(isStart ? "var(--primary-lt)" : "var(--grad-primary)") }} />
                    </div></div>);
                })}
                {phase.length === 0 && (
                  <div className="empty-state">
                    <IconInbox width={30} height={30} />
                    <div style={{ fontSize:13 }}>Nothing in the active pipeline for this selection.</div>
                  </div>
                )}
              </div>
            </Panel>
          </div>

          {/* ---------- Party & mix ---------- */}
          <div ref={sectionRefs.partymix} className="grid2" style={{ marginBottom:20 }}>
            <Panel title="Customer wise balance" hint="all customers by balance qty · click a customer for full details" delay={260}
              right={
                <span style={{ fontSize:11.5, color:C.mut, background:"var(--panel-2)", border:`1px solid ${C.line}`, borderRadius:999, padding:"5px 12px", fontVariantNumeric:"tabular-nums" }}>
                  Total: <b style={{ color:C.text, fontWeight:800 }}>{fmt(byPartyTotal)}</b> pcs
                </span>
              }
            >
              {/* Clicking anywhere on a customer's row (bar, empty track, or name) opens that customer's details. */}
              <div style={{ cursor:"pointer" }}>
                <ResponsiveContainer width="100%" height={Math.max(280, byParty.length * 28)}>
                  <BarChart data={byParty} layout="vertical" margin={{ top:4, right:56, left:8, bottom:0 }}
                    onClick={(s) => { if (s && s.activeLabel != null) setSelCustomer(s.activeLabel); }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={CH.line} horizontal={false} />
                    <XAxis type="number" tick={{ fill:CH.faint, fontSize:11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="name" tick={{ fill:CH.mut, fontSize:11 }} axisLine={false} tickLine={false} width={104}
                      onClick={(tick) => setSelCustomer(tick.value)} />
                    <Tooltip content={<TT />} cursor={{ fill:"rgba(79,70,229,.06)" }} />
                    <Bar dataKey="bq" name="Balance" fill={CH.primary} radius={[4,4,4,4]} isAnimationActive={!REDUCED_MOTION}>
                      <LabelList dataKey="bq" content={PartyBarLabel} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Panel>
            <Panel title="Product mix" hint="balance pcs by category" delay={280}
              right={
                <span style={{ fontSize:11.5, color:C.mut, background:"var(--panel-2)", border:`1px solid ${C.line}`, borderRadius:999, padding:"5px 12px", fontVariantNumeric:"tabular-nums" }}>
                  Total: <b style={{ color:C.text, fontWeight:800 }}>{fmt(byCatTotal)}</b> pcs
                </span>
              }
            >
              <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
                <div style={{ flex:"0 0 220px" }}>
                  <ResponsiveContainer width={220} height={230}>
                    <PieChart>
                      <Pie data={byCat} dataKey="qty" nameKey="name" cx="50%" cy="50%" innerRadius={52} outerRadius={88} paddingAngle={3} stroke="none" isAnimationActive={false}>
                        {byCat.map((e, i) => <Cell key={i} fill={CATC[i % CATC.length]} />)}
                      </Pie>
                      <Tooltip content={<TT />} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ flex:1, minWidth:150 }}>
                  {byCat.map((e, i) => (
                    <div key={e.name} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", fontSize:12, padding:"5px 0", borderBottom:`1px solid ${C.lineSoft}` }}>
                      <span style={{ fontWeight:600, display:"flex", alignItems:"center", gap:6 }}><span className="dot" style={{ background:CATC[i % CATC.length] }} /> {e.name}</span>
                      <span style={{ color:C.text, fontVariantNumeric:"tabular-nums", fontWeight:800 }}>{fmt(e.qty)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>
          </div>
          </>)}
        </div>

        <footer style={{
          display:"flex", alignItems:"center", justifyContent:"center", gap:10,
          padding:"16px clamp(14px,4vw,26px) 22px", borderTop:`1px solid ${C.lineSoft}`,
        }}>
          <span style={{ fontSize:11, color:C.faint, fontWeight:600 }}>
            © {new Date().getFullYear()} M. Suresh Jewellery — Production &amp; Casting Dashboard
          </span>
          <FooterTrigger />
        </footer>
      </div>

      {selCustomer != null && (
        <CustomerDetails key={selCustomer} name={selCustomer} lines={customerLines} onClose={closeCustomer}
          filterNote={[metal !== "All" && metal, cat !== "All" && cat].filter(Boolean).join(" · ")} />
      )}
    </div>
  );
}

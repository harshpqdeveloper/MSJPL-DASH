// The Overview page's cards and charts (presentation only). Every number arrives through props from
// Dashboard.jsx, which works it out from the loaded Excel. Colours and CSS: overviewStyle.js. All shapes
// stand still at their real values; a light runs through them ("mv-run", speeds in ../motion.js).
import React, { useId, useLayoutEffect, useRef, useState } from "react";
import { Segmented } from "../ui.jsx";
import { RingLight } from "../chartLight.jsx";
import { IconCalendar, IconGem, IconInbox, IconLayers, IconTrendingUp } from "../icons.jsx";
import { OV, METAL_COLOR } from "./overviewStyle.js";

const fmt = (n) => Math.round(n).toLocaleString("en-IN");
const fmt2 = (n) => n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const share = (part, whole) => (whole > 0 ? part / whole : 0);
const barPct = (part, whole) => `${100 * Math.min(1, Math.max(0, share(part, whole)))}%`;

export const LiveDot = ({ color }) => <span className="ov-live mv-live" style={color ? { background: color } : undefined} aria-hidden="true" />;

// Small bars in a card: one per delivery month, tallest = 100 % (never below 10 %, so an empty month
// still shows a stub). white: white bars on the purple card, where the light has to be purple to be seen.
function Candles({ data, fill, white = false }) {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data, 1);
  return (
    <div className="ov-candles" aria-hidden="true">
      {data.map((v, i) => (
        <span key={i} className="mv-run up" style={{
          height: `${Math.max(10, (v / max) * 100)}%`, background: fill,
          ...(white && { opacity: 0.6 + (0.4 * (i + 1)) / data.length, "--light": `${OV.casting}8c` }),
        }} />
      ))}
    </div>
  );
}

// Thin horizontal bar on a light track.
function Meter({ part, whole, fill, track, height }) {
  return (
    <div className="ov-track" style={{ background: track, height }} aria-hidden="true">
      {part > 0 && <div className="ov-fill mv-run" style={{ width: barPct(part, whole), minWidth: 3, background: fill }} />}
    </div>
  );
}

function OrderCard({ label, day, dayLabel, max, color, Icon, index }) {
  return (
    <div className="ov-card ov-order animate-in" style={{ animationDelay: `${80 + index * 40}ms` }}>
      <div className="ov-order-top">
        <div className="ov-label" style={{ fontSize: 11 }}>{label}</div>
        <div className="ov-icon" style={{ background: `${color}26`, color }}><Icon width={15} height={15} /></div>
      </div>
      <div className="ov-order-main">
        <span><span className="ov-num" style={{ fontSize: 29 }}>{fmt(day.pcs)}</span><span className="ov-unit">pcs</span></span>
        <span className="ov-sub">{fmt(day.lines)} lines · {dayLabel}</span>
      </div>
      <Meter part={day.pcs} whole={max} fill={`linear-gradient(90deg,${color},${color}80)`} track={`${color}26`} height={8} />
    </div>
  );
}

export function KeyFigures({ totals, monthly, orders, todayLabel, yesterdayLabel }) {
  const ordersMax = Math.max(orders.today.pcs, orders.yesterday.pcs); // one scale for both days
  return (
    <div className="ov-kpis ov-row">
      <div className="ov-card ov-figure ov-export animate-in">
        <div className="ov-figure-top">
          <div className="ov-label">Export Balance Quantity</div>
          <div className="ov-icon" style={{ background: "rgba(255,255,255,.2)" }}><IconTrendingUp width={18} height={18} /></div>
        </div>
        <div className="ov-figure-main">
          <div style={{ minWidth: 0 }}>
            <div><span className="ov-num" style={{ fontSize: 46 }}>{fmt(totals.bq)}</span><span className="ov-unit">pcs</span></div>
            <div className="ov-chips">
              <span className="ov-chip" style={{ background: "rgba(11,11,20,.24)" }}>{fmt(totals.lines)} lines</span>
              <span className="ov-chip" style={{ background: "rgba(11,11,20,.24)" }}>{fmt(totals.fq)} on floor</span>
            </div>
          </div>
          <Candles data={monthly.map((m) => m.bq)} fill="#fff" white />
        </div>
      </div>

      <div className="ov-card ov-figure ov-casting animate-in" style={{ animationDelay: "40ms" }}>
        <div className="ov-figure-top">
          <div className="ov-label">Casting Balance Quantity</div>
          <div className="ov-icon" style={{ background: `${OV.casting}1f`, color: OV.casting }}><IconLayers width={18} height={18} /></div>
        </div>
        <div className="ov-figure-main">
          <div style={{ minWidth: 0 }}>
            <div><span className="ov-num" style={{ fontSize: 40 }}>{fmt(totals.cp)}</span><span className="ov-unit">pcs</span></div>
            <div className="ov-chips"><span className="ov-chip" style={{ background: `${OV.casting}1a`, color: OV.title }}>in wax → casting</span></div>
          </div>
          <Candles data={monthly.map((m) => m.cp)} fill={`linear-gradient(180deg,${OV.platinum},${OV.casting})`} />
        </div>
      </div>

      <div className="ov-orders">
        <OrderCard label="Orders Raised Today" day={orders.today} dayLabel={todayLabel} max={ordersMax} color={OV.green} Icon={IconInbox} index={0} />
        <OrderCard label="Orders Raised Yesterday" day={orders.yesterday} dayLabel={yesterdayLabel} max={ordersMax} color={OV.gold} Icon={IconCalendar} index={1} />
      </div>
    </div>
  );
}

// metals: [{ name, grams, monthly: [grams per delivery month] }]
export function MetalWeight({ metals }) {
  return (
    <div className="ov-card ov-panel ov-row animate-in" style={{ animationDelay: "100ms" }}>
      <h3 className="ov-title">Metal weight of balance casting pieces</h3>
      <div className="ov-hint">pure weight to cast (g / kg) · metal from Karat</div>
      <div className="ov-metals">
        {metals.map((m) => {
          const c = METAL_COLOR[m.name];
          return (
            <div key={m.name} className="ov-metal" style={{ background: `${c}0f`, borderColor: `${c}4d` }}>
              <div className="ov-metal-strip" style={{ background: `linear-gradient(90deg,${c}80,${c})` }} />
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div className="ov-icon" style={{ background: `${c}2b`, color: c, borderRadius: 999 }}><IconGem width={17} height={17} /></div>
                <div className="ov-label">{m.name}</div>
              </div>
              <div className="ov-metal-main">
                <div style={{ minWidth: 0 }}>
                  <div><span className="ov-num" style={{ fontSize: 29 }}>{fmt2(m.grams)}</span><span className="ov-unit">g</span></div>
                  <div className="ov-sub" style={{ fontSize: 12, marginTop: 7 }}>{(m.grams / 1000).toFixed(2)} kg to cast</div>
                </div>
                <Candles data={m.monthly} fill={c} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---- Export vs casting balance -------------------------------------------------------------------
const PLOT_MIN = 236;   // px from the zero line to the top grid line; taller beside a long Casting load list
const AXIS_W = 46;      // room for the scale on the left
const MONTH_GAP = 14;   // between two months
const MIN_PAIR_W = 30;  // narrowest Export + Casting pair; below that the chart scrolls inside its box
const SERIES = [
  { key: "bal", name: "Export", fill: `linear-gradient(180deg,${OV.exportBlue}8c,${OV.exportBlue}),#fff`, dot: OV.exportBlue },
  { key: "cp", name: "Casting", fill: `linear-gradient(180deg,${OV.platinum},${OV.casting})`, dot: OV.casting },
];

// A round scale of about three steps that reaches the largest value.
function scaleFor(max) {
  const raw = Math.max(max, 1) / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 4, 5, 10].map((s) => Math.round(s * mag * 100) / 100).find((s) => s >= raw && Number.isInteger(s)) || 1;
  const steps = Math.max(1, Math.ceil(max / step));
  return { top: steps * step, ticks: Array.from({ length: steps + 1 }, (_, i) => i * step) };
}

function useWidth() {
  const ref = useRef(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => setWidth(el.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width];
}

function Plot({ months, height }) {
  const [ref, width] = useWidth();
  const plotH = width < 560 ? PLOT_MIN : height;
  const pairs = months.reduce((n, m) => n + m.rows.length, 0);
  const gaps = (months.length - 1) * MONTH_GAP;
  const w = Math.max(width, AXIS_W + gaps + pairs * MIN_PAIR_W);
  const pairW = (w - AXIS_W - gaps) / pairs;

  const values = months.flatMap((m) => m.rows.flatMap((r) => [r.bal, r.cp]));
  const { top, ticks } = scaleFor(Math.max(...values));
  // Values stand upright above the bars when two of them fit side by side, else they are turned.
  const textW = Math.max(...values.map((v) => fmt(v).length)) * 6.7;
  const flat = pairW / 2 >= textW + 4;
  const gap = Math.min(15, pairW * 0.1);
  const barW = Math.min(30, (pairW * 0.84 - gap) / 2);
  const apart = flat ? Math.max(barW + gap, textW + 4) : barW + gap;
  const room = flat ? 20 : textW + 10;
  const tight = pairW < 54;

  return (
    <div ref={ref} className="ov-chart-scroll" tabIndex={w > width ? 0 : undefined}>
      {width > 0 && (
        <div style={{ width: w }} role="img" aria-label={`Export and casting balance in pieces: ${months.map((m) => `${m.month} export ${fmt(m.total.bal)}, casting ${fmt(m.total.cp)}`).join("; ")}`}>
          <div className="ov-plot" style={{ height: plotH + room }}>
            {ticks.map((t) => (
              <div key={t} className={`ov-grid${t === 0 ? " base" : ""}`} style={{ bottom: (t / top) * plotH }}><span>{fmt(t)}</span></div>
            ))}
            <div className="ov-groups" style={{ paddingLeft: AXIS_W, gap: MONTH_GAP }}>
              {months.map((m) => (
                <div key={m.month} className="ov-month" style={{ flex: `${m.rows.length} 0 0` }}>
                  {m.rows.map((r) => (
                    <div key={r.metal} className="ov-pair">
                      {SERIES.map((s, si) => {
                        const v = r[s.key];
                        const h = v > 0 ? Math.max(2, (v / top) * plotH) : 0;
                        const x = (si === 0 ? -1 : 1) * (apart / 2) - barW / 2;
                        return (
                          <div key={s.key} className="ov-col" title={`${m.month} · ${r.metal} · ${s.name} balance: ${fmt(v)} pcs`}
                            style={{ height: h, width: barW, left: `calc(50% + ${x.toFixed(1)}px)` }}>
                            <span className={`ov-val ${flat ? "flat" : "tall"}`}>{fmt(v)}</span>
                            {h > 0 && <div className="ov-bar mv-run up" style={{ background: s.fill, borderRadius: h < 6 ? 2 : undefined }} />}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: "flex", gap: MONTH_GAP, paddingLeft: AXIS_W }}>
            {months.map((m) => (
              <div key={m.month} style={{ flex: `${m.rows.length} 0 0`, minWidth: 0 }}>
                <div className={`ov-names${tight ? " tight" : ""}`}>
                  {m.rows.map((r) => <div key={r.metal} className="ov-pair" title={r.metal}>{tight && r.metal === "Platinum" ? "Plat." : r.metal}</div>)}
                </div>
                <div className="ov-band" title={m.month}>{m.month}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Ring: casting balance as a share of export balance. The rounded ends are counted in, so the
// arc covers exactly the printed percentage.
function Ring({ value }) {
  const id = useId();
  const R = 76, SW = 18, len = 2 * Math.PI * R;
  const arc = Math.min(1, value) * len;
  const round = arc > SW;
  const arcAt = {
    cx: 92, cy: 92, r: R, fill: "none", strokeWidth: SW, strokeLinecap: round ? "round" : "butt",
    strokeDasharray: `${round ? arc - SW : arc} ${len}`, transform: `rotate(${round ? (SW / 2 / len) * 360 : 0} 92 92)`,
  };
  return (
    <svg viewBox="0 0 184 184" aria-hidden="true">
      <defs><linearGradient id={id} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7c3aed" /><stop offset=".55" stopColor="#4f46e5" /><stop offset="1" stopColor="#3b82f6" /></linearGradient></defs>
      <circle cx="92" cy="92" r={R} fill="none" stroke={OV.line} strokeWidth={SW} />
      {value > 0 && (<>
        <circle className="ov-ring" {...arcAt} stroke={`url(#${id})`} />
        <mask id={`${id}arc`}><circle {...arcAt} stroke="#fff" /></mask> {/* the light shows on the arc only */}
        <g mask={`url(#${id}arc)`}><g transform="translate(92 92)"><RingLight r={R} thick={SW} sweep={360 * Math.min(1, value)} /></g></g>
      </>)}
    </svg>
  );
}

const pct1 = (part, whole) => `${(100 * share(part, whole)).toFixed(1)}%`;

// months: the Casting plan's months [{ month, rows: [{ metal, bal, cp }], total }] · total: its grand total.
export function BalanceCharts({ months, total }) {
  const [picked, setPicked] = useState("All");
  const month = months.some((m) => m.month === picked) ? picked : "All"; // a filter can remove the picked month
  const shown = month === "All" ? months : months.filter((m) => m.month === month);
  const empty = <div className="empty-state" style={{ fontSize: 13 }}><IconInbox width={28} height={28} />Nothing in this selection.</div>;
  return (
    <div className="ov-duo ov-row">
      <div className="ov-card ov-panel ov-chart animate-in" style={{ animationDelay: "120ms" }}>
        <h3 className="ov-title">Export vs casting balance</h3>
        <div className="ov-hint">pieces, by month and metal</div>
        <div className="ov-chart-bar">
          <div className="ov-legend">{SERIES.map((s) => <span key={s.key}><i style={{ background: s.dot }} />{s.name}</span>)}</div>
          {months.length > 1 && (
            <div className="ov-months">
              <Segmented options={["All", ...months.map((m) => m.month)]} value={month} onChange={setPicked}
                getLabel={(o) => (o === "All" && months.length === 2 ? "Both" : o)} />
            </div>
          )}
        </div>
        {shown.length ? <Plot key={month} months={shown} height={Math.min(330, Math.max(PLOT_MIN, 78 + months.length * 38))} /> : empty}
      </div>

      <div className="ov-card ov-panel ov-load animate-in" style={{ animationDelay: "140ms" }}>
        <h3 className="ov-title">Casting load</h3>
        <div className="ov-hint">casting balance compared with export balance</div>
        {months.length ? (
          <div className="ov-load-body">
            <div className="ov-ring-box">
              <Ring value={share(total.cp, total.bal)} />
              <div className="ov-ring-text">
                <span className="ov-num" style={{ fontSize: 33 }}>{pct1(total.cp, total.bal)}</span>
                <span style={{ marginTop: 5 }}>{months.length > 1 ? "all months" : months[0].month}</span>
              </div>
            </div>
            <div className="ov-load-total" style={{ fontSize: 12.5, fontVariantNumeric: "tabular-nums" }}>{fmt(total.cp)} of {fmt(total.bal)} pcs</div>
            <div className="ov-load-list">
              {months.map((m) => (
                <div key={m.month} className="ov-load-item">
                  <div><span>{m.month}</span><span>{pct1(m.total.cp, m.total.bal)} · {fmt(m.total.cp)} of {fmt(m.total.bal)}</span></div>
                  <Meter part={m.total.cp} whole={m.total.bal} fill={`linear-gradient(90deg,${OV.casting},${OV.platinum}b3)`} track={OV.line} />
                </div>
              ))}
            </div>
          </div>
        ) : empty}
      </div>
    </div>
  );
}

// ---- Casting plan table pieces -------------------------------------------------------------------
// text: the dashboard's existing dark metal colour, readable on the light tint.
export const MetalBadge = ({ metal, text }) => <span className="ov-badge" style={{ background: `${METAL_COLOR[metal]}2e`, color: text }}>{metal}</span>;

// Export quantity with a small bar beside it; all bars in the table share one scale (max).
export function QtyWithBar({ value, max, metal }) {
  const c = METAL_COLOR[metal];
  return (
    <div className="ov-qty">
      <div className="ov-qty-slot" aria-hidden="true">
        {value > 0 && <div className="ov-fill mv-run" style={{ width: barPct(value, max), minWidth: 3, background: `linear-gradient(90deg,${c},${c}8c)` }} />}
      </div>
      <span className="ov-qty-num">{fmt(value)}</span>
    </div>
  );
}

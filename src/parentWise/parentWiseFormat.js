// Number formatting for the Parent Wise page. Indian digit grouping (1,23,456.789). Pcs columns
// (whole numbers in the report) show no decimals; weight columns show 3, like the report.
const cache = new Map();
const nf = (decimals) => {
  if (!cache.has(decimals)) cache.set(decimals, new Intl.NumberFormat("en-IN", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }));
  return cache.get(decimals);
};
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const ok = (n) => typeof n === "number" && Number.isFinite(n);

/** 6031.415 -> "6,031.415" (3 decimals) · 4601 -> "4,601" (0 decimals) · blank -> "—" */
export const fmtNum = (n, decimals = 3) => (ok(n) ? nf(decimals).format(n) : "—");
/** chart axis: 12345.6 -> "12.3K", 125000 -> "1.3L" */
export const fmtCompact = (n) => (ok(n) ? compact.format(n) : "—");
/** 0.4231 -> "42.3%", 0.0004 -> "<0.1%" */
export const fmtPct = (x) => {
  if (!ok(x)) return "—";
  const p = x * 100;
  if (p > 0 && p < 0.1) return "<0.1%";
  return `${p >= 10 ? p.toFixed(0) : p.toFixed(1)}%`;
};
/** "26 Dec 2026, 7:20 am" */
export const fmtDateTime = (v) => (v ? new Date(v).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

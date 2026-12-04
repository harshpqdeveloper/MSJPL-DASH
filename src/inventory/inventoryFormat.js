// Number formatting for the Diamond & LGD Inventory page.
// Weights are carats with exactly two decimals; values are US dollars.
// Change LOCALE to switch digit grouping (e.g. "en-IN" for 12,34,567.00).
const LOCALE = "en-US";

const two = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const usd = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const compact = new Intl.NumberFormat(LOCALE, { notation: "compact", maximumFractionDigits: 1 });
const usdCompact = new Intl.NumberFormat(LOCALE, { style: "currency", currency: "USD", notation: "compact", maximumFractionDigits: 1 });

// Round to cents and drop negative zero, so tiny float noise never prints as "-0.00".
const clean = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 + 0 : 0);

/** 1234.5 -> "1,234.50" (carats) */
export const fmtCts = (n) => two.format(clean(n));
/** 1234.5 -> "$1,234.50" */
export const fmtUsd = (n) => usd.format(clean(n));

// Short forms for chart bar labels and axis ticks, where full figures would collide.
// The tables and tooltips always show the full two-decimal figure.
/** 845.2 -> "845.20", 4520.35 -> "4.5K" */
export const fmtCtsShort = (n) => { const v = clean(n); return Math.abs(v) < 1000 ? two.format(v) : compact.format(v); };
/** 0 -> "$0.00", 845 -> "$845", 12500 -> "$12.5K", 1250000 -> "$1.3M" */
export const fmtUsdShort = (n) => { const v = clean(n); return v === 0 ? usd.format(0) : usdCompact.format(v); };
/** Axis ticks: whole-number compact ("0", "500", "1.5K") */
export const fmtCtsTick = (n) => compact.format(clean(n));
/** Axis ticks: "$0", "$500", "$1.5K" */
export const fmtUsdTick = (n) => usdCompact.format(clean(n));

/** Whole-number count: 2935 -> "2,935" */
export const fmtCount = (n) => Math.round(Number.isFinite(n) ? n : 0).toLocaleString(LOCALE);

/** Share of a total as "42.5%", or "—" when the total is zero. */
export const fmtShare = (part, total) => (total > 0 ? `${((100 * part) / total).toFixed(1)}%` : "—");

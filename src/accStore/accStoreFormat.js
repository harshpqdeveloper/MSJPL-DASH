// Number formatting for the ACC STORE REPORT module.
//
// CURRENCY — the reports' values (Stock Ledger "Value", Receipt/Consumption "Net Amount") are Indian
// rupees, shown with Indian digit grouping (₹12,34,567.89). This is the ONE place to change it: the
// screens, chart labels and the PDF export all use fmtMoney / fmtMoneyCompact / CURRENCY_NOTE, and
// the Excel export's format is EXCEL_AMOUNT_FORMAT in accStoreExport.js.
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const moneyCompact = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", notation: "compact", maximumFractionDigits: 1 });
export const CURRENCY_NOTE = "Indian rupees (₹)";

const qty = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 }); // keeps the Excel's decimals (up to 3)
const whole = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

const ok = (n) => typeof n === "number" && Number.isFinite(n);

/** 1234567.89 -> "₹12,34,567.89"; blank -> "—" */
export const fmtMoney = (n) => (ok(n) ? money.format(n) : "—");
/** 1234567.89 -> "₹12.3L", 250000000 -> "₹25Cr" (chart labels) */
export const fmtMoneyCompact = (n) => (ok(n) ? moneyCompact.format(n) : "—");
/** 123456.78 -> "1,23,456.78", 4321 -> "4,321"; blank -> "—" */
export const fmtQty = (n) => (ok(n) ? qty.format(n) : "—");
/** 17 -> "17" */
export const fmtCount = (n) => (ok(n) ? whole.format(n) : "—");

/** time of day, e.g. "1:45 pm" */
export const fmtTime = (iso) => (iso ? new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "—");
/** "18 Dec 2026, 11:47 pm" */
export const fmtDateTime = (ms) => (ms ? new Date(ms).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }) : "—");

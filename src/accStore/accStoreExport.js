// Export the report on screen — only its three approved columns, every category row (whatever
// the search box shows) and the Excel's own Grand Total row.
//   Excel: written in the browser with the xlsx library the dashboard already uses.
//   PDF:   a clean print page; the browser's print dialog saves it ("Save as PDF").
import * as XLSX from "xlsx";
import { fmtMoney, fmtQty } from "./accStoreFormat.js";

const COMPANY = "Msjpl Jewellery Pvt. Ltd.";

// Indian digit grouping inside Excel (12,34,56,789.00). Below 1 lakh Indian and Western grouping
// are the same, so the last section is the standard "#,##0".
const IN_GROUPING = (dec, prefix = "") => {
  const d = dec > 0 ? "." + "0".repeat(dec) : "";
  return `[>=10000000]${prefix}##\\,##\\,##\\,##0${d};[>=100000]${prefix}##\\,##\\,##0${d};${prefix}#,##0${d}`;
};
const decimalsOf = (n) => (Number.isInteger(n) ? 0 : Math.min(3, (String(n).split(".")[1] || "").length));
// Values are Indian rupees with Indian grouping, e.g. ₹12,34,567.89 (keep in step with accStoreFormat.js).
export const EXCEL_AMOUNT_FORMAT = IN_GROUPING(2, '"₹"');
export const excelQtyFormat = (n) => IN_GROUPING(decimalsOf(n));

const fileBase = (def, date) => `${def.title} ${date}`.replace(/[\\/:*?"<>|]/g, "-");

// The rows that go into an export: [name, qty, amount] per category, then the Grand Total.
export function exportRows(report) {
  return {
    body: report.rows.map((r) => [r.name, r.qty, r.amount]),
    total: ["Grand Total", report.totals.qty, report.totals.amount],
  };
}

export function exportExcel(def, report, date, dayLong) {
  const { body, total } = exportRows(report);
  const head = [[COMPANY], [def.title], [`Report date: ${dayLong}`], []];
  const aoa = [...head, report.columns, ...body.map((r) => r.map((v) => (v == null ? "" : v))), total];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const first = head.length + 1; // first data row (0-based)
  for (let r = first; r < aoa.length; r++) {
    const q = ws[XLSX.utils.encode_cell({ r, c: 1 })];
    const a = ws[XLSX.utils.encode_cell({ r, c: 2 })];
    if (q && typeof q.v === "number") q.z = excelQtyFormat(q.v);
    if (a && typeof a.v === "number") a.z = EXCEL_AMOUNT_FORMAT;
  }
  ws["!cols"] = [{ wch: 36 }, { wch: 16 }, { wch: 20 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, def.label.slice(0, 31));
  XLSX.writeFile(wb, `${fileBase(def, date)}.xlsx`);
}

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// The print page for the PDF export (separate so it can be checked on its own).
export function buildPdfHtml(def, report, date, dayLong) {
  const { body, total } = exportRows(report);
  const tr = (cells, cls = "") => `<tr${cls ? ` class="${cls}"` : ""}><td>${esc(cells[0])}</td><td class="num">${esc(fmtQty(cells[1]))}</td><td class="num">${esc(fmtMoney(cells[2]))}</td></tr>`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(fileBase(def, date))}</title><style>
    @page { size: A4; margin: 14mm; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: Inter, "Segoe UI", Arial, sans-serif; color: #000; margin: 0; }
    .co { font-size: 11px; font-weight: 700; color: #4338CA; letter-spacing: .04em; text-transform: uppercase; }
    h1 { font-size: 20px; margin: 4px 0 2px; }
    .sub { font-size: 12px; color: #333; margin: 0 0 14px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    thead tr { background: linear-gradient(135deg,#7C3AED 0%,#4F46E5 55%,#3B82F6 100%); }
    thead th { background: transparent; color: #fff; padding: 9px 10px; text-align: left; font-size: 11px; letter-spacing: .04em; text-transform: uppercase; }
    th.num, td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    td { padding: 7px 10px; border-bottom: 1px solid #E5E7EB; }
    tr.total td { font-weight: 800; background: #EEF0FF; color: #4338CA; border-top: 2px solid #4F46E5; border-bottom: none; }
    .foot { margin-top: 12px; font-size: 10px; color: #555; }
  </style></head><body>
    <div class="co">${esc(COMPANY)}</div>
    <h1>${esc(def.title)}</h1>
    <div class="sub">Report date: ${esc(dayLong)} · ${report.count} categories</div>
    <table><thead><tr><th>${esc(report.columns[0])}</th><th class="num">${esc(report.columns[1])}</th><th class="num">${esc(report.columns[2])}</th></tr></thead>
    <tbody>${body.map((r) => tr(r)).join("")}${tr(total, "total")}</tbody></table>
    <div class="foot">Source: ${esc(report.fileName || "")} · exported from the MSJPL dashboard on ${esc(new Date().toLocaleString("en-IN"))}</div>
  </body></html>`;
  return html;
}

export function exportPdf(def, report, date, dayLong) {
  const html = buildPdfHtml(def, report, date, dayLong);
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentWindow.document;
  doc.open();
  doc.write(html);
  doc.close();
  setTimeout(() => {
    frame.contentWindow.focus();
    frame.contentWindow.print();
    setTimeout(() => frame.remove(), 60_000);
  }, 300);
}

// Excel export of the Parent Wise summary on screen: the report's own column names, the parent rows
// that match the search / filter (in the order shown) and the report's Grand Total row. Written in
// the browser with the xlsx library the dashboard already uses; the original report is never touched.
import * as XLSX from "xlsx";

const COMPANY = "Msjpl Jewellery Pvt. Ltd.";

// Indian digit grouping inside Excel (12,34,56,789.000).
const IN_GROUPING = (dec) => {
  const d = dec > 0 ? "." + "0".repeat(dec) : "";
  return `[>=10000000]##\\,##\\,##\\,##0${d};[>=100000]##\\,##\\,##0${d};#,##0${d}`;
};

// model: from ParentWiseDashboard (columns, kinds, measures) · rows: the parent rows to export ·
// total: the Grand Total row (aligned with columns) or null · info: { date, long, fileName }.
export function exportParentWiseExcel(model, rows, total, info) {
  const head = [[COMPANY], ["Parent Wise Inventory — Summary"], [`Report date: ${info.long}`], [`Source: ${info.fileName}`], []];
  const body = rows.map((p) => p.cells.map((v) => (v == null ? "" : v)));
  const aoa = [...head, model.columns, ...body];
  if (total) aoa.push(total.map((v) => (v == null ? "" : v)));
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  const decimalsAt = new Map(model.measures.map((m) => [m.k, m.decimals]));
  for (let r = head.length + 1; r < aoa.length; r++) {
    for (const [c, dec] of decimalsAt) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (cell && typeof cell.v === "number") cell.z = IN_GROUPING(dec);
    }
  }
  ws["!cols"] = model.columns.map((name, k) => ({ wch: model.kinds[k] === "label" ? 24 : Math.max(12, Math.min(26, name.length + 2)) }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Summary");
  XLSX.writeFile(wb, `Parent Wise Summary ${info.date}.xlsx`);
}

// ACC STORE REPORT — finds and reads the daily store reports (server side only).
//
// WHERE: <project>/ACC STORE REPORT/<DD-MM-YYYY>/   (override: ACC_STORE_FOLDER env var or
// "accStoreFolder" in jemmy.config.json). A folder counts as a report day only if its NAME is a
// real DD-MM-YYYY date — the folder's created/modified time is never used.
//
// WHAT: three reports per day, found anywhere inside the day folder (directly, or in report
// sub-folders), each recognised by its file name or, failing that, by the title inside the sheet:
//   stock       "Product Stock Ledger.xlsx"     title "Stock Ledger for M Suresh"
//   receipt     "Material Receipt Report.xlsx"  title "Material Receipt Register"
//   consumption "Consumption Statement.xlsx"    title "Consumption Register"
// Excel's own "~$..." lock files (present while a report is open in Excel) are ignored.
//
// Every sheet starts with a company/title row and a "Date : dd/mm/yy - dd/mm/yy" row; the header
// row is found by its column names. Only the approved columns are returned:
//   stock       Category Description · Closing · Value
//   receipt     Description · Qty · Net Amount
//   consumption Description · Qty · Net Amount
// The "Grand Total" row is recognised by that text in ANY cell (in the stock ledger its
// description cell wrongly says "Welfare"), kept apart from the categories, and used for the
// totals; the category rows are summed only to cross-check it. Blank rows and the receipt
// report's second header row are skipped. Numbers stored as text ("1,234.50", "$600", "(12)")
// are read as numbers.
import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";

export const REPORT_KEYS = ["stock", "receipt", "consumption"];

const SPECS = {
  stock: {
    label: "Stock Ledger",
    fileRe: /stock\s*ledger/i,
    titleRe: /stock\s*ledger/i,
    nameCol: "category description",
    qtyCol: "closing",
    amountCol: "value",
    columns: ["Category Description", "Closing", "Value"],
  },
  receipt: {
    label: "Material Receipt Register",
    fileRe: /material\s*receipt|receipt\s*register/i,
    titleRe: /material\s*receipt/i,
    nameCol: "description",
    qtyCol: "qty",
    amountCol: "net amount",
    columns: ["Description", "Qty", "Net Amount"],
  },
  consumption: {
    label: "Consumption Register",
    fileRe: /consumption/i,
    titleRe: /consumption/i,
    nameCol: "description",
    qtyCol: "qty",
    amountCol: "net amount",
    columns: ["Description", "Qty", "Net Amount"],
  },
};

const DATE_DIR_RE = /^(\d{2})-(\d{2})-(\d{4})$/;
const EXCEL_RE = /\.(xlsx|xlsm|xls)$/i;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DATES_TTL_MS = 15_000; // re-list the date folders at most this often

// ---------------------------------------------------------------------------
// Folders
// ---------------------------------------------------------------------------

export function resolveAccStoreDir(projectRoot) {
  const fromEnv = process.env.ACC_STORE_FOLDER && process.env.ACC_STORE_FOLDER.trim();
  if (fromEnv) return path.isAbsolute(fromEnv) ? fromEnv : path.join(projectRoot, fromEnv);
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(projectRoot, "jemmy.config.json"), "utf8"));
    const fromCfg = cfg.accStoreFolder && String(cfg.accStoreFolder).trim();
    if (fromCfg) return path.isAbsolute(fromCfg) ? fromCfg : path.join(projectRoot, fromCfg);
  } catch { /* fall back to the default folder */ }
  return path.join(projectRoot, "ACC STORE REPORT");
}

// "18-12-2026" -> { key: 20261218, label: "18 Dec 2026", long: "18 December 2026" }, or null when
// the name isn't a real calendar date (e.g. 31-02-2026).
export function parseDateName(name) {
  const m = DATE_DIR_RE.exec(String(name).trim());
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
  const check = new Date(y, mo - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) return null;
  return { key: y * 10000 + mo * 100 + d, label: `${m[1]} ${MONTHS[mo - 1]} ${y}`, long: `${d} ${MONTHS_LONG[mo - 1]} ${y}` };
}

async function readDirSafe(dir) {
  try { return await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return []; }
}

// All report days, newest first: [{ date: "18-12-2026", key, label, long, dir }].
export async function listReportDates(root) {
  const entries = await fs.promises.readdir(root, { withFileTypes: true }); // throws if the folder is missing
  return entries
    .filter((e) => e.isDirectory())
    .map((e) => { const p = parseDateName(e.name); return p ? { date: e.name.trim(), ...p, dir: path.join(root, e.name) } : null; })
    .filter(Boolean)
    .sort((a, b) => b.key - a.key);
}

// Excel files in the day folder and its sub-folders (two levels), lock files excluded.
async function excelFilesIn(dayDir) {
  const out = [];
  async function walk(dir, depth) {
    for (const e of await readDirSafe(dir)) {
      const full = path.join(dir, e.name);
      if (e.isDirectory() && depth < 2) await walk(full, depth + 1);
      else if (e.isFile() && EXCEL_RE.test(e.name) && !e.name.startsWith("~$")) {
        try {
          const st = await fs.promises.stat(full);
          out.push({ name: e.name, full, rel: path.relative(dayDir, full), mtimeMs: st.mtimeMs, size: st.size });
        } catch { /* vanished meanwhile */ }
      }
    }
  }
  await walk(dayDir, 0);
  return out;
}

// The first few rows of a workbook's first sheet as text (to recognise a report by its title).
function titleText(buf) {
  try {
    const wb = XLSX.read(buf, { type: "buffer", sheetRows: 3 });
    const ws = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json(ws, { header: 1, defval: "", raw: false }).flat().join(" ");
  } catch {
    return "";
  }
}

// { stock, receipt, consumption } -> the file for each report type, or null when missing.
// File name first; a file whose name matches no type is recognised by its title row.
// If two files claim the same type, the most recently saved one wins.
export async function findDayReports(dayDir) {
  const files = await excelFilesIn(dayDir);
  const found = { stock: [], receipt: [], consumption: [] };
  for (const f of files) {
    let type = REPORT_KEYS.find((k) => SPECS[k].fileRe.test(f.name));
    if (!type) {
      const text = titleText(await fs.promises.readFile(f.full).catch(() => Buffer.alloc(0)));
      type = REPORT_KEYS.find((k) => SPECS[k].titleRe.test(text));
    }
    if (type) found[type].push(f);
  }
  const pick = (list) => (list.length ? list.sort((a, b) => b.mtimeMs - a.mtimeMs)[0] : null);
  return { stock: pick(found.stock), receipt: pick(found.receipt), consumption: pick(found.consumption) };
}

// ---------------------------------------------------------------------------
// Parsing
// ---------------------------------------------------------------------------

const norm = (v) => String(v ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const blank = (v) => v == null || (typeof v === "string" && v.trim() === "");
const isGrandTotal = (v) => typeof v === "string" && /^\s*grand\s*total\s*$/i.test(v);

// Numbers, or numeric text like "1,23,456.50", "$600", "₹600", "(12.5)" (negative). Blank -> null.
export function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (blank(v)) return null;
  let s = String(v).replace(/[₹$,\s]/g, "").replace(/^(rs\.?|usd)/i, "");
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (s.endsWith("-")) { neg = true; s = s.slice(0, -1); }
  if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? (neg ? -n : n) : null;
}

const round2 = (n) => Math.round(n * 100) / 100;

// "Date : 18/12/26 - 18/12/26" -> { from: "18-12-2026", to: "18-12-2026", text }
function readPeriod(aoa) {
  for (const row of aoa.slice(0, 5)) {
    for (const c of row || []) {
      const m = /date\s*:?\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s*-\s*(\d{1,2})\/(\d{1,2})\/(\d{2,4})/i.exec(String(c ?? ""));
      if (m) {
        const fmt = (d, mo, y) => `${d.padStart(2, "0")}-${mo.padStart(2, "0")}-${y.length === 2 ? "20" + y : y}`;
        return { from: fmt(m[1], m[2], m[3]), to: fmt(m[4], m[5], m[6]), text: String(c).trim() };
      }
    }
  }
  return null;
}

// One report's workbook -> { status: "ok", columns, rows, grandTotal, totals, count, check, ... }
// or { status: "error", message } when it isn't a readable report of that type.
export function parseReport(type, buffer) {
  const spec = SPECS[type];
  let wb;
  try {
    wb = XLSX.read(buffer, { type: "buffer" });
  } catch (e) {
    return { status: "error", message: `The file couldn't be read as Excel (${e.message}).` };
  }
  // The sheet whose header row has all three approved columns (normally the first sheet).
  for (const sheetName of wb.SheetNames) {
    const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: null, raw: true, blankrows: true });
    const hi = aoa.slice(0, 20).findIndex((r) => {
      const h = (r || []).map(norm);
      return h.includes(spec.nameCol) && h.includes(spec.qtyCol) && h.includes(spec.amountCol);
    });
    if (hi < 0) continue;
    const h = aoa[hi].map(norm);
    const iName = h.indexOf(spec.nameCol), iQty = h.indexOf(spec.qtyCol), iAmt = h.indexOf(spec.amountCol);
    const iCode = h.indexOf("category");
    const iDesc = h.indexOf("description"); // stock ledger: the full name ("Category Description" is cut at ~21 chars)

    const rows = [];
    let grandTotal = null;
    for (let r = hi + 1; r < aoa.length; r++) {
      const row = aoa[r] || [];
      if (row.every(blank)) continue;                                   // blank spacer row
      if (row.some(isGrandTotal)) {                                     // the report's own total row
        grandTotal = { qty: toNumber(row[iQty]), amount: toNumber(row[iAmt]), excelRow: r + 1 };
        continue;
      }
      const name = blank(row[iName]) ? "" : String(row[iName]).trim();
      const code = iCode >= 0 && !blank(row[iCode]) ? String(row[iCode]).trim() : "";
      if (!name && !code) continue;                                     // e.g. the receipt report's 2nd header row
      rows.push({
        code,
        name: name || code,
        fullName: iDesc >= 0 && iDesc !== iName && !blank(row[iDesc]) ? String(row[iDesc]).trim() : null,
        qty: toNumber(row[iQty]),
        amount: toNumber(row[iAmt]),
        excelRow: r + 1,
      });
    }

    const sum = (k) => round2(rows.reduce((s, x) => s + (x[k] || 0), 0));
    const rowsTotal = { qty: sum("qty"), amount: sum("amount") };
    const totals = grandTotal
      ? { qty: grandTotal.qty ?? rowsTotal.qty, amount: grandTotal.amount ?? rowsTotal.amount, source: "grandTotal" }
      : { ...rowsTotal, source: "rows" };
    // Cross-check: the Excel Grand Total should equal the sum of the category rows.
    const diff = (a, b) => (a == null || b == null ? null : round2(a - b));
    const check = grandTotal
      ? { qty: diff(grandTotal.qty, rowsTotal.qty), amount: diff(grandTotal.amount, rowsTotal.amount) }
      : null;
    return {
      status: "ok",
      label: spec.label,
      columns: spec.columns,
      sheet: sheetName,
      headerRow: hi + 1,
      period: readPeriod(aoa),
      rows,
      count: rows.length,
      grandTotal,
      totals,
      rowsTotal,
      check,
      checkOk: !check || ((check.qty == null || Math.abs(check.qty) < 0.01) && (check.amount == null || Math.abs(check.amount) < 0.01)),
    };
  }
  return { status: "error", message: `Couldn't find the "${spec.columns.join(" · ")}" header row in this file.` };
}

// ---------------------------------------------------------------------------
// Loader (cached): only re-reads a file when it changed
// ---------------------------------------------------------------------------

export function createAccStoreLoader(rootDir) {
  let datesCache = { at: 0, list: null, error: null };
  const parsed = new Map(); // full path -> { sig, result }

  async function dates({ fresh = false } = {}) {
    if (fresh || Date.now() - datesCache.at > DATES_TTL_MS) {
      try {
        datesCache = { at: Date.now(), list: await listReportDates(rootDir), error: null };
      } catch (e) {
        datesCache = { at: Date.now(), list: null, error: e };
      }
    }
    if (datesCache.error) {
      return { found: false, folder: rootDir, error: `Can't open the ACC STORE REPORT folder: ${rootDir}` };
    }
    const list = datesCache.list;
    if (!list.length) return { found: false, folder: rootDir, error: `No DD-MM-YYYY date folders in ${rootDir} yet.` };
    return {
      found: true, folder: rootDir, latest: list[0].date,
      dates: list.map(({ date, key, label, long }) => ({ date, key, label, long })),
    };
  }

  async function readOne(type, file) {
    if (!file) {
      return { status: "missing", message: `No ${SPECS[type].label} file in this day's folder.` };
    }
    const sig = `${file.mtimeMs}|${file.size}`;
    const hit = parsed.get(file.full);
    if (hit && hit.sig === sig) return hit.result;
    let result;
    try {
      result = parseReport(type, await fs.promises.readFile(file.full));
    } catch (e) {
      result = { status: "error", message: `Couldn't read ${file.name}: ${e.message}` };
    }
    result = { ...result, fileName: file.name, file: file.rel, mtimeMs: file.mtimeMs };
    if (result.status === "ok") parsed.set(file.full, { sig, result }); // retry failures next time
    return result;
  }

  // All three reports of one day. `date` must be one of the listed folders (no other paths).
  async function report(date, { fresh = false } = {}) {
    const list = await dates({ fresh });
    if (!list.found) return { ...list, status: 404 };
    const day = datesCache.list.find((d) => d.date === date);
    if (!day) return { found: false, status: 404, error: `No report folder for ${date}.` };
    const files = await findDayReports(day.dir);
    const reports = {};
    for (const type of REPORT_KEYS) {
      reports[type] = await readOne(type, files[type]);
      if (reports[type].status === "ok" && reports[type].period && reports[type].period.to !== date) {
        reports[type].periodWarning = `This file's own date (${reports[type].period.text.replace(/^date\s*:\s*/i, "")}) doesn't match the folder date ${date}.`;
      }
    }
    return {
      found: true, folder: rootDir, dayFolder: day.dir, date: day.date, label: day.label, long: day.long,
      latest: list.latest, loadedAt: new Date().toISOString(), reports,
    };
  }

  return { dates, report };
}

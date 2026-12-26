// Parent Wise — finds and reads the daily Parent Wise Inventory reports (server side only).
//
// WHERE: \\192.168.2.20\Automation\Auto_Report\Inventory_Parent_Wise (the office PC's
//   V:\Auto_Report\Inventory_Parent_Wise), one file per day, e.g. "InventoryParentwise26 Dec 2026.xlsx".
//   Files directly in the folder or one sub-folder down (e.g. a month archive folder) count.
//   Override with the PARENT_WISE_FOLDER env var or "parentWiseFolder" in jemmy.config.json.
//   The report day comes from the FILE NAME; the date inside the sheet is only cross-checked.
//   If two files are for the same day, the most recently saved one is used.
//
// WHAT: only the "Summary" sheet is read (Parent Dept Sequence · Parent Dept · Sum of Pcs ·
//   Sum of Gold Pure Wt · …). Its columns are kept exactly as the report has them — some days the
//   Summary has no "Sum of Dia Wt" / "Sum of LGD Wt" columns, and then they simply aren't shown.
//   The "Grand Total" row is the report's own total; the parent rows are summed only to check it.
//   The other sheets (Details, AdvanceExport) are never read or sent anywhere.
//
// SAFETY: the report files are only ever read, never changed. A file saved less than
// SETTLE_MS ago is treated as still being written and is left alone until it settles (a day that is
// being re-saved keeps showing its previous copy meanwhile); a file that can't be read as a Parent
// Wise report is listed as invalid and never shown as the latest.
import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";

export const DEFAULT_PARENT_WISE_FOLDER = "\\\\192.168.2.20\\Automation\\Auto_Report\\Inventory_Parent_Wise";

// "InventoryParentwise26 Dec 2026.xlsx" (the usual name), also "… 26 December 2026", "… 26-12-2026",
// "… 26.12.2026" and a copy number such as "… 26 Dec 2026 (1).xlsx".
const FILE_RE = /^inventory\s*parent\s*wise[\s._-]*(\d{1,2})(?:[\s._-]*([a-z]{3,9})[\s._-]*|[\s._-]+(\d{1,2})[\s._-]+)(\d{4})(?:\s*\(\d+\))?\s*\.(xlsx|xlsm|xls)$/i;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const LIST_TTL_MS = 15_000;  // re-list the folder at most this often
export const SETTLE_MS = Number(process.env.PARENT_WISE_SETTLE_MS || 30_000); // "still being written" window

// ---------------------------------------------------------------------------
// Folder & file names
// ---------------------------------------------------------------------------

export function resolveParentWiseDir(projectRoot) {
  const fromEnv = process.env.PARENT_WISE_FOLDER && process.env.PARENT_WISE_FOLDER.trim();
  if (fromEnv) return path.isAbsolute(fromEnv) ? fromEnv : path.join(projectRoot, fromEnv);
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(projectRoot, "jemmy.config.json"), "utf8"));
    const fromCfg = cfg.parentWiseFolder && String(cfg.parentWiseFolder).trim();
    if (fromCfg) return path.isAbsolute(fromCfg) ? fromCfg : path.join(projectRoot, fromCfg);
  } catch { /* fall back to the default share */ }
  return DEFAULT_PARENT_WISE_FOLDER;
}

const pad2 = (n) => String(n).padStart(2, "0");

// (y, m, d) -> { date: "26-12-2026", key: 20261226, label: "26 Dec 2026", long: "26 December 2026" },
// or null when it isn't a real calendar date.
function dayInfo(y, m, d) {
  const check = new Date(y, m - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== m - 1 || check.getDate() !== d) return null;
  return { date: `${pad2(d)}-${pad2(m)}-${y}`, key: y * 10000 + m * 100 + d, label: `${pad2(d)} ${MONTHS[m - 1]} ${y}`, long: `${d} ${MONTHS_LONG[m - 1]} ${y}` };
}

// "InventoryParentwise26 Dec 2026.xlsx" -> dayInfo, or null when the name isn't a dated report.
export function parseReportFileName(name) {
  const m = FILE_RE.exec(String(name).trim());
  if (!m) return null;
  const month = m[2] ? MONTHS.findIndex((x) => x.toLowerCase() === m[2].slice(0, 3).toLowerCase()) + 1 : Number(m[3]);
  if (month < 1 || month > 12) return null;
  return dayInfo(Number(m[4]), month, Number(m[1]));
}

async function readDirSafe(dir) {
  try { return await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return []; }
}

// Every dated report file, one per day (newest save wins), newest day first. Files saved less than
// SETTLE_MS ago go to `pending` instead. Throws when the folder itself can't be opened.
export async function listReportFiles(root, now = Date.now()) {
  const top = await fs.promises.readdir(root, { withFileTypes: true });
  const candidates = [];
  const collect = async (dir, entries) => {
    for (const e of entries) {
      if (!e.isFile() || e.name.startsWith("~$")) continue;
      const day = parseReportFileName(e.name);
      if (!day) continue;
      const full = path.join(dir, e.name);
      try {
        const st = await fs.promises.stat(full);
        candidates.push({ ...day, name: e.name, full, mtimeMs: st.mtimeMs, size: st.size });
      } catch { /* removed or renamed while listing */ }
    }
  };
  await collect(root, top);
  for (const e of top) if (e.isDirectory()) await collect(path.join(root, e.name), await readDirSafe(path.join(root, e.name)));

  const byDay = new Map();
  const pending = [];
  for (const f of candidates) {
    if (f.size === 0 || now - f.mtimeMs < SETTLE_MS) { pending.push(f); continue; }
    const prev = byDay.get(f.date);
    if (!prev || f.mtimeMs > prev.mtimeMs) byDay.set(f.date, f);
  }
  return { files: [...byDay.values()].sort((a, b) => b.key - a.key), pending };
}

// ---------------------------------------------------------------------------
// Parsing the Summary sheet
// ---------------------------------------------------------------------------

const norm = (v) => String(v ?? "").replace(/\s+/g, " ").trim().toLowerCase();
const blank = (v) => v == null || (typeof v === "string" && v.trim() === "");
const isGrandTotal = (v) => typeof v === "string" && /^\s*grand\s*total\s*$/i.test(v);
const round6 = (n) => Math.round(n * 1e6) / 1e6; // drops float noise like 408.31600000000003

// Numbers, or numeric text like "1,234.50" / "(12.5)". Blank or text -> null.
export function toNumber(v) {
  if (typeof v === "number") return Number.isFinite(v) ? round6(v) : null;
  if (blank(v)) return null;
  let s = String(v).replace(/[,\s]/g, "");
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  if (!/^[-+]?\d*\.?\d+(e[-+]?\d+)?$/i.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? round6(neg ? -n : n) : null;
}

// The report date written above the table (an Excel date), as dayInfo — or null.
// Excel dates are day numbers counted from 30 Dec 1899 (1900 date system); the time part is ignored.
function sheetDate(aoa, headerIndex) {
  for (const row of aoa.slice(0, headerIndex)) {
    for (const c of row || []) {
      if (typeof c === "number" && c > 36526 && c < 73051) { // 2000 … 2099
        const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(c) * 86_400_000);
        return dayInfo(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      }
      if (c instanceof Date && !Number.isNaN(c.getTime())) return dayInfo(c.getFullYear(), c.getMonth() + 1, c.getDate());
    }
  }
  return null;
}

// A workbook -> { status: "ok", sheet, columns, kinds, rows, total, ... } or { status: "error", message }.
//   columns: the Summary's own header names, in the report's order
//   kinds:   "seq" (Parent Dept Sequence) · "label" (Parent Dept) · "measure" (every Sum of … column)
//   rows:    one array per parent, aligned with columns (numbers for the measures)
//   total:   the report's Grand Total row, aligned with columns (null when the file has none)
export function parseParentWiseWorkbook(buffer) {
  let wb;
  try {
    wb = XLSX.read(buffer, { type: "buffer", cellHTML: false, cellText: false });
  } catch (e) {
    return { status: "error", message: `The file couldn't be read as Excel (${e.message}).` };
  }
  const sheet = wb.SheetNames.find((n) => /^\s*summary\s*$/i.test(n)) || wb.SheetNames.find((n) => /summary/i.test(n));
  if (!sheet) return { status: "error", message: 'This file has no "Summary" sheet.' };
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sheet], { header: 1, defval: null, raw: true, blankrows: true });

  const hi = aoa.slice(0, 15).findIndex((r) => {
    const h = (r || []).map(norm);
    return h.includes("parent dept") && h.some((x) => x.startsWith("sum of"));
  });
  if (hi < 0) return { status: "error", message: 'Couldn\'t find the "Parent Dept · Sum of …" header row in the Summary sheet.' };

  const header = aoa[hi] || [];
  const cols = [];
  header.forEach((h, i) => { if (!blank(h)) cols.push({ i, name: String(h).replace(/\s+/g, " ").trim() }); });
  const kinds = cols.map((c) => {
    const n = norm(c.name);
    if (n === "parent dept") return "label";
    if (n === "parent dept sequence") return "seq";
    return "measure";
  });
  const labelAt = kinds.indexOf("label");

  const rows = [];
  let total = null;
  for (let r = hi + 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    if (row.every(blank)) continue;
    if (row.some(isGrandTotal)) {
      total = cols.map((c, k) => (kinds[k] === "measure" ? toNumber(row[c.i]) : kinds[k] === "label" ? "Grand Total" : null));
      continue;
    }
    const label = row[cols[labelAt].i];
    if (blank(label)) continue;
    rows.push(cols.map((c, k) => {
      const v = row[c.i];
      if (kinds[k] === "label") return String(v).replace(/\s+/g, " ").trim();
      if (kinds[k] === "seq") return typeof v === "number" ? v : blank(v) ? null : String(v).trim();
      return toNumber(v);
    }));
  }
  if (!rows.length) return { status: "error", message: "The Summary sheet has no Parent Dept rows." };

  // Cross-check: the Grand Total should equal the sum of the parent rows.
  const mismatches = [];
  if (total) {
    kinds.forEach((kind, k) => {
      if (kind !== "measure" || total[k] == null) return;
      const sum = rows.reduce((s, x) => s + (x[k] || 0), 0);
      if (Math.abs(sum - total[k]) > 0.005) mismatches.push({ column: cols[k].name, total: total[k], rows: round6(sum) });
    });
  }

  return {
    status: "ok",
    sheet,
    headerRow: hi + 1,
    columns: cols.map((c) => c.name),
    kinds,
    rows,
    total,
    count: rows.length,
    sheetDate: sheetDate(aoa, hi),
    mismatches,
  };
}

// ---------------------------------------------------------------------------
// Loader (cached): only re-reads a file when it changed
// ---------------------------------------------------------------------------

const sigOf = (file) => `${file.mtimeMs}|${file.size}`;

export function createParentWiseLoader(rootDir) {
  let listCache = { at: 0, files: null, pending: [], error: null };
  const parsed = new Map(); // full path -> { sig, result }
  const lastGood = new Map(); // date -> the last settled file of that day that read correctly

  async function listing(fresh) {
    if (fresh || Date.now() - listCache.at > LIST_TTL_MS) {
      try {
        const { files, pending } = await listReportFiles(rootDir);
        // A day whose only file is being saved again right now (someone re-saved the report) keeps
        // showing its last good copy until the new save settles, instead of disappearing for a minute.
        const listed = new Set(files.map((f) => f.date));
        for (const p of pending) {
          const keep = lastGood.get(p.date);
          const hit = keep && parsed.get(keep.full);
          if (listed.has(p.date) || !hit || hit.sig !== sigOf(keep) || hit.result.status !== "ok") continue;
          files.push({ ...keep, resaving: true });
          listed.add(p.date);
        }
        files.sort((a, b) => b.key - a.key);
        listCache = { at: Date.now(), files, pending, error: null };
      } catch (e) {
        listCache = { at: Date.now(), files: null, pending: [], error: e };
      }
    }
    return listCache;
  }

  async function readOne(file) {
    if (file.resaving) return parsed.get(file.full).result; // the copy from before the new save
    const sig = sigOf(file);
    const hit = parsed.get(file.full);
    if (hit && hit.sig === sig) return hit.result;
    let result;
    try {
      result = parseParentWiseWorkbook(await fs.promises.readFile(file.full));
    } catch (e) {
      result = { status: "error", message: `Couldn't read the file (${e.code || e.message}).`, retry: true };
    }
    // A locked / half-copied file is tried again next time; a real format problem is remembered.
    if (!result.retry) parsed.set(file.full, { sig, result });
    if (result.status === "ok") lastGood.set(file.date, file);
    return result;
  }

  // { found, folder, latest, dates: [{ date, key, label, long, invalid? }], pending }
  async function dates({ fresh = false } = {}) {
    const l = await listing(fresh);
    if (l.error) return { found: false, folder: rootDir, error: `Can't open the Parent Wise report folder: ${rootDir}` };
    if (!l.files.length) {
      return {
        found: false, folder: rootDir,
        error: l.pending.length ? "A new Parent Wise report is still being written; it will show in a minute."
          : `No "InventoryParentwise <date>.xlsx" report in ${rootDir} yet.`,
      };
    }
    // The newest day whose report reads correctly is the latest (usually simply the newest file).
    let latest = null;
    const invalid = new Set();
    for (const f of l.files) {
      const r = await readOne(f);
      if (r.status === "ok") { latest = f.date; break; }
      invalid.add(f.date);
    }
    if (!latest) return { found: false, folder: rootDir, error: "None of the Parent Wise report files could be read." };
    return {
      found: true, folder: rootDir, latest,
      dates: l.files.map(({ date, key, label, long }) => ({ date, key, label, long, ...(invalid.has(date) ? { invalid: true } : {}) })),
      pending: l.pending.map((f) => f.name),
      pendingDates: [...new Set(l.pending.map((f) => f.date))],
    };
  }

  // One day's Summary. `date` must be one of the listed days (no other paths are ever opened).
  async function report(date, { fresh = false } = {}) {
    const l = await listing(fresh);
    if (l.error) return { found: false, status: 503, error: `Can't open the Parent Wise report folder: ${rootDir}` };
    const file = (l.files || []).find((f) => f.date === date);
    if (!file) return { found: false, status: 404, error: `No Parent Wise report for ${date}.` };
    const summary = await readOne(file);
    const base = { date: file.date, label: file.label, long: file.long, fileName: file.name, mtimeMs: file.mtimeMs };
    if (summary.status !== "ok") return { ...base, found: false, status: 422, error: `${file.name}: ${summary.message}` };
    const dateWarning = summary.sheetDate && summary.sheetDate.date !== file.date
      ? `The date inside the report (${summary.sheetDate.long}) doesn't match the date in its file name (${file.long}).` : null;
    return { ...base, found: true, folder: rootDir, loadedAt: new Date().toISOString(), summary, dateWarning };
  }

  return { dates, report };
}

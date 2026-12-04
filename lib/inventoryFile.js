// Diamond & LGD Inventory — reads the daily "DIA & LGD STOCK SUMMARY dd.mm.yyyy.xlsx" report.
//
// WHERE (one folder per day, written by the nightly auto-report):
//   \\192.168.2.20\stk\PRAMOD\DAILY REPORT 26-27\Auto_Report\03.12.2026\With Value\DIA & LGD STOCK SUMMARY 03.12.2026.xlsx
// Older days get moved into month folders ("NOV 26\30.11.2026\With Value\..."), which are
// searched too. The newest dated folder that actually contains the file wins (some days'
// "With Value" folder is empty). Change the location with the INVENTORY_DATA_FOLDER env var
// or "inventoryFolder" in jemmy.config.json (e.g. when the year folder becomes "DAILY REPORT 27-28").
//
// WHAT: the SUMMARY sheet's number cells are empty in the export, so every figure is rebuilt
// from the report's own detail sheets, matching the summary layout row for row:
//   WIP In Bag studded Dia / LGD Stock  <- "Dia In bag" / "LGD In bag"       (sum of Weight; Value = Weight x Rate)
//   WIP Loose Dia / LGD Stock           <- "Dia Loose Stk" / "LGD Loose Stk" (same)
//   Advance Export Dia / LGD            <- "Advance Export": DiamondWt / DiamondCost, LGDWt / LGDCost
//                                          (invoice rows only; the sheet's own totals row is skipped)
//   IUT unit stock                      <- the "IUT Unit Stk" block on SUMMARY (weight per unit)
// If a future export fills the Value column, the filled value is used instead of Weight x Rate.
import fs from "node:fs";
import path from "node:path";
import * as XLSX from "xlsx";
import { getSessionUser } from "./userAuth.js";

export const DEFAULT_INVENTORY_FOLDER = "\\\\192.168.2.20\\stk\\PRAMOD\\DAILY REPORT 26-27\\Auto_Report";

const DATE_DIR_RE = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/;
const SUMMARY_FILE_RE = /^dia\s*&\s*lgd\s+stock\s+summary\b.*\.xls[xm]?$/i;
const SCAN_TTL_MS = 30_000;   // re-list the share at most this often
const MAX_DATE_FOLDERS = 60;  // newest-first; how far back to look for a day that has the file
const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// ---------------------------------------------------------------------------
// Locating the newest report
// ---------------------------------------------------------------------------

export function resolveInventoryDir(projectRoot) {
  const fromEnv = process.env.INVENTORY_DATA_FOLDER && process.env.INVENTORY_DATA_FOLDER.trim();
  if (fromEnv) return fromEnv;
  try {
    const cfg = JSON.parse(fs.readFileSync(path.join(projectRoot, "jemmy.config.json"), "utf8"));
    const fromCfg = cfg.inventoryFolder && String(cfg.inventoryFolder).trim();
    if (fromCfg) return path.isAbsolute(fromCfg) ? fromCfg : path.join(projectRoot, fromCfg);
  } catch { /* fall back to the default share */ }
  return DEFAULT_INVENTORY_FOLDER;
}

// "03.12.2026" -> 20261203 (comparable), or null.
function dateKeyOf(name) {
  const m = DATE_DIR_RE.exec(String(name).trim());
  if (!m) return null;
  const d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return y * 10000 + mo * 100 + d;
}

// 20261203 -> "03 Dec 2026"
export function formatDateKey(key) {
  if (!key) return null;
  const y = Math.floor(key / 10000), mo = Math.floor(key / 100) % 100, d = key % 100;
  return `${String(d).padStart(2, "0")} ${MONTHS[mo - 1]} ${y}`;
}

async function readDirSafe(dir) {
  try { return await fs.promises.readdir(dir, { withFileTypes: true }); } catch { return []; }
}

// Dated day folders directly under the root plus one level inside the month archive folders,
// newest first.
async function listDateFolders(root) {
  const top = await fs.promises.readdir(root, { withFileTypes: true }); // throws if the share is unreachable
  const found = [];
  const archives = [];
  for (const e of top) {
    if (!e.isDirectory()) continue;
    const key = dateKeyOf(e.name);
    if (key) found.push({ key, name: e.name, dir: path.join(root, e.name) });
    else archives.push(path.join(root, e.name));
  }
  const nested = await Promise.all(archives.map(readDirSafe));
  nested.forEach((entries, i) => entries.forEach((e) => {
    const key = e.isDirectory() && dateKeyOf(e.name);
    if (key) found.push({ key, name: e.name, dir: path.join(archives[i], e.name) });
  }));
  return found.sort((a, b) => b.key - a.key);
}

// The summary file inside one day folder: its "With Value" subfolder first, then the folder itself.
async function findSummaryIn(dayDir) {
  const entries = await readDirSafe(dayDir);
  const valueDir = entries.find((e) => e.isDirectory() && /^with\s*value$/i.test(e.name.trim()));
  const places = valueDir ? [path.join(dayDir, valueDir.name), dayDir] : [dayDir];
  for (const dir of places) {
    const list = dir === dayDir ? entries : await readDirSafe(dir);
    const files = list.filter((e) => e.isFile() && !e.name.startsWith("~$") && SUMMARY_FILE_RE.test(e.name));
    if (!files.length) continue;
    const stats = await Promise.all(files.map(async (e) => {
      const full = path.join(dir, e.name);
      const st = await fs.promises.stat(full);
      return { name: e.name, full, mtimeMs: st.mtimeMs, size: st.size };
    }));
    return stats.sort((a, b) => b.mtimeMs - a.mtimeMs)[0];
  }
  return null;
}

export async function findLatestInventoryFile(root) {
  const days = await listDateFolders(root);
  for (const day of days.slice(0, MAX_DATE_FOLDERS)) {
    const file = await findSummaryIn(day.dir);
    if (file) return { ...file, dateKey: day.key, folderName: day.name };
  }
  return null;
}

// ---------------------------------------------------------------------------
// Parsing the workbook
// ---------------------------------------------------------------------------

const norm = (v) => String(v ?? "").trim().replace(/\s+/g, " ").toLowerCase();
const blank = (v) => v == null || (typeof v === "string" && v.trim() === "");
const num = (v) => {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (typeof v === "string") { const n = Number(v.replace(/[$,\s]/g, "")); return Number.isFinite(n) ? n : 0; }
  return 0;
};
const isTotalRow = (r) => r.some((c) => typeof c === "string" && /^(grand\s+)?total\b/i.test(c.trim()));
const rowsOf = (ws) => XLSX.utils.sheet_to_json(ws, { header: 1, defval: null, raw: true, blankrows: false });

function findSheet(wb, re) {
  const name = wb.SheetNames.find((n) => re.test(norm(n)));
  return name ? wb.Sheets[name] : null;
}

function headerIndex(rows, required) {
  for (let i = 0; i < Math.min(rows.length, 20); i++) {
    const h = (rows[i] || []).map(norm);
    if (required.every((k) => h.includes(k))) return i;
  }
  return -1;
}

// One stone-detail sheet -> { weight, value, lines }.
function sumStoneSheet(ws) {
  const out = { weight: 0, value: 0, lines: 0 };
  if (!ws) return out;
  const rows = rowsOf(ws);
  const hi = headerIndex(rows, ["weight", "rate"]);
  if (hi < 0) return out;
  const h = rows[hi].map(norm);
  const iW = h.indexOf("weight"), iR = h.indexOf("rate"), iV = h.indexOf("value");
  const iId = ["dept", "department", "type", "code"].map((k) => h.indexOf(k)).find((i) => i >= 0) ?? -1;
  for (const r of rows.slice(hi + 1)) {
    if (!r || isTotalRow(r) || (iId >= 0 && blank(r[iId]))) continue; // skip subtotal / total lines
    const w = num(r[iW]);
    out.weight += w;
    out.value += iV >= 0 && !blank(r[iV]) ? num(r[iV]) : w * num(r[iR]);
    out.lines += 1;
  }
  return out;
}

// "Advance Export" sheet -> per-stone { weight, value, lines }.
function sumAdvanceExport(ws) {
  const out = { diamond: { weight: 0, value: 0, lines: 0 }, lgd: { weight: 0, value: 0, lines: 0 } };
  if (!ws) return out;
  const rows = rowsOf(ws);
  const hi = headerIndex(rows, ["diamondwt", "lgdwt"]);
  if (hi < 0) return out;
  const h = rows[hi].map(norm);
  const at = (k) => h.indexOf(k);
  const ids = ["invoice no", "invoice number", "invdt"].map(at).filter((i) => i >= 0);
  const cols = { diamond: [at("diamondwt"), at("diamondcost")], lgd: [at("lgdwt"), at("lgdcost")] };
  for (const r of rows.slice(hi + 1)) {
    if (!r || isTotalRow(r)) continue;
    if (ids.length && ids.every((i) => blank(r[i]))) continue; // the sheet's own totals row has no invoice
    for (const stone of ["diamond", "lgd"]) {
      const [iWt, iVal] = cols[stone];
      const w = num(r[iWt]), v = num(r[iVal]);
      if (!w && !v) continue;
      out[stone].weight += w; out[stone].value += v; out[stone].lines += 1;
    }
  }
  return out;
}

// SUMMARY sheet "IUT Unit Stk" block: Diamond units on the left, LGD units on the right.
function readIutUnits(ws) {
  if (!ws) return [];
  const rows = rowsOf(ws);
  const hi = rows.findIndex((r) => (r || []).some((c) => norm(c) === "unit code"));
  if (hi < 0) return [];
  const h = rows[hi].map(norm);
  const units = new Map();
  h.forEach((label, start) => {
    if (label !== "unit code") return;
    let iName = -1, iWt = -1;
    for (let j = start + 1; j < h.length && h[j] !== "unit code"; j++) {
      if (iName < 0 && h[j].includes("name")) iName = j;
      if (iWt < 0 && /\bwt\b|weight/.test(h[j])) iWt = j;
    }
    if (iWt < 0) return;
    const stone = h[iWt].includes("lgd") ? "lgd" : "diamond";
    for (const r of rows.slice(hi + 1)) {
      const code = r && r[start];
      if (blank(code) || /total/i.test(String(code))) break; // block ends at its Total row
      const key = norm(code);
      const u = units.get(key) || { code: String(code).trim(), name: "", diamond: 0, lgd: 0 };
      if (!u.name && iName >= 0 && !blank(r[iName])) u.name = String(r[iName]).trim();
      u[stone] += num(r[iWt]);
      units.set(key, u);
    }
  });
  return [...units.values()];
}

const SHEETS = {
  summary: /^summary/,
  diaBag: /^dia(mond)?\s*in\s*bag/,
  lgdBag: /^lgd\s*in\s*bag/,
  diaLoose: /^dia(mond)?\s*loose/,
  lgdLoose: /^lgd\s*loose/,
  advanceExport: /^adv(ance)?\s*export/,
};

export function parseInventoryWorkbook(buffer) {
  const wb = XLSX.read(buffer, { type: "buffer", cellText: false, cellHTML: false });
  const ws = {};
  const missing = [];
  for (const [key, re] of Object.entries(SHEETS)) {
    ws[key] = findSheet(wb, re);
    if (!ws[key]) missing.push(key);
  }
  const titleRow = ws.summary ? rowsOf(ws.summary).slice(0, 6).flat().find((c) => typeof c === "string" && /inventory report/i.test(c)) : null;
  const ae = sumAdvanceExport(ws.advanceExport);
  return {
    source: "excel",
    reportTitle: titleRow ? titleRow.trim() : null,
    diamond: { wipBagStudded: sumStoneSheet(ws.diaBag), wipLoose: sumStoneSheet(ws.diaLoose), advanceExport: ae.diamond },
    lgd: { wipBagStudded: sumStoneSheet(ws.lgdBag), wipLoose: sumStoneSheet(ws.lgdLoose), advanceExport: ae.lgd },
    iut: readIutUnits(ws.summary),
    missingSheets: missing,
  };
}

// ---------------------------------------------------------------------------
// Loader (cached) + HTTP handler
// ---------------------------------------------------------------------------

// Returns load(): the newest report as a JSON-ready payload. The share is re-listed at most
// every SCAN_TTL_MS and the workbook is only re-parsed when the file itself changes.
export function createInventoryLoader(rootDir) {
  let scan = { at: 0, file: null, error: null };
  let parsed = null; // { sig, payload }
  let inflight = null;

  async function run() {
    if (Date.now() - scan.at > SCAN_TTL_MS) {
      try {
        scan = { at: Date.now(), file: await findLatestInventoryFile(rootDir), error: null };
      } catch (e) {
        scan = { at: Date.now(), file: null, error: e };
      }
    }
    if (scan.error) {
      return parsed
        ? { ...parsed.payload, stale: true, warning: `Can't reach the report folder right now; showing the last report loaded.` }
        : { found: false, folder: rootDir, error: `Can't open the report folder from this server: ${rootDir}` };
    }
    const file = scan.file;
    if (!file) return { found: false, folder: rootDir, error: `No "DIA & LGD STOCK SUMMARY" file found in ${rootDir}` };

    const sig = `${file.full}|${file.mtimeMs}|${file.size}`;
    if (parsed && parsed.sig === sig) return parsed.payload;
    try {
      const data = parseInventoryWorkbook(await fs.promises.readFile(file.full));
      const payload = {
        found: true, folder: rootDir, fileName: file.name, filePath: file.full,
        reportDate: formatDateKey(file.dateKey), mtimeMs: file.mtimeMs, data,
      };
      parsed = { sig, payload };
      return payload;
    } catch (e) {
      // e.g. the nightly job is still writing the file — keep serving the previous report.
      return parsed
        ? { ...parsed.payload, stale: true, warning: `Couldn't read ${file.name} yet; showing the previous report.` }
        : { found: false, folder: rootDir, error: `Couldn't read ${file.name}: ${e.message}` };
    }
  }

  return function load() {
    if (!inflight) inflight = run().finally(() => { inflight = null; });
    return inflight;
  };
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

// GET /api/inventory/summary — signed-in users only, like the Excel endpoints.
export async function handleInventorySummary(req, res, load) {
  try {
    if (!(await getSessionUser(req))) return sendJson(res, 401, { found: false, error: "Not signed in" });
    const payload = await load();
    return sendJson(res, payload.found ? 200 : 404, payload);
  } catch (e) {
    console.error("Inventory report error:", e);
    return sendJson(res, 500, { found: false, error: "Unable to read the inventory report." });
  }
}

// Store Operation — the copy the website (Vercel) reads. The cloud can't open the office PC's
// "ACC STORE REPORT" folder, so the office PC's sync (scripts/sync-acc-store.mjs) uploads to the
// private Supabase bucket:
//   acc-store/index.json             { latest, dates: [{ date, key, label, long }],
//                                      days: { "DD-MM-YYYY": { hash, uploadedAt } }, syncedAt }
//   acc-store/days/DD-MM-YYYY.json   one day's three parsed reports — the figures only: no Excel
//                                      files, no paths from the PC
// and the website's /api/acc-store/* (api/acc-store/[action].js) reads them through
// createCloudAccStoreLoader(), which has the same dates() / report() shape as the office server's
// loader (lib/accStoreFile.js). Access rules are the same everywhere (lib/accStoreApi.js).
import crypto from "node:crypto";
import { createSupabaseClient, supabaseBucket } from "./inventoryApi.js";

export const ACC_CLOUD_INDEX = "acc-store/index.json";
export const accCloudDayPath = (date) => `acc-store/days/${date}.json`;
export const ACC_DISPLAY_ROOT = "ACC STORE REPORT"; // shown instead of the PC's real folder path
const CLOUD_CACHE_MS = 15_000;
const NOT_SYNCED = "The Store Operation reports haven't been uploaded from the office PC yet. They are uploaded automatically at the morning runs (7, 8 and 9 am), or with npm run sync:acc-store on the office PC.";

// Absolute paths (C:\..., \\server\share\...) that are left after the report folder itself was
// replaced -> just their last part (the file name).
const ABS_PATH = /(?:\b[A-Za-z]:|\\\\[^\\/'"\n]+)(?:[\\/][^\\/'"\n]+)+/g;

// The report folder's path in any text (e.g. an error message) -> "ACC STORE REPORT". The category
// rows are figures from the Excel cells and are left exactly as they are.
function scrubPaths(value, rootDir) {
  const variants = [...new Set([rootDir, rootDir.replace(/\\/g, "/"), rootDir.replace(/\//g, "\\")])].filter(Boolean);
  const text = (s) => variants
    .reduce((acc, p) => acc.split(p).join(ACC_DISPLAY_ROOT), s)
    .replace(ABS_PATH, (m) => m.split(/[\\/]/).pop());
  const walk = (v, key) => {
    if (key === "rows") return v;
    if (typeof v === "string") return text(v);
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return walk(value);
}

// One day as published: no PC paths, no per-request fields (loadedAt, latest, found).
export function toCloudDay(day, rootDir) {
  const { folder, dayFolder, loadedAt, latest, status, found, ...rest } = day;
  return { ...scrubPaths(rest, rootDir), folder: ACC_DISPLAY_ROOT, dayFolder: `${ACC_DISPLAY_ROOT}\\${day.date}` };
}

export const contentHash = (obj) => crypto.createHash("sha256").update(JSON.stringify(obj)).digest("hex").slice(0, 32);

// A JSON object from the bucket, or null when it isn't there (yet).
export async function downloadCloudJson(supabase, objectPath) {
  const { data, error } = await supabase.storage.from(supabaseBucket()).download(objectPath);
  if (error) {
    const missing = /not.?found|does not exist|404/i.test(`${error.message} ${error.statusCode || error.status || ""}`);
    if (missing) return null;
    throw new Error(error.message || "Supabase download failed");
  }
  return JSON.parse(await data.text());
}

export function createCloudAccStoreLoader() {
  let indexCache = null;      // { at, index }
  const dayCache = new Map(); // date -> { hash, payload }

  async function index({ fresh = false } = {}) {
    if (!fresh && indexCache && Date.now() - indexCache.at < CLOUD_CACHE_MS) return indexCache.index;
    const idx = await downloadCloudJson(createSupabaseClient(), ACC_CLOUD_INDEX);
    indexCache = { at: Date.now(), index: idx };
    return idx;
  }

  async function dates({ fresh = false } = {}) {
    const idx = await index({ fresh });
    if (!idx || !Array.isArray(idx.dates) || !idx.dates.length) return { found: false, folder: ACC_DISPLAY_ROOT, error: NOT_SYNCED };
    return { found: true, folder: ACC_DISPLAY_ROOT, latest: idx.latest, dates: idx.dates, syncedAt: idx.syncedAt || null };
  }

  // `date` must be one of the uploaded days (no other object paths).
  async function report(date, { fresh = false } = {}) {
    const idx = await index({ fresh });
    if (!idx || !Array.isArray(idx.dates)) return { found: false, status: 404, error: NOT_SYNCED };
    if (!idx.dates.some((d) => d.date === date)) return { found: false, status: 404, error: `No report folder for ${date}.` };
    const meta = (idx.days && idx.days[date]) || {};
    const hit = dayCache.get(date);
    let payload = hit && meta.hash && hit.hash === meta.hash ? hit.payload : null;
    if (!payload) {
      payload = await downloadCloudJson(createSupabaseClient(), accCloudDayPath(date));
      if (!payload) return { found: false, status: 404, error: `The ${date} report hasn't been uploaded from the office PC yet.` };
      dayCache.set(date, { hash: meta.hash, payload });
    }
    return { ...payload, found: true, latest: idx.latest, loadedAt: new Date().toISOString(), uploadedAt: meta.uploadedAt || null };
  }

  return { dates, report };
}

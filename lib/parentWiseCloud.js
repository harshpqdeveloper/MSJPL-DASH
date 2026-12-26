// Parent Wise — the copy the website (Vercel) reads. The cloud can't open the office share, so the
// office PC's sync (scripts/sync-parent-wise.mjs) uploads to the private Supabase bucket:
//   parent-wise/index.json             { latest, dates: [{ date, key, label, long }],
//                                        days: { "DD-MM-YYYY": { hash, uploadedAt } }, syncedAt }
//   parent-wise/days/DD-MM-YYYY.json   one day's Summary sheet — the figures only: no Excel file,
//                                        no other sheets, no paths from the PC
// and the website's /api/inventory/parent-wise-* reads them through createCloudParentWiseLoader(),
// which has the same dates() / report() shape as the office server's loader (lib/parentWiseFile.js).
import crypto from "node:crypto";
import { createSupabaseClient, supabaseBucket } from "./inventoryApi.js";

export const PW_CLOUD_INDEX = "parent-wise/index.json";
export const pwCloudDayPath = (date) => `parent-wise/days/${date}.json`;
export const PW_DISPLAY_ROOT = "Inventory_Parent_Wise"; // shown instead of the share's real path
const CLOUD_CACHE_MS = 15_000;
const NOT_SYNCED = "The Parent Wise reports haven't been uploaded from the office PC yet. A new report is uploaded within about a minute of being saved (scheduled task \"MSJPL Parent Wise Sync\"), or with npm run sync:parent-wise on the office PC.";

// One day as published: the Summary figures, the file name and its save time — nothing else.
export function toCloudDay(day) {
  const { date, label, long, fileName, mtimeMs, summary, dateWarning } = day;
  return { date, label, long, fileName, mtimeMs, summary, dateWarning: dateWarning || null, folder: PW_DISPLAY_ROOT };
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

export function createCloudParentWiseLoader() {
  let indexCache = null;      // { at, index }
  const dayCache = new Map(); // date -> { hash, payload }

  async function index({ fresh = false } = {}) {
    if (!fresh && indexCache && Date.now() - indexCache.at < CLOUD_CACHE_MS) return indexCache.index;
    const idx = await downloadCloudJson(createSupabaseClient(), PW_CLOUD_INDEX);
    indexCache = { at: Date.now(), index: idx };
    return idx;
  }

  async function dates({ fresh = false } = {}) {
    const idx = await index({ fresh });
    if (!idx || !Array.isArray(idx.dates) || !idx.dates.length) return { found: false, folder: PW_DISPLAY_ROOT, error: NOT_SYNCED };
    return { found: true, folder: PW_DISPLAY_ROOT, latest: idx.latest, dates: idx.dates, syncedAt: idx.syncedAt || null };
  }

  // `date` must be one of the uploaded days (no other object paths).
  async function report(date, { fresh = false } = {}) {
    const idx = await index({ fresh });
    if (!idx || !Array.isArray(idx.dates)) return { found: false, status: 404, error: NOT_SYNCED };
    if (!idx.dates.some((d) => d.date === date)) return { found: false, status: 404, error: `No Parent Wise report for ${date}.` };
    const meta = (idx.days && idx.days[date]) || {};
    const hit = dayCache.get(date);
    let payload = hit && meta.hash && hit.hash === meta.hash ? hit.payload : null;
    if (!payload) {
      payload = await downloadCloudJson(createSupabaseClient(), pwCloudDayPath(date));
      if (!payload) return { found: false, status: 404, error: `The ${date} Parent Wise report hasn't been uploaded from the office PC yet.` };
      dayCache.set(date, { hash: meta.hash, payload });
    }
    return { ...payload, found: true, loadedAt: new Date().toISOString(), uploadedAt: meta.uploadedAt || null };
  }

  return { dates, report };
}

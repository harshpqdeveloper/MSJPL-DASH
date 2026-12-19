// A/C Store Report sync — lets the website (Vercel) show the A/C Store Report.
//
// Reads ACC STORE REPORT/<DD-MM-YYYY>/ with the same code as the office server (lib/accStoreFile.js)
// and uploads each day's parsed figures — not the Excel files — to the private Supabase bucket
// (layout in lib/accStoreCloud.js). Only days whose figures changed are uploaded, and days whose
// folder was removed are removed from the website too.
//
//   npm run sync:acc-store            keep running; checks every minute
//   npm run sync:acc-store -- --once  check and upload once, then exit
// The morning AHK runs call it through scripts/inventory-sync-task.vbs (with the inventory sync).
// Uses SUPABASE_URL + SUPABASE_SECRET_KEY from .env (same as the Excel and inventory syncs).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveAccStoreDir, createAccStoreLoader } from "../lib/accStoreFile.js";
import { createSupabaseClient, supabaseBucket } from "../lib/inventoryApi.js";
import { ACC_CLOUD_INDEX, accCloudDayPath, toCloudDay, contentHash, downloadCloudJson } from "../lib/accStoreCloud.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try { process.loadEnvFile(path.join(projectRoot, ".env")); } catch { /* env may already be set */ }

const POLL_MS = Number(process.env.ACC_STORE_SYNC_POLL_MS || 60_000);
const ONCE = process.argv.includes("--once");

let supabase;
try {
  supabase = createSupabaseClient();
} catch {
  console.error("Missing SUPABASE_URL / SUPABASE_SECRET_KEY in .env — cannot sync. See README.md.");
  process.exit(1);
}

const rootDir = resolveAccStoreDir(projectRoot);
const bucket = supabaseBucket();
const loader = createAccStoreLoader(rootDir);
const stamp = () => new Date().toLocaleString("en-IN");
const upload = async (objectPath, obj) => {
  const { error } = await supabase.storage.from(bucket)
    .upload(objectPath, Buffer.from(JSON.stringify(obj)), { upsert: true, contentType: "application/json", cacheControl: "10" });
  if (error) throw new Error(`${objectPath}: ${error.message}`);
};

let busy = false;
async function syncOnce() {
  if (busy) return true;
  busy = true;
  try {
    const list = await loader.dates({ fresh: true });
    if (!list.found) { console.log(stamp(), list.error); return false; }

    const cloud = (await downloadCloudJson(supabase, ACC_CLOUD_INDEX)) || { days: {} };
    const days = {};
    let uploaded = 0;
    for (const d of list.dates) {
      const r = await loader.report(d.date);
      if (!r.found) { console.log(stamp(), `skipped ${d.date}: ${r.error}`); continue; }
      const payload = toCloudDay(r, rootDir);
      const hash = contentHash(payload);
      const prev = cloud.days && cloud.days[d.date];
      if (prev && prev.hash === hash) { days[d.date] = prev; continue; }
      await upload(accCloudDayPath(d.date), payload);
      days[d.date] = { hash, uploadedAt: new Date().toISOString() };
      uploaded++;
      const st = Object.entries(payload.reports).map(([k, x]) => `${k} ${x.status}`).join(", ");
      console.log(stamp(), `uploaded ${d.date} (${st})`);
    }

    const removed = Object.keys(cloud.days || {}).filter((date) => !days[date]);
    const indexChanged = uploaded > 0 || removed.length > 0 || cloud.latest !== list.latest
      || JSON.stringify(cloud.dates || []) !== JSON.stringify(list.dates);
    if (indexChanged) {
      await upload(ACC_CLOUD_INDEX, { latest: list.latest, dates: list.dates, days, syncedAt: new Date().toISOString() });
      if (removed.length) {
        await supabase.storage.from(bucket).remove(removed.map(accCloudDayPath)).catch(() => {});
        console.log(stamp(), `removed from the website (folder gone): ${removed.join(", ")}`);
      }
      console.log(stamp(), `website now has ${list.dates.length} day(s); newest ${list.latest}.`);
    } else {
      console.log(stamp(), `website already has all ${list.dates.length} A/C Store Report day(s); nothing to upload.`);
    }
    return true;
  } catch (e) {
    console.error(stamp(), "sync error:", e.message);
    return false;
  } finally {
    busy = false;
  }
}

console.log(`A/C Store Report sync
  reading  : ${rootDir}
  uploading: bucket "${bucket}" -> acc-store/`);

const ok = await syncOnce();
if (ONCE) {
  process.exitCode = ok ? 0 : 1; // no process.exit(): it trips a libuv assertion on Windows
} else {
  setInterval(syncOnce, POLL_MS);
  console.log(`Checking every ${Math.round(POLL_MS / 1000)}s. Leave this window open; press Ctrl+C to stop.`);
}

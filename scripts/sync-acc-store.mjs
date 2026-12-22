// A/C Store Report sync — lets the website (Vercel) show the A/C Store Report.
//
// Reads ACC STORE REPORT/<DD-MM-YYYY>/ with the same code as the office server (lib/accStoreFile.js)
// and uploads each day's parsed figures — not the Excel files — to the private Supabase bucket
// (layout in lib/accStoreCloud.js). Only days whose figures changed are uploaded, and days whose
// folder was removed are removed from the website too.
//
//   npm run sync:acc-store            keep running; checks every minute
//   npm run sync:acc-store -- --once  check and upload once, then exit
// On the office PC the Windows scheduled task "MSJPL ACC Store Sync" runs it with --once every
// minute (scripts/acc-store-sync-task.vbs; set up by install-acc-store-sync-task.bat), so a new
// day folder or a re-saved report reaches the website within about a minute.
// Last run: logs/acc-store-sync.log · every upload/removal: logs/acc-store-uploads.log
// Uses SUPABASE_URL + SUPABASE_SECRET_KEY from .env (same as the Excel and inventory syncs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveAccStoreDir, createAccStoreLoader } from "../lib/accStoreFile.js";
import { createSupabaseClient, supabaseBucket } from "../lib/inventoryApi.js";
import { ACC_CLOUD_INDEX, accCloudDayPath, toCloudDay, contentHash, downloadCloudJson } from "../lib/accStoreCloud.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try { process.loadEnvFile(path.join(projectRoot, ".env")); } catch { /* env may already be set */ }

const POLL_MS = Number(process.env.ACC_STORE_SYNC_POLL_MS || 60_000);
const ONCE = process.argv.includes("--once");
const ONCE_TIMEOUT_MS = Number(process.env.ACC_STORE_SYNC_TIMEOUT_MS || 120_000); // a hung network call must not block the next runs
const HISTORY_LOG = process.env.ACC_STORE_SYNC_HISTORY || path.join(projectRoot, "logs", "acc-store-uploads.log");
const LOCKED = /\b(EBUSY|EPERM|EACCES)\b/; // file still being copied / saved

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
// Uploads and removals also go to a running history (the last-run log is overwritten every minute).
function remember(lines) {
  if (!lines.length) return;
  try {
    fs.mkdirSync(path.dirname(HISTORY_LOG), { recursive: true });
    fs.appendFileSync(HISTORY_LOG, lines.map((l) => `${stamp()} ${l}\n`).join(""));
  } catch { /* the history is only a convenience */ }
}

let busy = false;
async function syncOnce() {
  if (busy) return true;
  busy = true;
  const history = [];
  try {
    const list = await loader.dates({ fresh: true });
    if (!list.found) { console.log(stamp(), list.error); return false; }

    const cloud = (await downloadCloudJson(supabase, ACC_CLOUD_INDEX)) || { days: {} };
    const days = {};
    let uploaded = 0;
    for (const d of list.dates) {
      const prev = cloud.days && cloud.days[d.date];
      const r = await loader.report(d.date);
      if (!r.found) {
        console.log(stamp(), `skipped ${d.date}: ${r.error}`);
        if (prev) days[d.date] = prev;
        continue;
      }
      const reps = Object.values(r.reports);
      // A brand-new day folder with no report in it yet: wait, so the website doesn't jump to an empty day.
      if (!prev && reps.every((x) => x.status === "missing")) {
        console.log(stamp(), `waiting for the report files in ${d.date} (folder is empty so far)`);
        continue;
      }
      // A file still being copied or saved: try again next run; the website keeps what it has.
      if (reps.some((x) => x.status === "error" && LOCKED.test(x.message || ""))) {
        console.log(stamp(), `${d.date}: a report file is still being copied or saved; will retry`);
        if (prev) days[d.date] = prev;
        continue;
      }
      const payload = toCloudDay(r, rootDir);
      const hash = contentHash(payload);
      if (prev && prev.hash === hash) { days[d.date] = prev; continue; }
      await upload(accCloudDayPath(d.date), payload);
      days[d.date] = { hash, uploadedAt: new Date().toISOString() };
      uploaded++;
      const st = Object.entries(payload.reports).map(([k, x]) => `${k} ${x.status}${x.fileName ? ` (${x.fileName})` : ""}`).join(", ");
      console.log(stamp(), `uploaded ${d.date}: ${st}`);
      history.push(`uploaded ${d.date}: ${st}`);
    }

    // The website lists only the days it actually has, newest first.
    const shown = list.dates.filter((d) => days[d.date]);
    if (!shown.length) { console.log(stamp(), "no report day ready to upload yet."); return true; }
    const latest = shown[0].date;
    const removed = Object.keys(cloud.days || {}).filter((date) => !days[date]);
    const indexChanged = uploaded > 0 || removed.length > 0 || cloud.latest !== latest
      || JSON.stringify(cloud.dates || []) !== JSON.stringify(shown);
    if (indexChanged) {
      await upload(ACC_CLOUD_INDEX, { latest, dates: shown, days, syncedAt: new Date().toISOString() });
      if (removed.length) {
        await supabase.storage.from(bucket).remove(removed.map(accCloudDayPath)).catch(() => {});
        console.log(stamp(), `removed from the website (folder gone): ${removed.join(", ")}`);
        history.push(`removed from the website (folder gone): ${removed.join(", ")}`);
      }
      console.log(stamp(), `website now has ${shown.length} day(s); newest ${latest}.`);
    } else {
      console.log(stamp(), `website already has all ${shown.length} A/C Store Report day(s); nothing to upload.`);
    }
    return true;
  } catch (e) {
    console.error(stamp(), "sync error:", e.message); // last-run log only (it retries every minute)
    return false;
  } finally {
    remember(history);
    busy = false;
  }
}

console.log(`A/C Store Report sync
  reading  : ${rootDir}
  uploading: bucket "${bucket}" -> acc-store/`);

if (ONCE) {
  setTimeout(() => {
    console.error(stamp(), `sync timed out after ${ONCE_TIMEOUT_MS / 1000}s; the next run tries again.`);
    process.exit(1);
  }, ONCE_TIMEOUT_MS).unref();
}
const ok = await syncOnce();
if (ONCE) {
  process.exitCode = ok ? 0 : 1; // no process.exit(): it trips a libuv assertion on Windows
} else {
  setInterval(syncOnce, POLL_MS);
  console.log(`Checking every ${Math.round(POLL_MS / 1000)}s. Leave this window open; press Ctrl+C to stop.`);
}

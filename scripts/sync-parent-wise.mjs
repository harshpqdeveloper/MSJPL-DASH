// Parent Wise sync — lets the website (Vercel) show the Parent Wise page.
//
// Reads the daily "InventoryParentwise <date>.xlsx" reports from the Auto_Report share with the same
// code as the office server (lib/parentWiseFile.js) and uploads each day's Summary figures — not the
// Excel files, not the other sheets — to the private Supabase bucket (layout in lib/parentWiseCloud.js).
// Only days whose figures changed are uploaded; a day whose file was removed is removed from the
// website too. A file still being written (saved < 30 s ago) or that can't be read is left for the
// next run, and the website keeps what it has (also a day whose report is being re-saved).
//
//   npm run sync:parent-wise            keep running; checks every minute
//   npm run sync:parent-wise -- --once  check and upload once, then exit
// On the office PC the Windows scheduled task "MSJPL Parent Wise Sync" runs it with --once every
// minute (scripts/parent-wise-sync-task.vbs; set up by install-parent-wise-sync-task.bat), so a new
// daily report reaches the website within about a minute.
// Last run: logs/parent-wise-sync.log · every upload/removal: logs/parent-wise-uploads.log
// Uses SUPABASE_URL + SUPABASE_SECRET_KEY from .env (same as the other syncs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveParentWiseDir, createParentWiseLoader } from "../lib/parentWiseFile.js";
import { createSupabaseClient, supabaseBucket } from "../lib/inventoryApi.js";
import { PW_CLOUD_INDEX, pwCloudDayPath, toCloudDay, contentHash, downloadCloudJson } from "../lib/parentWiseCloud.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
try { process.loadEnvFile(path.join(projectRoot, ".env")); } catch { /* env may already be set */ }

const POLL_MS = Number(process.env.PARENT_WISE_SYNC_POLL_MS || 60_000);
const ONCE = process.argv.includes("--once");
const ONCE_TIMEOUT_MS = Number(process.env.PARENT_WISE_SYNC_TIMEOUT_MS || 120_000); // a hung network call must not block the next runs
const HISTORY_LOG = process.env.PARENT_WISE_SYNC_HISTORY || path.join(projectRoot, "logs", "parent-wise-uploads.log");

let supabase;
try {
  supabase = createSupabaseClient();
} catch {
  console.error("Missing SUPABASE_URL / SUPABASE_SECRET_KEY in .env — cannot sync. See README.md.");
  process.exit(1);
}

const rootDir = resolveParentWiseDir(projectRoot);
const bucket = supabaseBucket();
const loader = createParentWiseLoader(rootDir);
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
    if (list.pending && list.pending.length) console.log(stamp(), `still being written, checked again next run: ${list.pending.join(", ")}`);
    if (!list.found) { console.log(stamp(), list.error); return false; }

    const cloud = (await downloadCloudJson(supabase, PW_CLOUD_INDEX)) || { days: {} };
    const days = {};
    let uploaded = 0;
    for (const d of list.dates) {
      const prev = cloud.days && cloud.days[d.date];
      const r = await loader.report(d.date);
      if (!r.found) {
        // Unreadable (e.g. locked or not a Parent Wise report): the website keeps its copy, if any.
        console.log(stamp(), `skipped ${d.date}: ${r.error}`);
        if (prev) days[d.date] = prev;
        continue;
      }
      const payload = toCloudDay(r);
      const hash = contentHash(payload);
      if (prev && prev.hash === hash) { days[d.date] = prev; continue; }
      await upload(pwCloudDayPath(d.date), payload);
      days[d.date] = { hash, uploadedAt: new Date().toISOString() };
      uploaded++;
      const line = `uploaded ${d.date}: ${r.fileName} (${r.summary.count} parents, ${r.summary.columns.length} columns)`;
      console.log(stamp(), line);
      history.push(line);
    }

    // A day whose file is being saved again right now keeps its website copy until the new save
    // settles (next run), so the website never drops today's report for a minute during a re-save.
    const listedDates = new Set(list.dates.map((d) => d.date));
    const keptWhileSaving = [];
    for (const date of list.pendingDates || []) {
      const prev = cloud.days && cloud.days[date];
      if (prev && !listedDates.has(date)) { days[date] = prev; keptWhileSaving.push(date); }
    }
    if (keptWhileSaving.length) console.log(stamp(), `kept on the website while being re-saved: ${keptWhileSaving.join(", ")}`);

    // The website lists only the days it actually has, newest first.
    const shownDays = [...list.dates.filter((d) => days[d.date]), ...(cloud.dates || []).filter((d) => keptWhileSaving.includes(d.date))]
      .sort((a, b) => b.key - a.key);
    const shown = shownDays.map(({ date, key, label, long }) => ({ date, key, label, long }));
    if (!shown.length) { console.log(stamp(), "no Parent Wise report ready to upload yet."); return true; }
    const latest = shown[0].date;
    const removed = Object.keys(cloud.days || {}).filter((date) => !days[date]);
    const indexChanged = uploaded > 0 || removed.length > 0 || cloud.latest !== latest
      || JSON.stringify(cloud.dates || []) !== JSON.stringify(shown);
    if (indexChanged) {
      await upload(PW_CLOUD_INDEX, { latest, dates: shown, days, syncedAt: new Date().toISOString() });
      if (removed.length) {
        await supabase.storage.from(bucket).remove(removed.map(pwCloudDayPath)).catch(() => {});
        console.log(stamp(), `removed from the website (file gone): ${removed.join(", ")}`);
        history.push(`removed from the website (file gone): ${removed.join(", ")}`);
      }
      console.log(stamp(), `website now has ${shown.length} Parent Wise report day(s); newest ${latest}.`);
    } else {
      console.log(stamp(), `website already has all ${shown.length} Parent Wise report day(s); nothing to upload.`);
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

console.log(`Parent Wise sync
  reading  : ${rootDir}
  uploading: bucket "${bucket}" -> parent-wise/`);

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

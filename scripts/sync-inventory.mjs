// Inventory Auto Sync — lets the Vercel dashboard show the Diamond & LGD Inventory page.
//
// The daily "DIA & LGD STOCK SUMMARY dd.mm.yyyy.xlsx" lives on the office share
// (\\192.168.2.20\...\Auto_Report), which the cloud can't reach. This program runs on an
// office PC that can: it reads the newest report (same code as the office server, see
// lib/inventoryFile.js) and uploads to the private Supabase bucket
//   <bucket>/inventory/latest.json   the computed totals the Vercel page shows
//   <bucket>/inventory/report.xlsx   the report file itself, for the "Download Excel" button
// The Vercel site reads them from there.
//
//   npm run sync:inventory            keep running; uploads whenever a new report appears
//   npm run sync:inventory -- --once  upload the newest report once, then exit
// On the office PC the Windows scheduled task "MSJPL Inventory Sync" runs it with --once every
// minute (scripts/inventory-sync-task.vbs, set up by install-inventory-sync-task.bat), so a new
// report reaches the website within about a minute of being saved. A check with no new report
// only lists the share (no download, no Excel parsing); the website's copy is re-checked hourly.
//
// Uses SUPABASE_URL + SUPABASE_SECRET_KEY from .env (same as the Excel Auto Sync).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveInventoryDir, createInventoryLoader, findLatestInventoryFile } from "../lib/inventoryFile.js";
import {
  createSupabaseClient, supabaseBucket, toCloudPayload, INVENTORY_STORAGE_PATH, cloudFileObject, contentTypeFor,
} from "../lib/inventoryApi.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// .env from the project folder, whatever folder this was started from (e.g. the scheduled task).
try { process.loadEnvFile(path.join(projectRoot, ".env")); } catch { /* env may already be set in the real environment */ }

const POLL_MS = Number(process.env.INVENTORY_SYNC_POLL_MS || 60_000);
const ONCE = process.argv.includes("--once");
const ONCE_TIMEOUT_MS = Number(process.env.INVENTORY_SYNC_TIMEOUT_MS || 180_000); // a hung share/network must not block the next runs
// What the website has, remembered between runs so an unchanged check needs no download.
const STATE_FILE = process.env.INVENTORY_SYNC_STATE || path.join(projectRoot, "logs", "inventory-sync-state.json");
const STATE_MAX_AGE_MS = 60 * 60_000;

let supabase;
try {
  supabase = createSupabaseClient();
} catch {
  console.error("Missing SUPABASE_URL / SUPABASE_SECRET_KEY in .env — cannot sync. See README.md.");
  process.exit(1);
}

const reportDir = resolveInventoryDir(projectRoot);
const bucket = supabaseBucket();
const load = createInventoryLoader(reportDir);

const stamp = () => new Date().toLocaleString("en-IN");

// "<file>|<mtime>" of the report the website already has (with its Excel file), or null.
async function cloudSignature() {
  try {
    const { data, error } = await supabase.storage.from(bucket).download(INVENTORY_STORAGE_PATH);
    if (error) return null;
    const p = JSON.parse(await data.text());
    return p.found && p.fileAvailable ? `${p.fileName}|${p.mtimeMs}` : null;
  } catch {
    return null;
  }
}

function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(STATE_FILE, "utf8"));
    return s && s.sig && Date.now() - s.at < STATE_MAX_AGE_MS ? s.sig : null;
  } catch {
    return null;
  }
}
function writeState(sig) {
  try {
    fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
    fs.writeFileSync(STATE_FILE, JSON.stringify({ sig, at: Date.now() }));
  } catch { /* only a shortcut; the next run asks the website again */ }
}
// The signature of what the website shows: the remembered one, or (at least hourly) the website's own.
async function websiteSignature() {
  const remembered = readState();
  if (remembered) return remembered;
  const sig = await cloudSignature();
  if (sig) writeState(sig);
  return sig;
}

// Start from what the website already shows, so a run with no new report uploads nothing.
let lastUploaded;
let busy = false;

async function syncOnce() {
  if (busy) return false;
  busy = true;
  try {
    // Cheap check first: the newest file's name + save time, compared with what the website has.
    let newest;
    try {
      newest = await findLatestInventoryFile(reportDir);
    } catch {
      console.log(stamp(), `Can't reach the report folder right now (${reportDir}); will retry.`);
      return false;
    }
    if (!newest) {
      console.log(stamp(), `No "DIA & LGD STOCK SUMMARY" file found in ${reportDir}`);
      return false;
    }
    if (lastUploaded === undefined) lastUploaded = await websiteSignature();
    if (`${newest.name}|${newest.mtimeMs}` === lastUploaded) {
      if (ONCE) console.log(stamp(), `website already has ${newest.name}; nothing to upload.`);
      return true;
    }

    const report = await load();
    if (!report.found) {
      console.log(stamp(), report.error);
      return false;
    }
    if (report.stale) {
      // Couldn't read a newer file yet (e.g. still being written) — the cloud keeps the last one.
      console.log(stamp(), report.warning);
      return false;
    }
    const sig = `${report.fileName}|${report.mtimeMs}`;
    if (sig === lastUploaded) {
      if (ONCE) console.log(stamp(), `website already has ${report.fileName}; nothing to upload.`);
      return true;
    }

    // 1) The Excel file, for the Download button. If this fails the totals still go up.
    let fileObject = cloudFileObject(report.fileName);
    try {
      const bytes = await fs.promises.readFile(report.filePath);
      const { error } = await supabase.storage.from(bucket)
        .upload(fileObject, bytes, { upsert: true, contentType: contentTypeFor(report.fileName), cacheControl: "10" });
      if (error) throw new Error(error.message);
    } catch (e) {
      console.error(stamp(), `couldn't upload the Excel file (${e.message}); uploading the totals anyway.`);
      fileObject = null;
    }

    // 2) The totals the page shows.
    const body = Buffer.from(JSON.stringify(toCloudPayload(report, fileObject)));
    const { error } = await supabase.storage.from(bucket)
      .upload(INVENTORY_STORAGE_PATH, body, { upsert: true, contentType: "application/json", cacheControl: "10" });
    if (error) throw new Error(error.message);

    lastUploaded = fileObject ? sig : null; // retry the file on the next check if it failed
    writeState(lastUploaded);
    console.log(stamp(), `uploaded ${report.fileName} (report as on ${report.reportDate})${fileObject ? " + Excel file" : ""} -> ${bucket}/inventory/. Vercel shows it within a minute.`);
    return true;
  } catch (e) {
    console.error(stamp(), "sync error:", e.message);
    return false;
  } finally {
    busy = false;
  }
}

console.log(`Inventory Auto Sync
  reading  : ${reportDir}
  uploading: bucket "${bucket}" -> ${INVENTORY_STORAGE_PATH}`);

if (ONCE) {
  setTimeout(() => {
    console.error(stamp(), `sync timed out after ${ONCE_TIMEOUT_MS / 1000}s; the next run tries again.`);
    process.exit(1);
  }, ONCE_TIMEOUT_MS).unref();
}
const ok = await syncOnce();

if (ONCE) {
  // Let open network connections close on their own: calling process.exit() here trips a
  // libuv assertion on Windows.
  process.exitCode = ok ? 0 : 1;
} else {
  setInterval(syncOnce, POLL_MS);
  console.log(`Checking for a new report every ${Math.round(POLL_MS / 1000)}s. Leave this window open; press Ctrl+C to stop.`);
}

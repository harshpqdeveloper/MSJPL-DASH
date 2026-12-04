// Inventory Auto Sync — lets the Vercel dashboard show the Diamond & LGD Inventory page.
//
// The daily "DIA & LGD STOCK SUMMARY dd.mm.yyyy.xlsx" lives on the office share
// (\\192.168.2.20\...\Auto_Report), which the cloud can't reach. This program runs on an
// office PC that can: it reads the newest report (same code as the office server, see
// lib/inventoryFile.js) and uploads just the computed totals (a few KB of JSON, not the
// Excel file) to Supabase Storage at <bucket>/inventory/latest.json. The Vercel site reads
// them from there.
//
//   npm run sync:inventory            keep running; uploads whenever a new report appears
//   npm run sync:inventory -- --once  upload the newest report once, then exit
//
// Uses SUPABASE_URL + SUPABASE_SECRET_KEY from .env (same as the Excel Auto Sync).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveInventoryDir, createInventoryLoader } from "../lib/inventoryFile.js";
import { createSupabaseClient, supabaseBucket, toCloudPayload, INVENTORY_STORAGE_PATH } from "../lib/inventoryApi.js";

try { process.loadEnvFile(); } catch { /* env may already be set in the real environment */ }

const POLL_MS = Number(process.env.INVENTORY_SYNC_POLL_MS || 60_000);
const ONCE = process.argv.includes("--once");

let supabase;
try {
  supabase = createSupabaseClient();
} catch {
  console.error("Missing SUPABASE_URL / SUPABASE_SECRET_KEY in .env — cannot sync. See README.md.");
  process.exit(1);
}

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportDir = resolveInventoryDir(projectRoot);
const bucket = supabaseBucket();
const load = createInventoryLoader(reportDir);

let lastUploaded = null; // "<file>|<mtime>" of the report last uploaded — skip identical re-uploads
let busy = false;

const stamp = () => new Date().toLocaleTimeString();

async function syncOnce() {
  if (busy) return false;
  busy = true;
  try {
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
    if (sig === lastUploaded) return true;

    const body = Buffer.from(JSON.stringify(toCloudPayload(report)));
    const { error } = await supabase.storage.from(bucket)
      .upload(INVENTORY_STORAGE_PATH, body, { upsert: true, contentType: "application/json", cacheControl: "10" });
    if (error) throw new Error(error.message);

    lastUploaded = sig;
    console.log(stamp(), `uploaded ${report.fileName} (report as on ${report.reportDate}) -> ${bucket}/${INVENTORY_STORAGE_PATH}. Vercel shows it within a minute.`);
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

const ok = await syncOnce();

if (ONCE) {
  // Let open network connections close on their own: calling process.exit() here trips a
  // libuv assertion on Windows.
  process.exitCode = ok ? 0 : 1;
} else {
  setInterval(syncOnce, POLL_MS);
  console.log(`Checking for a new report every ${Math.round(POLL_MS / 1000)}s. Leave this window open; press Ctrl+C to stop.`);
}

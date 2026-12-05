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
//
// Uses SUPABASE_URL + SUPABASE_SECRET_KEY from .env (same as the Excel Auto Sync).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { resolveInventoryDir, createInventoryLoader } from "../lib/inventoryFile.js";
import {
  createSupabaseClient, supabaseBucket, toCloudPayload, INVENTORY_STORAGE_PATH, cloudFileObject, contentTypeFor,
} from "../lib/inventoryApi.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// .env from the project folder, whatever folder this was started from (e.g. the scheduled task).
try { process.loadEnvFile(path.join(projectRoot, ".env")); } catch { /* env may already be set in the real environment */ }

const POLL_MS = Number(process.env.INVENTORY_SYNC_POLL_MS || 60_000);
const ONCE = process.argv.includes("--once");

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

// Start from what the website already shows, so a run with no new report uploads nothing.
let lastUploaded = await cloudSignature();
let busy = false;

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

const ok = await syncOnce();

if (ONCE) {
  // Let open network connections close on their own: calling process.exit() here trips a
  // libuv assertion on Windows.
  process.exitCode = ok ? 0 : 1;
} else {
  setInterval(syncOnce, POLL_MS);
  console.log(`Checking for a new report every ${Math.round(POLL_MS / 1000)}s. Leave this window open; press Ctrl+C to stop.`);
}

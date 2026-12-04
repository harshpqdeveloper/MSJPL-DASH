// /api/inventory/summary — shared by both places the dashboard runs:
//
//   OFFICE SERVER (npm run dev / preview): vite-inventory-plugin.js reads the report straight
//     from the Auto_Report share (lib/inventoryFile.js).
//   VERCEL: the share isn't reachable from the cloud, so api/inventory/summary.js reads the
//     totals that the office PC's Inventory Auto Sync (scripts/sync-inventory.mjs) uploads to
//     Supabase Storage at <bucket>/inventory/latest.json. Only the computed totals are uploaded,
//     not the Excel file.
//
// Both return the same JSON, so the page works the same either way.
//
// /api/inventory/file — the "Download Excel" button: the office server streams the report file
// from the share; Vercel redirects to a 60-second signed link for the copy the sync uploaded.
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";
import { getSessionUser } from "./userAuth.js";

export const INVENTORY_STORAGE_PATH = "inventory/latest.json";
const CLOUD_CACHE_MS = 15_000;

const EXCEL_TYPES = {
  ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ".xlsm": "application/vnd.ms-excel.sheet.macroEnabled.12",
  ".xls": "application/vnd.ms-excel",
};
export const contentTypeFor = (name) => EXCEL_TYPES[path.extname(name).toLowerCase()] || "application/octet-stream";
// Where the sync stores the report's Excel file in the bucket.
export const cloudFileObject = (name) => `inventory/report${path.extname(name).toLowerCase() || ".xlsx"}`;

export function supabaseBucket() {
  return process.env.SUPABASE_BUCKET || "msjpl-excel";
}

export function createSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are missing.");
  return createClient(url, key, { auth: { persistSession: false } });
}

// Report payload as published to the cloud: internal file paths are left out, and the file
// counts as downloadable only once the sync has uploaded it (`fileObject`).
export function toCloudPayload(payload, fileObject = null) {
  const { folder, filePath, stale, warning, fileAvailable, ...rest } = payload;
  return { ...rest, fileAvailable: Boolean(fileObject), ...(fileObject ? { fileObject } : {}), syncedAt: new Date().toISOString() };
}

// Vercel: the last report the office PC uploaded.
export function createCloudInventoryLoader() {
  let cache = null; // { at, payload }
  return async function load() {
    if (cache && Date.now() - cache.at < CLOUD_CACHE_MS) return cache.payload;
    const { data, error } = await createSupabaseClient().storage.from(supabaseBucket()).download(INVENTORY_STORAGE_PATH);
    if (error) {
      const missing = /not.?found|does not exist|404/i.test(`${error.message} ${error.statusCode || error.status || ""}`);
      return {
        found: false,
        error: missing
          ? "The Diamond & LGD report hasn't been uploaded yet. Start the Inventory Auto Sync on the office PC (start-inventory-sync.bat)."
          : `Couldn't read the Diamond & LGD report from storage: ${error.message}`,
      };
    }
    const payload = JSON.parse(await data.text());
    cache = { at: Date.now(), payload };
    return payload;
  };
}

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

// Download errors: the button is a plain link, so a browser gets a short readable page.
function sendDownloadError(req, res, status, message) {
  if (!/text\/html/.test(req.headers.accept || "")) return sendJson(res, status, { error: message });
  const safe = String(message).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  res.statusCode = status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Download unavailable</title>
<body style="font-family:Inter,system-ui,sans-serif;background:#F5F7FB;color:#000;padding:48px 24px">
<div style="max-width:560px;margin:auto;background:#fff;border-radius:20px;padding:32px;box-shadow:0 2px 8px rgba(15,23,42,.06)">
<h2 style="margin:0 0 10px;font-size:19px">Couldn't download the report</h2><p style="font-size:14px;line-height:1.6">${safe}</p>
<p><a href="/" style="color:#4338CA;font-weight:700">Back to the dashboard</a></p></div></body>`);
}

function contentDisposition(name) {
  const ascii = name.replace(/[^\x20-\x7E]|["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`;
}

// Streams the report file a local loader payload points at.
export async function sendReportFile(req, res, report) {
  let size;
  try { size = (await fs.promises.stat(report.filePath)).size; } catch {
    return sendDownloadError(req, res, 404, `${report.fileName} can't be opened from the report folder right now. Try again in a minute.`);
  }
  res.statusCode = 200;
  res.setHeader("Content-Type", contentTypeFor(report.fileName));
  res.setHeader("Content-Disposition", contentDisposition(report.fileName));
  res.setHeader("Content-Length", String(size));
  res.setHeader("Cache-Control", "no-store");
  if (req.method === "HEAD") return res.end();
  const stream = fs.createReadStream(report.filePath);
  stream.on("error", () => res.destroy());
  stream.pipe(res);
}

// GET /api/inventory/file on the office server.
export async function handleLocalInventoryFile(req, res, load) {
  try {
    if (!(await getSessionUser(req))) return sendDownloadError(req, res, 401, "Please sign in to the dashboard first.");
    const report = await load();
    if (!report.found || !report.filePath) return sendDownloadError(req, res, 404, report.error || "No report file is available.");
    return await sendReportFile(req, res, report);
  } catch (e) {
    console.error("Inventory download error:", e);
    return sendDownloadError(req, res, 500, "Unable to download the report.");
  }
}

// A 60-second download link for the synced copy, saved under the report's own file name.
export async function cloudDownloadLink(report) {
  const { data, error } = await createSupabaseClient().storage.from(supabaseBucket()).createSignedUrl(report.fileObject, 60);
  if (error || !data?.signedUrl) throw new Error(error?.message || "no link returned");
  // Add the download name ourselves: supabase-js's `download` option doesn't encode the "&"
  // in "DIA & LGD ...", which garbles the saved file name.
  return `${data.signedUrl}${data.signedUrl.includes("?") ? "&" : "?"}download=${encodeURIComponent(report.fileName)}`;
}

// GET /api/inventory/file on Vercel: redirect to a short-lived link for the synced copy.
export async function handleCloudInventoryFile(req, res, load) {
  try {
    if (!(await getSessionUser(req))) return sendDownloadError(req, res, 401, "Please sign in to the dashboard first.");
    const report = await load();
    if (!report.found) return sendDownloadError(req, res, 404, report.error || "No report is available.");
    if (!report.fileAvailable || !report.fileObject) {
      return sendDownloadError(req, res, 404, "The Excel file hasn't been synced yet. Start the Inventory Auto Sync on the office PC (start-inventory-sync.bat).");
    }
    let link;
    try { link = await cloudDownloadLink(report); } catch (e) {
      return sendDownloadError(req, res, 404, `The Excel file isn't available: ${e.message}`);
    }
    res.statusCode = 302;
    res.setHeader("Location", link);
    res.setHeader("Cache-Control", "no-store");
    return res.end();
  } catch (e) {
    console.error("Inventory download error:", e);
    return sendDownloadError(req, res, 500, "Unable to download the report.");
  }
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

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
import { createClient } from "@supabase/supabase-js";
import { getSessionUser } from "./userAuth.js";

export const INVENTORY_STORAGE_PATH = "inventory/latest.json";
const CLOUD_CACHE_MS = 15_000;

export function supabaseBucket() {
  return process.env.SUPABASE_BUCKET || "msjpl-excel";
}

export function createSupabaseClient() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase environment variables are missing.");
  return createClient(url, key, { auth: { persistSession: false } });
}

// Report payload as published to the cloud: internal file paths are left out.
export function toCloudPayload(payload) {
  const { folder, filePath, stale, warning, ...rest } = payload;
  return { ...rest, syncedAt: new Date().toISOString() };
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

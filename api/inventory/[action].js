// Vercel function for the Diamond & LGD Inventory page: /api/inventory/summary | file | unlock | lock.
// One dynamic function for all of them keeps the project under Vercel's function limit.
// Data comes from what the office PC's Inventory Auto Sync uploaded to Supabase (lib/inventoryApi.js).
import { createCloudInventoryLoader, handleCloudInventoryFile, handleInventoryAction } from "../../lib/inventoryApi.js";

const load = createCloudInventoryLoader();

export default function handler(req, res) {
  return handleInventoryAction(req, res, req.query.action, { load, sendFile: handleCloudInventoryFile });
}

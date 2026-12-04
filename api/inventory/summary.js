// Vercel function for the Diamond & LGD Inventory page: serves the totals the office PC's
// Inventory Auto Sync uploaded to Supabase (see lib/inventoryApi.js).
import { createCloudInventoryLoader, handleInventorySummary } from "../../lib/inventoryApi.js";

const load = createCloudInventoryLoader();

export default async function handler(req, res) {
  return handleInventorySummary(req, res, load);
}

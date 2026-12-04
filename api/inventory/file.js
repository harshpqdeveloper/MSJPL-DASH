// Vercel function for the inventory page's "Download Excel" button: redirects signed-in users
// to a short-lived link for the report file the office PC's Inventory Auto Sync uploaded
// (see lib/inventoryApi.js).
import { createCloudInventoryLoader, handleCloudInventoryFile } from "../../lib/inventoryApi.js";

const load = createCloudInventoryLoader();

export default async function handler(req, res) {
  return handleCloudInventoryFile(req, res, load);
}

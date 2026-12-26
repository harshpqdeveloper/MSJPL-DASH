// Vercel function for the Diamond & LGD Inventory page: /api/inventory/summary | file | unlock | lock.
// One dynamic function for all of them keeps the project under Vercel's function limit.
// Data comes from what the office PC's Inventory Auto Sync uploaded to Supabase (lib/inventoryApi.js).
//
// The Parent Wise page shares this function for the same reason (the plan's function limit is
// reached): /api/inventory/parent-wise-dates | -report | -unlock | -lock. Its code is separate
// (lib/parentWiseApi.js) and is loaded only for those URLs, so it can't affect the inventory ones.
import { createCloudInventoryLoader, handleCloudInventoryFile, handleInventoryAction } from "../../lib/inventoryApi.js";

const load = createCloudInventoryLoader();
const PARENT_WISE = /^parent-wise-(dates|report|unlock|lock)$/;

export default async function handler(req, res) {
  const pw = PARENT_WISE.exec(String(req.query.action || ""));
  if (pw) {
    const { handleCloudParentWiseAction } = await import("../../lib/parentWiseApi.js");
    return handleCloudParentWiseAction(req, res, pw[1]);
  }
  return handleInventoryAction(req, res, req.query.action, { load, sendFile: handleCloudInventoryFile });
}

// Vercel function for the A/C Store Report: /api/acc-store/dates | report | unlock | lock.
// The website can't read the office PC's "ACC STORE REPORT" folder, so it reads the copy the
// office PC's sync uploads to Supabase (lib/accStoreCloud.js). Same handler and access rules as
// the office server (lib/accStoreApi.js).
import { createCloudAccStoreLoader } from "../../lib/accStoreCloud.js";
import { handleAccStoreAction } from "../../lib/accStoreApi.js";

const loader = createCloudAccStoreLoader();

export default function handler(req, res) {
  return handleAccStoreAction(req, res, req.query.action, loader);
}

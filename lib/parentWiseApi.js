// /api/inventory/parent-wise-<action> — the Parent Wise data service.
//
//   GET  /api/inventory/parent-wise-dates                   -> { found, folder, latest, dates: [{ date, key, label, long }] }
//   GET  /api/inventory/parent-wise-report?date=DD-MM-YYYY  -> { found, date, label, long, fileName, mtimeMs,
//                                                               summary: { columns, kinds, rows, total, … } }
//        add &fresh=1 to re-list the report folder immediately (the Refresh button).
//   POST /api/inventory/parent-wise-unlock { password }     -> unlocks the section for this user
//   POST /api/inventory/parent-wise-lock                    -> locks it again in this browser
//
// (The URLs sit under /api/inventory/ only because Vercel's plan allows a limited number of
// functions — the Parent Wise code is separate and is loaded only for these URLs.)
//
// Access is per user, exactly like Diamond & LGD Inventory and Store Operation (lib/sectionLock.js,
// managed on /admin): users without access get 403 { noAccess: true }; users with access get
// 403 { locked: true } until they enter their own Parent Wise password; admins always get in.
// No figures are sent before that.
//
// Served by vite-parent-wise-plugin.js inside `npm run dev` / `npm run preview` on the office server,
// which reads the report files from the share (lib/parentWiseFile.js), and by
// api/inventory/[action].js on the website, which reads the figures the office PC uploads
// (scripts/sync-parent-wise.mjs -> lib/parentWiseCloud.js).
import { getSessionUser } from "./userAuth.js";
import { readJsonBody } from "./analyticsApi.js";
import { parentWiseLock } from "./parentWiseLock.js";
import { createCloudParentWiseLoader } from "./parentWiseCloud.js";

const FAILED_UNLOCK_DELAY_MS = 800; // slows down password guessing
const NO_ACCESS = "You don't have access to Parent Wise. Ask the admin if you need it.";
const LOCKED = "This section is password protected. Enter your Parent Wise password.";
export const PARENT_WISE_ACTIONS = ["dates", "report", "unlock", "lock"];

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

// The signed-in user with access who has unlocked the section — or null after answering
// 401 (not signed in) / 403 noAccess / 403 locked.
async function requireUnlocked(req, res) {
  const user = await getSessionUser(req);
  if (!user) { sendJson(res, 401, { found: false, error: "Not signed in" }); return null; }
  const access = await parentWiseLock.accessFor(user);
  if (!access.granted) { sendJson(res, 403, { found: false, noAccess: true, error: NO_ACCESS }); return null; }
  if (!parentWiseLock.isUnlocked(req, user, access)) { sendJson(res, 403, { found: false, locked: true, error: LOCKED }); return null; }
  return user;
}

async function handleUnlock(req, res) {
  const user = await getSessionUser(req);
  if (!user) return sendJson(res, 401, { error: "Not signed in" });
  const access = await parentWiseLock.accessFor(user);
  if (!access.granted) return sendJson(res, 403, { noAccess: true, error: NO_ACCESS });
  if (!access.needsPassword) return sendJson(res, 200, { ok: true }); // admin
  let body;
  try { body = await readJsonBody(req); } catch { return sendJson(res, 413, { error: "Payload too large" }); }
  const cred = await parentWiseLock.checkPassword(user, body && body.password);
  if (!cred) {
    await new Promise((r) => setTimeout(r, FAILED_UNLOCK_DELAY_MS));
    return sendJson(res, 403, { error: "Incorrect password" }); // 401 stays reserved for "not signed in"
  }
  parentWiseLock.setUnlockCookie(req, res, user.username, cred.v);
  return sendJson(res, 200, { ok: true });
}

// action: "dates" | "report" | "unlock" | "lock" · loader: { dates(), report() } (office or cloud)
export async function handleParentWiseAction(req, res, action, loader) {
  try {
    if (action === "unlock" || action === "lock") {
      if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
      if (action === "unlock") return await handleUnlock(req, res);
      parentWiseLock.clearUnlockCookie(req, res);
      return sendJson(res, 200, { ok: true });
    }
    if (req.method !== "GET") return sendJson(res, 405, { error: "Method not allowed" });
    if (action !== "dates" && action !== "report") return sendJson(res, 404, { error: "Not found" });
    if (!(await requireUnlocked(req, res))) return;

    const url = new URL(req.url, "http://local");
    const fresh = url.searchParams.get("fresh") === "1";
    if (action === "dates") {
      const body = await loader.dates({ fresh });
      return sendJson(res, body.found ? 200 : 404, body);
    }
    const date = (url.searchParams.get("date") || "").trim();
    if (!/^\d{2}-\d{2}-\d{4}$/.test(date)) return sendJson(res, 400, { found: false, error: "Give the report date as DD-MM-YYYY." });
    const body = await loader.report(date, { fresh });
    const { status, folder, ...rest } = body; // the share's real path stays on the server
    return sendJson(res, body.found ? 200 : status || 404, rest);
  } catch (e) {
    console.error("[parent-wise]", e);
    if (!res.headersSent) sendJson(res, 500, { found: false, error: "Unable to read the Parent Wise reports." });
  }
}

// The website: one cloud loader per warm function instance.
let cloudLoader = null;
export function handleCloudParentWiseAction(req, res, action) {
  if (!cloudLoader) cloudLoader = createCloudParentWiseLoader();
  return handleParentWiseAction(req, res, action, cloudLoader);
}

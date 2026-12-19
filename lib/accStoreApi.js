// /api/acc-store/<action> — the ACC STORE REPORT data service.
//
//   GET  /api/acc-store/dates                    -> { found, folder, latest, dates: [{ date, key, label, long }] }
//   GET  /api/acc-store/report?date=DD-MM-YYYY   -> { found, date, label, long, folder, dayFolder, loadedAt,
//                                                     reports: { stock, receipt, consumption } }
//        add &fresh=1 to re-list the date folders immediately (the Refresh button).
//   POST /api/acc-store/unlock { password }      -> unlocks the section for this user
//   POST /api/acc-store/lock                     -> locks it again in this browser
//
// Access is per user, exactly like Diamond & LGD Inventory (lib/sectionLock.js, managed on /admin):
// users without access get 403 { noAccess: true }; users with access get 403 { locked: true } until
// they enter their own ACC STORE REPORT password; admins always get in. No figures are sent before that.
//
// Served by vite-acc-store-plugin.js inside `npm run dev` / `npm run preview` on the office server,
// which reads the Excel files from the ACC STORE REPORT folder (lib/accStoreFile.js), and by
// api/acc-store/[action].js on the website, which reads the figures the office PC uploads
// (scripts/sync-acc-store.mjs -> lib/accStoreCloud.js).
import { getSessionUser } from "./userAuth.js";
import { readJsonBody } from "./analyticsApi.js";
import { accStoreLock } from "./accStoreLock.js";

const FAILED_UNLOCK_DELAY_MS = 800; // slows down password guessing
const NO_ACCESS = "You don't have access to A/C Store Report. Ask the admin if you need it.";
const LOCKED = "This section is password protected. Enter your A/C Store Report password.";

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
  const access = await accStoreLock.accessFor(user);
  if (!access.granted) { sendJson(res, 403, { found: false, noAccess: true, error: NO_ACCESS }); return null; }
  if (!accStoreLock.isUnlocked(req, user, access)) { sendJson(res, 403, { found: false, locked: true, error: LOCKED }); return null; }
  return user;
}

async function handleUnlock(req, res) {
  const user = await getSessionUser(req);
  if (!user) return sendJson(res, 401, { error: "Not signed in" });
  const access = await accStoreLock.accessFor(user);
  if (!access.granted) return sendJson(res, 403, { noAccess: true, error: NO_ACCESS });
  if (!access.needsPassword) return sendJson(res, 200, { ok: true }); // admin
  let body;
  try { body = await readJsonBody(req); } catch { return sendJson(res, 413, { error: "Payload too large" }); }
  const cred = await accStoreLock.checkPassword(user, body && body.password);
  if (!cred) {
    await new Promise((r) => setTimeout(r, FAILED_UNLOCK_DELAY_MS));
    return sendJson(res, 403, { error: "Incorrect password" }); // 401 stays reserved for "not signed in"
  }
  accStoreLock.setUnlockCookie(req, res, user.username, cred.v);
  return sendJson(res, 200, { ok: true });
}

export async function handleAccStoreAction(req, res, action, loader) {
  try {
    if (action === "unlock" || action === "lock") {
      if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
      if (action === "unlock") return await handleUnlock(req, res);
      accStoreLock.clearUnlockCookie(req, res);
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
    const { status, ...rest } = body;
    return sendJson(res, body.found ? 200 : status || 404, rest);
  } catch (e) {
    console.error("[acc-store]", e);
    if (!res.headersSent) sendJson(res, 500, { found: false, error: "Unable to read the A/C Store Report files." });
  }
}

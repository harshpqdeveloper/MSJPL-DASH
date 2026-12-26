// /api/auth/<action> handlers, shared by the Vercel function (api/auth/[action].js) and the
// Vite dev/preview middleware (vite-auth-plugin.js) — same pattern as lib/analyticsApi.js.
//
//   POST /api/auth/login    { username, password }  -> signs in (admin or dashboard user)
//   POST /api/auth/logout                           -> signs out of the dashboard and /analytics
//   GET  /api/auth/session                          -> { authenticated, username, isAdmin }
//   GET    /api/auth/users                          -> admin: list users
//   POST   /api/auth/users  { username, password? } -> admin: add user (password generated if blank)
//   PATCH  /api/auth/users  { username, password? } -> admin: reset password
//   DELETE /api/auth/users  { username }            -> admin: remove user
//   POST   /api/auth/access { username, password?, section? } -> admin: give a protected section's access /
//                                                      reset that user's section password (generated if blank)
//   DELETE /api/auth/access { username, section? }  -> admin: remove that user's access to the section
//          section: "inventory" (Diamond & LGD Inventory, the default), "accStore" (ACC STORE REPORT /
//                   Store Operation) or "parentWise" (Parent Wise)
//   POST   /api/auth/role   { username, admin }     -> admin: give (admin: true) or take away a user's admin rights
import { sendJson, readJsonBody } from "./analyticsApi.js";
import { insertLogin } from "./analyticsDb.js";
import { parseUserAgent } from "./analyticsUA.js";
import { setSessionCookie as setAdminCookie, clearSessionCookie as clearAdminCookie } from "./analyticsAuth.js";
import {
  getSessionUser, verifyLogin, setUserSessionCookie, clearUserSessionCookie,
  listUsers, createUser, resetPassword, deleteUser, UserError,
  SECTIONS, setSectionPassword, revokeSectionAccess, hasSectionAccess,
  setUserAdmin, isUserAdmin, mainAdminLogin, normalizeUsername,
} from "./userAuth.js";
import { clearInventoryUnlockCookie } from "./inventoryLock.js";
import { accStoreLock } from "./accStoreLock.js";
import { parentWiseLock } from "./parentWiseLock.js";

const FAILED_LOGIN_DELAY_MS = 600; // slows down password guessing

async function body(req, res) {
  try {
    return await readJsonBody(req);
  } catch {
    sendJson(res, 413, { error: "Payload too large" });
    return null;
  }
}

async function handleLogin(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  const b = await body(req, res);
  if (!b) return;
  let claims;
  try {
    claims = await verifyLogin(b.username, b.password);
  } catch (e) {
    console.error("[auth] login failed", e);
    return sendJson(res, 500, { error: "Login is not available right now. Please try again." });
  }
  if (!claims) {
    await new Promise((r) => setTimeout(r, FAILED_LOGIN_DELAY_MS));
    return sendJson(res, 401, { error: "Incorrect ID or password" });
  }
  // The admin gets the /analytics cookie too, so one sign-in opens everything.
  if (claims.r === "admin") setAdminCookie(req, res);
  setUserSessionCookie(req, res, claims);

  // Login history for /analytics → User activity. Never blocks or fails the sign-in.
  try {
    const { deviceType, browser, os } = parseUserAgent(req.headers["user-agent"]);
    await insertLogin({ username: claims.u, isAdmin: claims.r === "admin", deviceType, browser, os });
  } catch (e) {
    console.error("[auth] could not record login", e);
  }

  const signedIn = { username: claims.u, isAdmin: claims.r === "admin" || (await isUserAdminSafe(claims.u)) };
  return sendJson(res, 200, { authenticated: true, ...signedIn, ...(await sectionAccess(signedIn)) });
}

// A dashboard user the admin gave admin rights to (the session check re-reads this on every request).
async function isUserAdminSafe(username) {
  try {
    return await isUserAdmin(username);
  } catch (e) {
    console.error("[auth] admin rights check failed", e);
    return false;
  }
}

// Which protected sections' menu items to show: { inventoryAccess, accStoreAccess, parentWiseAccess }. A failure here
// only hides an item — the sections' own endpoints check access themselves.
async function sectionAccess(user) {
  const safe = async (section) => {
    try {
      return await hasSectionAccess(section, user);
    } catch (e) {
      console.error(`[auth] ${section} access check failed`, e);
      return false;
    }
  };
  return { inventoryAccess: await safe("inventory"), accStoreAccess: await safe("accStore"), parentWiseAccess: await safe("parentWise") };
}

async function handleLogout(req, res) {
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  clearAdminCookie(req, res);
  clearUserSessionCookie(req, res);
  clearInventoryUnlockCookie(req, res); // the protected sections ask for their passwords again next time
  accStoreLock.clearUnlockCookie(req, res);
  parentWiseLock.clearUnlockCookie(req, res);
  return sendJson(res, 200, { ok: true });
}

async function handleSession(req, res) {
  const user = await getSessionUser(req);
  return sendJson(res, 200, user
    ? { authenticated: true, ...user, ...(await sectionAccess(user)) }
    : { authenticated: false });
}

// Admin: give / reset (POST) or remove (DELETE) a user's access to a protected section.
async function handleAccess(req, res) {
  const me = await getSessionUser(req);
  if (!me) return sendJson(res, 401, { error: "Not signed in" });
  if (!me.isAdmin) return sendJson(res, 403, { error: "Admin only" });
  try {
    const b = await body(req, res);
    if (!b) return;
    const section = b.section == null ? "inventory" : String(b.section);
    if (!Object.prototype.hasOwnProperty.call(SECTIONS, section)) return sendJson(res, 400, { error: "Unknown section." });
    if (req.method === "POST") return sendJson(res, 200, { ...(await setSectionPassword(section, b.username, b.password)), section });
    if (req.method === "DELETE") { await revokeSectionAccess(section, b.username); return sendJson(res, 200, { ok: true, section }); }
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (e) {
    if (e instanceof UserError) return sendJson(res, 400, { error: e.message });
    console.error("[auth] access", e);
    return sendJson(res, 500, { error: "Could not update access. Please try again." });
  }
}

async function handleUsers(req, res) {
  const me = await getSessionUser(req);
  if (!me) return sendJson(res, 401, { error: "Not signed in" });
  if (!me.isAdmin) return sendJson(res, 403, { error: "Admin only" });

  try {
    if (req.method === "GET") return sendJson(res, 200, { users: await listUsers(), mainAdmin: mainAdminLogin() || null });
    const b = await body(req, res);
    if (!b) return;
    if (req.method === "POST") return sendJson(res, 200, await createUser(b.username, b.password));
    if (req.method === "PATCH") return sendJson(res, 200, await resetPassword(b.username, b.password));
    if (req.method === "DELETE") {
      if (normalizeUsername(b.username) === me.username) return sendJson(res, 400, { error: "You can't remove your own account." });
      await deleteUser(b.username);
      return sendJson(res, 200, { ok: true });
    }
    return sendJson(res, 405, { error: "Method not allowed" });
  } catch (e) {
    if (e instanceof UserError) return sendJson(res, 400, { error: e.message });
    console.error("[auth] users", e);
    return sendJson(res, 500, { error: "Could not update users. Please try again." });
  }
}

// Admin: give or take away a user's admin rights. Nobody can change their own rights, so an admin
// can't lock themselves out; the env-var admin isn't in the users list and can't be changed here.
async function handleRole(req, res) {
  const me = await getSessionUser(req);
  if (!me) return sendJson(res, 401, { error: "Not signed in" });
  if (!me.isAdmin) return sendJson(res, 403, { error: "Admin only" });
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const b = await body(req, res);
    if (!b) return;
    if (typeof b.admin !== "boolean") return sendJson(res, 400, { error: "Say whether the user should be an admin." });
    if (normalizeUsername(b.username) === me.username) return sendJson(res, 400, { error: "You can't change your own admin rights." });
    return sendJson(res, 200, await setUserAdmin(b.username, b.admin));
  } catch (e) {
    if (e instanceof UserError) return sendJson(res, 400, { error: e.message });
    console.error("[auth] role", e);
    return sendJson(res, 500, { error: "Could not update admin rights. Please try again." });
  }
}

const ACTIONS = { login: handleLogin, logout: handleLogout, session: handleSession, users: handleUsers, access: handleAccess, role: handleRole };

export async function handleAuth(req, res, action) {
  const handler = ACTIONS[action];
  if (!handler) return sendJson(res, 404, { error: "Not found" });
  try {
    return await handler(req, res);
  } catch (e) {
    console.error("[auth]", e);
    if (!res.headersSent) sendJson(res, 500, { error: "Internal error" });
  }
}

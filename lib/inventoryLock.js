// Access control for the Diamond & LGD Inventory page — per user, managed by the admin on /admin.
//
//   Admin  — always has access; no inventory password.
//   Users  — only those the admin gave access to (an `inventory` credential on their record in
//            the users store, lib/userAuth.js). Each has their OWN inventory password, asked on
//            top of the normal dashboard login. Entering it sets an HMAC-signed, httpOnly cookie
//            that unlocks the page for that user.
//   Others — no access: the page's data and Excel download are refused, and the menu item is
//            hidden (the session response says inventoryAccess: false).
//
// The unlock locks again when the user logs out, after 12 hours, with the Lock button, when
// another user signs in on the same browser (the cookie names its user), or when the admin
// resets or removes that user's inventory password (the cookie carries the credential's `v`).
import crypto from "node:crypto";
import { parseCookies } from "./analyticsAuth.js";
import { getInventoryCredential, verifyInventoryPassword } from "./userAuth.js";

const COOKIE_NAME = "jd_inventory";
const UNLOCK_TTL_MS = 12 * 60 * 60 * 1000; // same as the dashboard session

function secret() {
  const s = process.env.ANALYTICS_SESSION_SECRET;
  if (!s) throw new Error("ANALYTICS_SESSION_SECRET is not set — see README.md.");
  return s;
}

const sign = (body) => crypto.createHmac("sha256", secret()).update(`jd-inventory:${body}`).digest("base64url");

// What a signed-in user may do with the inventory page:
//   { granted: false }                       no access
//   { granted: true, needsPassword: false }  admin
//   { granted: true, needsPassword: true, v } user with access; must enter their inventory password
export async function inventoryAccessFor(user) {
  if (!user) return { granted: false };
  if (user.isAdmin) return { granted: true, needsPassword: false };
  const cred = await getInventoryCredential(user.username);
  return cred ? { granted: true, needsPassword: true, v: cred.v } : { granted: false };
}

export function isInventoryUnlocked(req, user, access) {
  if (!access.granted) return false;
  if (!access.needsPassword) return true;
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token || !token.includes(".")) return false;
  const [body, signature] = token.split(".");
  const a = Buffer.from(signature || "");
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return c.u === user.username && c.v === access.v && typeof c.exp === "number" && Date.now() < c.exp;
  } catch {
    return false;
  }
}

// The user's credential when `password` is their inventory password, otherwise null.
export const checkInventoryPassword = (user, password) => verifyInventoryPassword(user.username, password);

// Secure only over real HTTPS — a Secure cookie is dropped on the plain-http office server.
function isHttps(req) {
  return req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket?.encrypted);
}

function cookie(req, value, maxAgeSec) {
  const attrs = [`${COOKIE_NAME}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSec}`];
  if (isHttps(req)) attrs.push("Secure");
  return attrs.join("; ");
}

// Appends rather than overwrites, so it can sit alongside other Set-Cookie headers.
function appendSetCookie(res, value) {
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [...(Array.isArray(prev) ? prev : [prev]), value] : value);
}

export function setInventoryUnlockCookie(req, res, username, v) {
  const body = Buffer.from(JSON.stringify({ u: username, v, exp: Date.now() + UNLOCK_TTL_MS }), "utf8").toString("base64url");
  appendSetCookie(res, cookie(req, `${body}.${sign(body)}`, Math.floor(UNLOCK_TTL_MS / 1000)));
}

export function clearInventoryUnlockCookie(req, res) {
  appendSetCookie(res, cookie(req, "", 0));
}

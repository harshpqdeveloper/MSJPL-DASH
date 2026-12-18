// Password lock for the Diamond & LGD Inventory page.
//
// The page (and its data + Excel download endpoints) needs, on top of the normal dashboard
// login, one shared password: the INVENTORY_PASSWORD env var (.env locally, Vercel →
// Settings → Environment Variables online). Entering it sets an HMAC-signed, httpOnly
// cookie that unlocks the page for that signed-in user. It locks again when:
//   - the user logs out (the logout endpoint clears this cookie too),
//   - 12 hours pass,
//   - a different user signs in on the same browser (the cookie names its user), or
//   - INVENTORY_PASSWORD is changed (the cookie carries a fingerprint of the password).
// With INVENTORY_PASSWORD unset the page stays locked for everyone.
import crypto from "node:crypto";
import { parseCookies } from "./analyticsAuth.js";

const COOKIE_NAME = "jd_inventory";
const UNLOCK_TTL_MS = 12 * 60 * 60 * 1000; // same as the dashboard session

// Env read at call time, not import time — Vite injects .env after modules load.
export const inventoryPassword = () => String(process.env.INVENTORY_PASSWORD || "").trim();
export const inventoryLockConfigured = () => inventoryPassword().length > 0;

function secret() {
  const s = process.env.ANALYTICS_SESSION_SECRET;
  if (!s) throw new Error("ANALYTICS_SESSION_SECRET is not set — see README.md.");
  return s;
}

const sign = (body) => crypto.createHmac("sha256", secret()).update(`jd-inventory:${body}`).digest("base64url");
// Changes whenever INVENTORY_PASSWORD changes, so old unlock cookies stop working.
const passwordTag = () => crypto.createHmac("sha256", secret()).update(`jd-inventory-password:${inventoryPassword()}`).digest("base64url").slice(0, 16);

export function checkInventoryPassword(attempt) {
  if (!inventoryLockConfigured()) return false;
  // Hash both sides so the comparison is constant-time whatever the lengths.
  const a = crypto.createHash("sha256").update(String(attempt ?? "")).digest();
  const b = crypto.createHash("sha256").update(inventoryPassword()).digest();
  return crypto.timingSafeEqual(a, b);
}

export function isInventoryUnlocked(req, username) {
  if (!inventoryLockConfigured() || !username) return false;
  const token = parseCookies(req)[COOKIE_NAME];
  if (!token || !token.includes(".")) return false;
  const [body, signature] = token.split(".");
  const a = Buffer.from(signature || "");
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return c.u === username && c.p === passwordTag() && typeof c.exp === "number" && Date.now() < c.exp;
  } catch {
    return false;
  }
}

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

export function setInventoryUnlockCookie(req, res, username) {
  const body = Buffer.from(JSON.stringify({ u: username, p: passwordTag(), exp: Date.now() + UNLOCK_TTL_MS }), "utf8").toString("base64url");
  appendSetCookie(res, cookie(req, `${body}.${sign(body)}`, Math.floor(UNLOCK_TTL_MS / 1000)));
}

export function clearInventoryUnlockCookie(req, res) {
  appendSetCookie(res, cookie(req, "", 0));
}

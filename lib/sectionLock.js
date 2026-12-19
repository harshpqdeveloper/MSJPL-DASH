// Access + per-user password lock for a protected section (Diamond & LGD Inventory, ACC STORE REPORT),
// managed by the admin on /admin (credentials in lib/userAuth.js, "Protected sections").
//
//   Admin  — always has access; no section password.
//   Users  — only those the admin gave access to. Each enters their OWN section password on top of
//            the normal dashboard login; that sets an HMAC-signed, httpOnly cookie that unlocks the
//            section for that user.
//   Others — no access: the section's data is refused and its menu item is hidden.
//
// The unlock ends when the user logs out, after 12 hours, with the Lock button, when another user
// signs in on the same browser (the cookie names its user), or when the admin resets or removes that
// user's section password (the cookie carries the credential's `v`).
import crypto from "node:crypto";
import { parseCookies } from "./analyticsAuth.js";
import { getSectionCredential, verifySectionPassword } from "./userAuth.js";

const UNLOCK_TTL_MS = 12 * 60 * 60 * 1000; // same as the dashboard session

function secret() {
  const s = process.env.ANALYTICS_SESSION_SECRET;
  if (!s) throw new Error("ANALYTICS_SESSION_SECRET is not set — see README.md.");
  return s;
}

// Secure only over real HTTPS — a Secure cookie is dropped on the plain-http office server.
function isHttps(req) {
  return req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket?.encrypted);
}

// Appends rather than overwrites, so it can sit alongside other Set-Cookie headers.
function appendSetCookie(res, value) {
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [...(Array.isArray(prev) ? prev : [prev]), value] : value);
}

// section: key in SECTIONS (userAuth.js) · cookieName / signDomain: unique per section, so one
// section's unlock can never open another.
export function createSectionLock({ section, cookieName, signDomain }) {
  const sign = (body) => crypto.createHmac("sha256", secret()).update(`${signDomain}:${body}`).digest("base64url");

  const cookie = (req, value, maxAgeSec) => {
    const attrs = [`${cookieName}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSec}`];
    if (isHttps(req)) attrs.push("Secure");
    return attrs.join("; ");
  };

  // { granted: false } · { granted: true, needsPassword: false } (admin) ·
  // { granted: true, needsPassword: true, v } (user with access; must enter their section password)
  async function accessFor(user) {
    if (!user) return { granted: false };
    if (user.isAdmin) return { granted: true, needsPassword: false };
    const cred = await getSectionCredential(section, user.username);
    return cred ? { granted: true, needsPassword: true, v: cred.v } : { granted: false };
  }

  function isUnlocked(req, user, access) {
    if (!access.granted) return false;
    if (!access.needsPassword) return true;
    const token = parseCookies(req)[cookieName];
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

  // The user's credential when `password` is their section password, otherwise null.
  const checkPassword = (user, password) => verifySectionPassword(section, user.username, password);

  function setUnlockCookie(req, res, username, v) {
    const body = Buffer.from(JSON.stringify({ u: username, v, exp: Date.now() + UNLOCK_TTL_MS }), "utf8").toString("base64url");
    appendSetCookie(res, cookie(req, `${body}.${sign(body)}`, Math.floor(UNLOCK_TTL_MS / 1000)));
  }

  function clearUnlockCookie(req, res) {
    appendSetCookie(res, cookie(req, "", 0));
  }

  return { accessFor, isUnlocked, checkPassword, setUnlockCookie, clearUnlockCookie };
}

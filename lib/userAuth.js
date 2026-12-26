// Dashboard login: who may open the main dashboard (and its /api/excel/* data).
//
//   Admin  — the same email + password as /analytics (ANALYTICS_ADMIN_EMAIL / _PASSWORD env
//            vars). Signing in as admin also opens /analytics, and unlocks /admin, where
//            dashboard users are added, reset and removed.
//   Users  — ID + password pairs created by the admin. Stored as one JSON file in the
//            private Supabase Storage bucket (auth/users.json), passwords scrypt-hashed —
//            no database table or SQL setup needed.
//            An admin can give a user admin rights (`admin: true` on their record): they then
//            manage users and inventory access like the admin, but not /analytics, which stays
//            with the env-var admin. Rights are re-read from the store on every request.
//
// Sessions are HMAC-signed, httpOnly cookies (same secret as the analytics cookie, but a
// different signing domain, so one cookie can never be replayed as the other).
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { checkCredentials, isAdminRequest, parseCookies } from "./analyticsAuth.js";

const COOKIE_NAME = "jd_session";
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const USERS_PATH = "auth/users.json";
const USERS_CACHE_MS = 30 * 1000; // a removed user / reset password takes effect within 30s

export const USERNAME_RE = /^[a-z0-9._@-]{3,40}$/;
export const MIN_PASSWORD = 6;

// ---------------------------------------------------------------------------------------
// Users store (Supabase Storage)
// ---------------------------------------------------------------------------------------

let cachedClient = null;

// Env read at call time, not import time — Vite injects .env after this module loads.
function getSupabase() {
  if (cachedClient) return cachedClient;
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Supabase env vars missing (SUPABASE_URL / SUPABASE_SECRET_KEY).");
  cachedClient = createClient(url, key, { auth: { persistSession: false } });
  return cachedClient;
}

const bucket = () => process.env.SUPABASE_BUCKET || "msjpl-excel";

let usersCache = null; // { users, at }

export async function loadUsers({ fresh = false } = {}) {
  if (!fresh && usersCache && Date.now() - usersCache.at < USERS_CACHE_MS) return usersCache.users;
  const { data, error } = await getSupabase().storage.from(bucket()).download(USERS_PATH);
  let users = [];
  if (error) {
    // No file yet = no users yet. Anything else is a real failure.
    const notFound = /not.?found|does not exist|404/i.test(`${error.message} ${error.statusCode || ""} ${error.status || ""}`);
    if (!notFound) throw new Error(`Could not read users: ${error.message}`);
  } else {
    const json = JSON.parse(await data.text());
    users = Array.isArray(json.users) ? json.users : [];
  }
  usersCache = { users, at: Date.now() };
  return users;
}

async function saveUsers(users) {
  const body = JSON.stringify({ users }, null, 2);
  const { error } = await getSupabase().storage.from(bucket())
    .upload(USERS_PATH, body, { upsert: true, contentType: "application/json", cacheControl: "0" });
  if (error) throw new Error(`Could not save users: ${error.message}`);
  usersCache = { users, at: Date.now() };
}

// ---------------------------------------------------------------------------------------
// Passwords
// ---------------------------------------------------------------------------------------

function hashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, 64).toString("hex");
}

function passwordMatches(password, user) {
  const a = Buffer.from(hashPassword(password, user.salt), "hex");
  const b = Buffer.from(user.hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// 10 characters, no look-alikes (0/O, 1/l/I), easy to read out over the phone.
const PW_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
export function generatePassword(length = 10) {
  let out = "";
  for (let i = 0; i < length; i++) out += PW_ALPHABET[crypto.randomInt(PW_ALPHABET.length)];
  return out;
}

function credentialRecord(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  // `v` changes on every password reset, which invalidates that user's existing sessions.
  return { salt, hash: hashPassword(password, salt), v: crypto.randomBytes(6).toString("hex") };
}

export const normalizeUsername = (u) => String(u || "").trim().toLowerCase();

const adminEmail = () => normalizeUsername(process.env.ANALYTICS_ADMIN_EMAIL);

// ---------------------------------------------------------------------------------------
// User management (admin only — callers check that first)
// ---------------------------------------------------------------------------------------

export class UserError extends Error {}

export async function listUsers() {
  const users = await loadUsers({ fresh: true });
  return users.map((u) => ({
    username: u.username, createdAt: u.createdAt, passwordSetAt: u.passwordSetAt || u.createdAt,
    inventoryAccess: Boolean(u.inventory), inventorySetAt: u.inventory ? u.inventory.setAt || null : null,
    accStoreAccess: Boolean(u.accStore), accStoreSetAt: u.accStore ? u.accStore.setAt || null : null,
    parentWiseAccess: Boolean(u.parentWise), parentWiseSetAt: u.parentWise ? u.parentWise.setAt || null : null,
    isAdmin: Boolean(u.admin), adminSince: u.admin ? u.adminSince || null : null,
  }));
}

export async function createUser(rawUsername, rawPassword) {
  const username = normalizeUsername(rawUsername);
  if (!USERNAME_RE.test(username)) throw new UserError("ID must be 3–40 characters: letters, numbers, . _ - @");
  if (username === adminEmail()) throw new UserError("That ID is the admin login.");
  const password = rawPassword ? String(rawPassword) : generatePassword();
  if (password.length < MIN_PASSWORD) throw new UserError(`Password must be at least ${MIN_PASSWORD} characters.`);

  const users = await loadUsers({ fresh: true });
  if (users.some((u) => u.username === username)) throw new UserError("A user with this ID already exists.");
  const now = new Date().toISOString();
  await saveUsers([...users, { username, ...credentialRecord(password), createdAt: now, passwordSetAt: now }]);
  return { username, password };
}

export async function resetPassword(rawUsername, rawPassword) {
  const username = normalizeUsername(rawUsername);
  const password = rawPassword ? String(rawPassword) : generatePassword();
  if (password.length < MIN_PASSWORD) throw new UserError(`Password must be at least ${MIN_PASSWORD} characters.`);
  const users = await loadUsers({ fresh: true });
  const user = users.find((u) => u.username === username);
  if (!user) throw new UserError("No user with this ID.");
  const next = users.map((u) => (u === user ? { ...u, ...credentialRecord(password), passwordSetAt: new Date().toISOString() } : u));
  await saveUsers(next);
  return { username, password };
}

export async function deleteUser(rawUsername) {
  const username = normalizeUsername(rawUsername);
  const users = await loadUsers({ fresh: true });
  if (!users.some((u) => u.username === username)) throw new UserError("No user with this ID.");
  await saveUsers(users.filter((u) => u.username !== username));
}

// The env-var admin login (shown on /admin as the main admin; can't be changed there).
export const mainAdminLogin = () => adminEmail();

// Give (makeAdmin = true) or take away a user's admin rights. Takes effect on their next request
// (within the 30-second users cache) — no need to sign in again.
export async function setUserAdmin(rawUsername, makeAdmin) {
  const username = normalizeUsername(rawUsername);
  const users = await loadUsers({ fresh: true });
  const user = users.find((u) => u.username === username);
  if (!user) throw new UserError("No user with this ID.");
  await saveUsers(users.map((u) => {
    if (u !== user) return u;
    if (makeAdmin) return { ...u, admin: true, adminSince: u.admin ? u.adminSince : new Date().toISOString() };
    const { admin, adminSince, ...rest } = u;
    return rest;
  }));
  return { username, isAdmin: Boolean(makeAdmin) };
}

// For the login response: does this dashboard user have admin rights?
export async function isUserAdmin(username) {
  const user = (await loadUsers()).find((u) => u.username === username);
  return Boolean(user && user.admin);
}

// ---------------------------------------------------------------------------------------
// Protected sections — per user, managed by the admin on /admin
// ---------------------------------------------------------------------------------------
// Diamond & LGD Inventory, ACC STORE REPORT (Store Operation) and Parent Wise are hidden from everyone
// except the users the admin gives access to. Each such user has their OWN password for that section,
// scrypt-hashed like the login password and stored on their record under the section's field
// (`inventory` / `accStore` / `parentWise`).
// Its `v` changes on every reset, so resetting or removing it ends that user's unlocked sessions
// for the section (within the 30-second users cache). Admins always have access, without one.

export const SECTIONS = {
  inventory: { field: "inventory", label: "Diamond & LGD Inventory" },
  accStore: { field: "accStore", label: "Store Operation" },
  parentWise: { field: "parentWise", label: "Parent Wise" },
};

function sectionField(section) {
  const s = SECTIONS[section];
  if (!s) throw new UserError("Unknown section.");
  return s.field;
}

// Give access / set a new section password (generated if blank). Returns { username, password }.
export async function setSectionPassword(section, rawUsername, rawPassword) {
  const field = sectionField(section);
  const username = normalizeUsername(rawUsername);
  const password = rawPassword ? String(rawPassword) : generatePassword();
  if (password.length < MIN_PASSWORD) throw new UserError(`Password must be at least ${MIN_PASSWORD} characters.`);
  const users = await loadUsers({ fresh: true });
  const user = users.find((u) => u.username === username);
  if (!user) throw new UserError("No user with this ID.");
  const cred = { ...credentialRecord(password), setAt: new Date().toISOString() };
  await saveUsers(users.map((u) => (u === user ? { ...u, [field]: cred } : u)));
  return { username, password };
}

export async function revokeSectionAccess(section, rawUsername) {
  const field = sectionField(section);
  const username = normalizeUsername(rawUsername);
  const users = await loadUsers({ fresh: true });
  const user = users.find((u) => u.username === username);
  if (!user) throw new UserError("No user with this ID.");
  await saveUsers(users.map((u) => {
    if (u !== user) return u;
    const { [field]: _removed, ...rest } = u;
    return rest;
  }));
}

// The user's credential for a section ({ salt, hash, v, setAt }), or null when they have no access.
export async function getSectionCredential(section, username, { fresh = false } = {}) {
  const field = sectionField(section);
  const user = (await loadUsers({ fresh })).find((u) => u.username === username);
  return user && user[field] ? user[field] : null;
}

// The credential when `password` is this user's password for the section, otherwise null.
export async function verifySectionPassword(section, username, password) {
  if (!password) return null;
  const cred = await getSectionCredential(section, username, { fresh: true });
  return cred && passwordMatches(password, cred) ? cred : null;
}

// For the session / login responses: may this signed-in user see the section at all?
export async function hasSectionAccess(section, user) {
  if (!user) return false;
  if (user.isAdmin) return true;
  return Boolean(await getSectionCredential(section, user.username));
}

// Diamond & LGD Inventory — the original names, kept for the inventory code.
export const setInventoryPassword = (username, password) => setSectionPassword("inventory", username, password);
export const revokeInventoryAccess = (username) => revokeSectionAccess("inventory", username);
export const getInventoryCredential = (username, opts) => getSectionCredential("inventory", username, opts);
export const verifyInventoryPassword = (username, password) => verifySectionPassword("inventory", username, password);
export const hasInventoryAccess = (user) => hasSectionAccess("inventory", user);

// ---------------------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------------------

function getSecret() {
  const secret = process.env.ANALYTICS_SESSION_SECRET;
  if (!secret) throw new Error("ANALYTICS_SESSION_SECRET is not set — see README.md.");
  return secret;
}

const sign = (body) => crypto.createHmac("sha256", getSecret()).update(`jd-dashboard:${body}`).digest("base64url");

function createToken(claims) {
  const body = Buffer.from(JSON.stringify({ ...claims, exp: Date.now() + SESSION_TTL_MS }), "utf8").toString("base64url");
  return `${body}.${sign(body)}`;
}

function readToken(token) {
  if (!token || typeof token !== "string" || !token.includes(".")) return null;
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const a = Buffer.from(signature);
  const b = Buffer.from(sign(body));
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    return typeof claims.exp === "number" && Date.now() < claims.exp ? claims : null;
  } catch {
    return null;
  }
}

// Secure only over real HTTPS (Vercel sets x-forwarded-proto) — a Secure cookie would be
// silently dropped on the plain-http LAN server, leaving users stuck at the login page.
function isHttps(req) {
  return req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket?.encrypted);
}

function cookie(req, value, maxAgeSec) {
  const attrs = [`${COOKIE_NAME}=${encodeURIComponent(value)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${maxAgeSec}`];
  if (isHttps(req)) attrs.push("Secure");
  return attrs.join("; ");
}

// Appends rather than overwrites, so it can sit alongside the /analytics admin cookie.
function appendSetCookie(res, value) {
  const prev = res.getHeader("Set-Cookie");
  res.setHeader("Set-Cookie", prev ? [...(Array.isArray(prev) ? prev : [prev]), value] : value);
}

export function setUserSessionCookie(req, res, claims) {
  appendSetCookie(res, cookie(req, createToken(claims), Math.floor(SESSION_TTL_MS / 1000)));
}

export function clearUserSessionCookie(req, res) {
  appendSetCookie(res, cookie(req, "", 0));
}

// Who is signed in: { username, isAdmin } or null. A user's session dies as soon as they are
// deleted or their password is reset (checked against the users store, cached 30s).
export async function getSessionUser(req) {
  const claims = readToken(parseCookies(req)[COOKIE_NAME]);
  if (claims?.r === "admin") return { username: claims.u, isAdmin: true };
  if (claims?.r === "user") {
    const user = (await loadUsers()).find((u) => u.username === claims.u);
    if (user && user.v === claims.v) return { username: user.username, isAdmin: Boolean(user.admin) };
  }
  // Signed in on /analytics only — the admin is the admin either way.
  if (isAdminRequest(req)) return { username: adminEmail(), isAdmin: true };
  return null;
}

// Returns the session claims for a correct ID + password, or null.
export async function verifyLogin(rawUsername, password) {
  const username = normalizeUsername(rawUsername);
  if (!username || !password) return null;
  let isAdmin = false;
  try { isAdmin = checkCredentials(username, password); } catch { /* admin env not set — users can still sign in */ }
  if (isAdmin) return { u: username, r: "admin" };
  const user = (await loadUsers({ fresh: true })).find((u) => u.username === username);
  if (user && passwordMatches(password, user)) return { u: user.username, r: "user", v: user.v };
  return null;
}

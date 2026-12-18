// Fetches the Diamond & LGD report figures from /api/inventory/summary (lib/inventoryFile.js).
// Re-checks every minute — the server only re-reads the Excel file when it has changed —
// and again whenever the optional `refreshToken` changes (nothing passes one at the moment).
//
// Access is per user (lib/inventoryLock.js, set by the admin on /admin): users without access get
// 403 { noAccess } -> status "noaccess"; users with access get 403 { locked } -> status "locked"
// until they enter their own inventory password. unlock() / lock() switch it.
import { useState, useEffect, useCallback } from "react";
import { useSession } from "../auth/session.js";

const POLL_MS = 60_000;

export function useInventoryReport({ enabled = true, refreshToken = 0 } = {}) {
  const { expired } = useSession();
  // status: loading | ready | error | locked | noaccess. Once a report has loaded, a failed refresh
  // keeps it on screen and only sets `warning` — but becoming locked or losing access hides it.
  const [state, setState] = useState({ status: "loading", report: null, error: "", warning: "" });

  const load = useCallback(async () => {
    const keepOrFail = (message) => setState((s) => (s.report
      ? { ...s, warning: message }
      : { status: "error", report: null, error: message, warning: "" }));
    try {
      const res = await fetch("/api/inventory/summary", { cache: "no-store" });
      if (res.status === 401) { expired(); return; }
      const body = await res.json().catch(() => null);
      if (!body) return keepOrFail("This server doesn't provide the inventory report. Open the dashboard from the office server (npm run dev / npm run preview).");
      if (res.status === 403 && (body.locked || body.noAccess)) {
        setState({ status: body.noAccess ? "noaccess" : "locked", report: null, error: body.error || "", warning: "" });
        return;
      }
      if (!res.ok || !body.found) return keepOrFail(body.error || `The report request failed (${res.status}).`);
      setState({ status: "ready", report: body, error: "", warning: body.stale ? body.warning || "" : "" });
    } catch (e) {
      keepOrFail("Could not reach the dashboard server to load the inventory report.");
    }
  }, [expired]);

  useEffect(() => {
    if (!enabled) return undefined;
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [enabled, load, refreshToken]);

  const retry = useCallback(() => {
    setState((s) => (s.report ? s : { ...s, status: "loading", error: "", warning: "" }));
    load();
  }, [load]);

  // Returns "" on success, otherwise the message to show under the password box.
  const unlock = useCallback(async (password) => {
    try {
      const res = await fetch("/api/inventory/unlock", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      if (res.status === 401) { expired(); return ""; } // signed out meanwhile
      const body = await res.json().catch(() => ({}));
      if (body.noAccess) { await load(); return ""; } // access was removed meanwhile
      if (!res.ok) return body.error || "Could not unlock. Please try again.";
      setState((s) => ({ ...s, status: "loading", error: "" }));
      await load();
      return "";
    } catch {
      return "Could not reach the server.";
    }
  }, [expired, load]);

  const lock = useCallback(async () => {
    try { await fetch("/api/inventory/lock", { method: "POST" }); } catch { /* the reload below still re-checks */ }
    await load();
  }, [load]);

  return { ...state, retry, unlock, lock };
}

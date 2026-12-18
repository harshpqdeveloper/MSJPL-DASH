// Fetches the Diamond & LGD report figures from /api/inventory/summary (lib/inventoryFile.js).
// Re-checks every minute — the server only re-reads the Excel file when it has changed —
// and again whenever `refreshToken` changes (the header's refresh button).
//
// The page has its own password (lib/inventoryLock.js): while it isn't entered the server
// answers 403 { locked: true } and status is "locked"; unlock() / lock() switch it.
import { useState, useEffect, useCallback } from "react";
import { useSession } from "../auth/session.js";

const POLL_MS = 60_000;

export function useInventoryReport({ enabled = true, refreshToken = 0 } = {}) {
  const { expired } = useSession();
  // status: loading | ready | error | locked. Once a report has loaded, a failed refresh keeps it
  // on screen and only sets `warning` — but becoming locked always hides it.
  const [state, setState] = useState({ status: "loading", report: null, error: "", warning: "", configured: true });

  const load = useCallback(async () => {
    const keepOrFail = (message) => setState((s) => (s.report
      ? { ...s, warning: message }
      : { status: "error", report: null, error: message, warning: "", configured: true }));
    try {
      const res = await fetch("/api/inventory/summary", { cache: "no-store" });
      if (res.status === 401) { expired(); return; }
      const body = await res.json().catch(() => null);
      if (!body) return keepOrFail("This server doesn't provide the inventory report. Open the dashboard from the office server (npm run dev / npm run preview).");
      if (res.status === 403 && body.locked) {
        setState({ status: "locked", report: null, error: body.error || "", warning: "", configured: body.configured !== false });
        return;
      }
      if (!res.ok || !body.found) return keepOrFail(body.error || `The report request failed (${res.status}).`);
      setState({ status: "ready", report: body, error: "", warning: body.stale ? body.warning || "" : "", configured: true });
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

// Fetches the Diamond & LGD report figures from /api/inventory/summary (lib/inventoryFile.js).
// Re-checks every minute — the server only re-reads the Excel file when it has changed —
// and again whenever `refreshToken` changes (the header's refresh button).
import { useState, useEffect, useCallback } from "react";
import { useSession } from "../auth/session.js";

const POLL_MS = 60_000;

export function useInventoryReport({ enabled = true, refreshToken = 0 } = {}) {
  const { expired } = useSession();
  // status: loading | ready | error. Once a report has loaded, a failed refresh keeps it on
  // screen and only sets `warning`.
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
    setState((s) => (s.report ? s : { status: "loading", report: null, error: "", warning: "" }));
    load();
  }, [load]);

  return { ...state, retry };
}

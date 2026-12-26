// Loads the Parent Wise data from /api/inventory/parent-wise-*. On the office server that reads the
// report share directly; on the website it reads the copy the office PC uploads
// (lib/parentWiseCloud.js), and the report then carries `uploadedAt`.
//
// `date` is the date the user picked (DD-MM-YYYY), or null to follow the newest report. While
// following, a new daily report is picked up automatically (dates are re-checked every minute);
// a picked older date stays put. The shown report is re-read every minute too, so a re-saved file
// shows up without a reload. Figures are cleared when the date changes, so one day's numbers are
// never shown under another day's label.
//
// Access is per user (lib/sectionLock.js, set by the admin on /admin): without access the server
// answers 403 { noAccess } -> gate "noaccess"; with access but before the user's own Parent Wise
// password is entered, 403 { locked } -> gate "locked". No figures are kept while gated.
import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "../auth/session.js";

const POLL_MS = 60_000;
const API = "/api/inventory/parent-wise-";
export const PW_NOT_HERE = "The Parent Wise service isn't responding right now. Please try again in a minute.";

const EMPTY_REPORT = { status: "idle", data: null, error: "", forDate: null };

// 401 -> signed out; a non-JSON answer means the data service didn't answer (`notHere`);
// 403 locked / noAccess come back as `gate`.
async function getJson(url, expired) {
  let res;
  try {
    res = await fetch(url, { cache: "no-store" });
  } catch {
    return { error: "Could not reach the dashboard server." };
  }
  if (res.status === 401) { expired(); return { error: "Signed out", signedOut: true }; }
  const body = await res.json().catch(() => null);
  if (!body) return { error: PW_NOT_HERE, notHere: true };
  if (res.status === 403 && (body.locked || body.noAccess)) return { gate: body.noAccess ? "noaccess" : "locked", error: body.error };
  if (!res.ok || body.found === false) return { error: body.error || `Request failed (${res.status}).`, body };
  return { body };
}

export function useParentWise({ date, onDateChange }) {
  const { expired } = useSession();
  const [datesState, setDatesState] = useState({ status: "loading", dates: [], latest: null, error: "", notHere: false, gate: null });
  const [reportState, setReportState] = useState(EMPTY_REPORT);
  const [refreshing, setRefreshing] = useState(false);
  const reqId = useRef(0);

  // Locked or no access: forget every figure and show the gate.
  const closeGate = useCallback((gate, error) => {
    reqId.current++; // drop any report request still in flight
    setReportState(EMPTY_REPORT);
    setDatesState({ status: "gate", dates: [], latest: null, error: error || "", notHere: false, gate });
  }, []);

  const loadDates = useCallback(async (fresh = false) => {
    const r = await getJson(`${API}dates${fresh ? "?fresh=1" : ""}`, expired);
    if (r.signedOut) return;
    if (r.gate) { closeGate(r.gate, r.error); return; }
    if (r.error) {
      setDatesState((s) => ({ ...s, status: "error", error: r.error, notHere: Boolean(r.notHere), gate: null }));
      return;
    }
    setDatesState({ status: "ok", dates: r.body.dates, latest: r.body.latest, error: "", notHere: false, gate: null });
  }, [expired, closeGate]);

  // The date shown: the picked one if it is still there (and readable), else the newest.
  const effectiveDate = datesState.status === "ok"
    ? (date && datesState.dates.some((d) => d.date === date && !d.invalid) ? date : datesState.latest)
    : null;

  const loadReport = useCallback(async (d, fresh = false) => {
    if (!d) return;
    const id = ++reqId.current;
    setReportState((s) => (s.forDate === d ? { ...s, status: s.data ? s.status : "loading" } : { status: "loading", data: null, error: "", forDate: d }));
    const r = await getJson(`${API}report?date=${encodeURIComponent(d)}${fresh ? "&fresh=1" : ""}`, expired);
    if (id !== reqId.current || r.signedOut) return; // a newer request superseded this one
    if (r.gate) { closeGate(r.gate, r.error); return; }
    if (r.error) {
      setReportState((s) => ({ ...s, status: "error", error: r.error, forDate: d, data: s.forDate === d ? s.data : null }));
      return;
    }
    setReportState({ status: "ok", data: r.body, error: "", forDate: d });
  }, [expired, closeGate]);

  useEffect(() => {
    loadDates();
    const t = setInterval(() => loadDates(), POLL_MS);
    return () => clearInterval(t);
  }, [loadDates]);

  useEffect(() => {
    if (!effectiveDate) return undefined;
    loadReport(effectiveDate);
    const t = setInterval(() => loadReport(effectiveDate), POLL_MS);
    return () => clearInterval(t);
  }, [effectiveDate, loadReport]);

  // Coming back to the tab (browsers slow down timers in background tabs) checks for a new report
  // at once instead of waiting for the next minute; at most every 15 s.
  const lastWake = useRef(0);
  useEffect(() => {
    const wake = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastWake.current < 15_000) return;
      lastWake.current = Date.now();
      loadDates();
      if (effectiveDate) loadReport(effectiveDate);
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("focus", wake);
    return () => { document.removeEventListener("visibilitychange", wake); window.removeEventListener("focus", wake); };
  }, [loadDates, loadReport, effectiveDate]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadDates(true);
      if (effectiveDate) await loadReport(effectiveDate, true);
    } finally {
      setRefreshing(false);
    }
  }, [loadDates, loadReport, effectiveDate]);

  // Returns "" on success, otherwise the message to show under the password box.
  const unlock = useCallback(async (password) => {
    try {
      const res = await fetch(`${API}unlock`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }),
      });
      if (res.status === 401) { expired(); return ""; } // signed out meanwhile
      const body = await res.json().catch(() => ({}));
      if (body.noAccess) { closeGate("noaccess", body.error); return ""; } // access was removed meanwhile
      if (!res.ok) return body.error || "Could not unlock. Please try again.";
      setDatesState((s) => ({ ...s, status: "loading", gate: null, error: "" }));
      await loadDates();
      return "";
    } catch {
      return "Could not reach the server.";
    }
  }, [expired, closeGate, loadDates]);

  const lock = useCallback(async () => {
    closeGate("locked");
    try { await fetch(`${API}lock`, { method: "POST" }); } catch { /* the next check re-asks the server */ }
    await loadDates();
  }, [closeGate, loadDates]);

  // Picking the newest date means "follow the newest" again.
  const selectDate = useCallback((d) => onDateChange(d === datesState.latest ? null : d), [onDateChange, datesState.latest]);

  const data = reportState.forDate === effectiveDate ? reportState.data : null;
  let status = "loading";
  if (datesState.status === "gate") status = datesState.gate;
  else if (datesState.status === "error") status = "failed";
  else if (data) status = "ok";
  else if (reportState.status === "error") status = "failed";

  return {
    status,
    gate: datesState.gate,
    error: datesState.status === "error" || datesState.status === "gate" ? datesState.error : reportState.status === "error" ? reportState.error : "",
    notHere: datesState.notHere,
    dates: datesState.dates,
    latest: datesState.latest,
    following: !date || date === datesState.latest,
    effectiveDate,
    data,
    staleError: data && reportState.status === "error" ? reportState.error : "",
    refreshing,
    refresh,
    selectDate,
    unlock,
    lock,
  };
}

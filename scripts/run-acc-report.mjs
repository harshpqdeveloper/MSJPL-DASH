// Makes missing Store Operation report files with the Acc report program (Acc_Report_Automation.exe).
//
// That program drives Acc.exe on the screen, so it fails while the PC is locked (Windows won't
// bring its window to the front) — e.g. every night run. This script is the safe way to start it:
//   * checks yesterday and the 2 days before; does nothing for a day whose three reports are
//     already in ACC STORE REPORT\DD-MM-YYYY\ (and only makes the missing ones otherwise)
//   * PC locked -> skips at once (exit 0); the next unlock / hourly retry makes them
//   * always runs the program with `run`, so it never waits for Enter
//   * never runs two copies at once; gives up on a day after 3 failed tries while unlocked, so it
//     doesn't keep opening windows when a report can't be made
// Started by the JemmySoft automation (run-acc-report-if-missing.bat, last program) and by the
// Windows task "MSJPL Acc Report Retry" (when the PC is unlocked, at log-on and every hour at :30).
// History: logs\acc-report-run.log
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolveAccStoreDir, findDayReports, REPORT_KEYS } from "../lib/accStoreFile.js";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ACC_EXE = process.env.ACC_REPORT_EXE
  || path.join(os.homedir(), "Desktop", "ACC REPORT GENRATOR", "Acc_Report_Automation", "dist", "Acc_Report_Automation.exe");
const DAYS_BACK = Number(process.env.ACC_REPORT_DAYS_BACK || 3);   // yesterday + 2 days before
const MAX_TRIES = 3;                                                // per day, while unlocked
const RUN_TIMEOUT_MS = 20 * 60_000;
const LOGS = process.env.ACC_REPORT_LOGS_DIR || path.join(projectRoot, "logs");
const LOG = path.join(LOGS, "acc-report-run.log");
const STATE = path.join(LOGS, "acc-report-retry-state.json");
const LOCK = path.join(LOGS, "acc-report-run.lock");
const ACC_KEY = { stock: "Report_1", receipt: "Report_2", consumption: "Report_3" }; // the Acc program's report keys
const NAMES = { stock: "Product Stock Ledger", receipt: "Material Receipt Report", consumption: "Consumption Statement" };

const stamp = () => new Date().toLocaleString("en-IN");
function log(msg) {
  const line = `${stamp()} ${msg}`;
  console.log(line);
  try { fs.mkdirSync(path.dirname(LOG), { recursive: true }); fs.appendFileSync(LOG, line + "\n"); } catch { /* console only */ }
}
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return d; } };
const pad = (n) => String(n).padStart(2, "0");
const ddmmyyyy = (d) => `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`;

// --from-task (the retry task): don't start while the JemmySoft automation is in the middle of a run —
// both drive windows on the screen. It writes logs\run_<start>.log when a run starts and a line in
// run_history.csv when it ends, so a run log newer than the history = a run in progress (max 90 min).
const FROM_TASK = process.argv.includes("--from-task");
const JEMMY_LOGS = process.env.JEMMY_AUTOMATION_LOGS || path.join(os.homedir(), "Desktop", "logs");
function jemmyRunActive() {
  try {
    const ended = fs.statSync(path.join(JEMMY_LOGS, "run_history.csv"), { throwIfNoEntry: false })?.mtimeMs || 0;
    const started = fs.readdirSync(JEMMY_LOGS)
      .map((n) => n.match(/^run_(\d{4})-(\d\d)-(\d\d)_(\d\d)-(\d\d)-(\d\d)\.log$/)).filter(Boolean)
      .map((m) => new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime())
      .reduce((a, b) => Math.max(a, b), 0);
    return started > ended && Date.now() - started < 90 * 60_000;
  } catch { return false; }
}

// Locked (or at the sign-in screen): Windows runs LogonUI.exe only then.
function pcLocked() {
  if (process.env.ACC_REPORT_ASSUME_LOCKED) return process.env.ACC_REPORT_ASSUME_LOCKED === "1";
  const r = spawnSync("tasklist", ["/FI", "IMAGENAME eq LogonUI.exe", "/NH"], { encoding: "utf8", windowsHide: true });
  return /LogonUI\.exe/i.test(r.stdout || "");
}

// One copy at a time (the JemmySoft run and the retry task can meet).
function takeLock() {
  try {
    fs.mkdirSync(path.dirname(LOCK), { recursive: true });
    const fd = fs.openSync(LOCK, "wx");
    fs.writeSync(fd, String(process.pid));
    fs.closeSync(fd);
    return true;
  } catch {
    const age = Date.now() - (fs.statSync(LOCK, { throwIfNoEntry: false })?.mtimeMs || 0);
    if (age > RUN_TIMEOUT_MS + 60_000) { fs.rmSync(LOCK, { force: true }); return takeLock(); } // left over from a crash
    return false;
  }
}

async function missingFor(date) {
  const dir = path.join(resolveAccStoreDir(projectRoot), date);
  const found = fs.existsSync(dir) ? await findDayReports(dir) : {};
  return REPORT_KEYS.filter((k) => !found[k]);
}

async function main() {
  const today = new Date();
  const days = [];
  for (let back = DAYS_BACK; back >= 1; back--) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - back);
    const missing = await missingFor(ddmmyyyy(d));
    if (missing.length) days.push({ date: ddmmyyyy(d), missing });
  }
  if (!days.length) { console.log(stamp(), "A/C reports for the last days are all there; nothing to do."); return 0; }

  const state = readJson(STATE, {});
  const todo = days.filter((d) => (state[d.date]?.tries || 0) < MAX_TRIES);
  for (const d of days.filter((x) => !todo.includes(x))) console.log(stamp(), `${d.date}: gave up after ${MAX_TRIES} failed tries (missing: ${d.missing.map((k) => NAMES[k]).join(", ")}). Run the Acc report program by hand.`);
  if (!todo.length) return 0;

  if (pcLocked()) {
    log(`PC is locked; can't make the A/C reports now (missing ${todo.map((d) => d.date).join(", ")}). Will retry after unlock.`);
    return 0;
  }
  if (FROM_TASK && jemmyRunActive()) {
    log(`The JemmySoft automation is running right now; the A/C reports (missing ${todo.map((d) => d.date).join(", ")}) are made at its end or at the next retry.`);
    return 0;
  }
  if (!fs.existsSync(ACC_EXE)) { log(`Acc report program not found: ${ACC_EXE}`); return 1; }
  if (!takeLock()) { console.log(stamp(), "The Acc report program is already running; skipped."); return 0; }

  let failed = 0;
  try {
    for (const d of todo) {
      const runs = d.missing.length === REPORT_KEYS.length ? [[]] : d.missing.map((k) => ["--report", ACC_KEY[k]]);
      for (const extra of runs) {
        const args = ["run", "--date", d.date, ...extra];
        log(`${d.date}: making ${extra.length ? NAMES[d.missing[runs.indexOf(extra)]] : "all three A/C reports"} (Acc_Report_Automation.exe ${args.join(" ")})`);
        const [cmd, cmdArgs] = /\.m?js$/i.test(ACC_EXE) ? [process.execPath, [ACC_EXE, ...args]] : [ACC_EXE, args]; // .mjs = test stand-in
        const r = spawnSync(cmd, cmdArgs, { cwd: path.dirname(ACC_EXE), encoding: "utf8", timeout: RUN_TIMEOUT_MS, windowsHide: false });
        const tail = `${r.stdout || ""}${r.stderr || ""}`.trim().split(/\r?\n/).filter((l) => /SUCCESS|FAILED|RUN finished|error/i.test(l)).slice(-4).join(" | ");
        if (r.status === 0) log(`${d.date}: done. ${tail}`);
        else { failed++; log(`${d.date}: FAILED (exit ${r.status ?? r.signal ?? r.error?.code}). ${tail}`); }
      }
      const still = await missingFor(d.date);
      if (still.length) state[d.date] = { tries: (state[d.date]?.tries || 0) + 1, at: new Date().toISOString(), missing: still };
      else delete state[d.date];
    }
  } finally {
    fs.rmSync(LOCK, { force: true });
    // keep only recent days in the state
    for (const k of Object.keys(state)) if (!days.some((d) => d.date === k)) delete state[k];
    try { fs.writeFileSync(STATE, JSON.stringify(state, null, 1)); } catch { /* next run starts fresh */ }
  }
  return failed ? 1 : 0;
}

process.exitCode = await main();

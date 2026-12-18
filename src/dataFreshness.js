// Is the dashboard's "Data as of" date behind today? Used for the red
// "(Dashboard Not Updated – PC Is Locked)" note in the header.
//
// Both dates are plain calendar days ("YYYY-MM-DD"): the data date comes from the Excel
// (meta.asOf in parseWorkbook.js) and "today" from the viewer's local clock. Only the day
// is compared — never times — so month-end and year-end work naturally (e.g. 2026-12-31 is
// before 2027-01-01).

// "2026-12-18" -> 20261218, or null for anything that isn't a real calendar day
// (missing, wrong format, or impossible like 2026-02-30).
export function dayNumber(ymd) {
  if (typeof ymd !== "string") return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const check = new Date(y, mo - 1, d);
  if (check.getFullYear() !== y || check.getMonth() !== mo - 1 || check.getDate() !== d) return null;
  return y * 10000 + mo * 100 + d;
}

// true only when both dates are valid and the data date is an earlier day than today.
// A missing or invalid date never shows the warning (it can't be called out of date).
export function isDataDateBehind(dataYmd, todayYmd) {
  const data = dayNumber(dataYmd);
  const today = dayNumber(todayYmd);
  return data != null && today != null && data < today;
}

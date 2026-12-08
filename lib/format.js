// Date/time helpers. All times are shown in Saudi time (Asia/Riyadh).
export const TZ = "Asia/Riyadh";

export function fmtTime(value) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function fmtDate(value) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short", year: "numeric" }).format(new Date(value));
}

export function fmtDateTime(value) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  }).format(new Date(value));
}

export function fmtDay(value) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(new Date(value));
}

// "08:00:00" -> "08:00"
export function shortTime(t) {
  return String(t).slice(0, 5);
}

// Start and end of "today" in Riyadh, as ISO strings (for queries)
export function riyadhDayRange(offsetDays = 0) {
  const now = new Date();
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  // Riyadh is UTC+3 all year (no daylight saving)
  const start = new Date(`${parts}T00:00:00+03:00`);
  start.setUTCDate(start.getUTCDate() + offsetDays);
  const end = new Date(start);
  end.setUTCDate(end.getUTCDate() + 1);
  return { start: start.toISOString(), end: end.toISOString() };
}

export function todayISODate() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function ageFrom(dob) {
  if (!dob) return null;
  const d = new Date(dob);
  const n = new Date();
  let age = n.getFullYear() - d.getFullYear();
  if (n.getMonth() < d.getMonth() || (n.getMonth() === d.getMonth() && n.getDate() < d.getDate())) age--;
  return age;
}

export function adherenceTone(rate) {
  if (rate === null || rate === undefined) return "slate";
  if (rate >= 80) return "green";
  if (rate >= 60) return "amber";
  return "red";
}

// Request-time helpers (server components call these once per request)
export function nowISO() {
  return new Date().toISOString();
}
export function nowMs() {
  return Date.now();
}
export function hoursAgoISO(h) {
  return new Date(Date.now() - h * 3600000).toISOString();
}
export function daysAgoISO(d) {
  return new Date(Date.now() - d * 86400000).toISOString();
}
// Riyadh calendar dates (YYYY-MM-DD) for the last n days, oldest first
export function lastNDays(n) {
  const out = [];
  for (let i = n - 1; i >= 0; i--) {
    out.push(new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(Date.now() - i * 86400000)));
  }
  return out;
}

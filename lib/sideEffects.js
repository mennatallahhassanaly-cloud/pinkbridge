// Post-chemotherapy side-effect monitoring: shared constants, validation and
// trend helpers. Plain functions with no secrets, used by the patient form
// (client), the server actions (server) and the tests.
//
// The database (supabase/migrations/006_side_effect_monitoring.sql) applies
// the same rules again; these checks only give a quicker, clearer message.
//
// SAFETY: nothing here classifies a symptom or severity as dangerous. No
// clinician-approved alert rules exist yet, so there are no thresholds.

export const SYMPTOMS = [
  "nausea", "vomiting", "fatigue", "pain", "appetite_loss",
  "mouth_sores", "diarrhea", "constipation",
];
export const OTHER = "other";
export const ALL_SYMPTOMS = [...SYMPTOMS, OTHER];
export const TRENDS = ["improving", "stable", "worsening"];
export const MAX_NOTE = 500;
export const MAX_SESSION_NOTE = 300;
export const MAX_OTHER_LABEL = 80;
export const CHECKIN_BACKDATE_DAYS = 14;

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// Whole days between two YYYY-MM-DD dates (b - a).
export function daysBetween(a, b) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
}

export function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function isDate(v) {
  return typeof v === "string" && ISO.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) &&
    new Date(`${v}T00:00:00Z`).toISOString().slice(0, 10) === v;
}

// Reads the check-in form. Field names:
//   checkin_date, session_id, note,
//   sev_<symptom>, onset_<symptom>, trend_<symptom>  (for each of SYMPTOMS and "other")
//   other_label
// `get(name)` returns the raw string (FormData.get or a plain object lookup).
// Returns { value: { checkinDate, sessionId, note, entries }, errors: { field: key } }.
// Error values are dictionary keys under sideEffects.errors.
export function parseCheckin(get, today) {
  const errors = {};
  const s = (name) => {
    const v = get(name);
    return v === null || v === undefined ? "" : String(v).trim();
  };

  const checkinDate = s("checkin_date");
  if (!isDate(checkinDate)) errors.checkin_date = "dateRequired";
  else if (checkinDate > today) errors.checkin_date = "dateFuture";
  else if (daysBetween(checkinDate, today) > CHECKIN_BACKDATE_DAYS) errors.checkin_date = "dateTooOld";

  const sessionId = s("session_id") || null;
  if (sessionId && !/^[0-9a-f-]{36}$/i.test(sessionId)) errors.session_id = "sessionInvalid";

  const note = s("note");
  if (note.length > MAX_NOTE) errors.note = "noteTooLong";

  const entries = [];
  for (const symptom of ALL_SYMPTOMS) {
    const raw = s(`sev_${symptom}`);
    let label = null;
    if (symptom === OTHER) {
      label = s("other_label");
      // "Other" is optional: skip it entirely when nothing was entered.
      if (!label && (raw === "" || raw === "0")) continue;
      if (!label) { errors.other_label = "otherLabelRequired"; continue; }
      if (label.length > MAX_OTHER_LABEL) { errors.other_label = "otherLabelTooLong"; continue; }
    }
    if (!/^\d{1,2}$/.test(raw) || Number(raw) > 10) {
      errors[`sev_${symptom}`] = "severityInvalid";
      continue;
    }
    const severity = Number(raw);
    const entry = { symptom, severity, onset_date: null, trend: null };
    if (label) entry.other_label = label;
    if (severity > 0) {
      const onset = s(`onset_${symptom}`);
      const trend = s(`trend_${symptom}`);
      if (!isDate(onset)) errors[`onset_${symptom}`] = "onsetRequired";
      else if (isDate(checkinDate) && onset > checkinDate) errors[`onset_${symptom}`] = "onsetAfterCheckin";
      else if (isDate(checkinDate) && daysBetween(onset, checkinDate) > 365) errors[`onset_${symptom}`] = "onsetTooOld";
      else entry.onset_date = onset;
      if (!TRENDS.includes(trend)) errors[`trend_${symptom}`] = "trendRequired";
      else entry.trend = trend;
    }
    entries.push(entry);
  }
  return { value: { checkinDate, sessionId, note: note || null, entries }, errors };
}

export function parseSession(get, today) {
  const errors = {};
  const s = (name) => String(get(name) ?? "").trim();
  const num = s("session_number");
  const date = s("session_date");
  const note = s("note");
  const time = s("session_time");
  if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errors.session_time = "sessionTimeInvalid";
  if (!/^\d{1,3}$/.test(num) || Number(num) < 1 || Number(num) > 100) errors.session_number = "sessionNumberInvalid";
  if (!isDate(date)) errors.session_date = "sessionDateRequired";
  else if (daysBetween(date, today) > 730 || daysBetween(today, date) > 365) errors.session_date = "sessionDateRange";
  if (note.length > MAX_SESSION_NOTE) errors.note = "noteTooLong";
  return { value: { number: Number(num), date, note: note || null, time: time || null }, errors };
}

// ---------- doctor view helpers ----------

// checkins: [{ id, checkin_date, created_at, symptom_entries: [{symptom, other_label, severity, trend, onset_date}] }]
// Returns, per symptom that appears, the points in date order:
//   { symptom, label, points: [{ date, severity, trend }], latest, previous, change }
// "change" is just latest minus previous (a number); it is not a judgement.
export function symptomSeries(checkins) {
  const sorted = [...(checkins || [])].sort((a, b) =>
    a.checkin_date === b.checkin_date ? String(a.created_at).localeCompare(String(b.created_at)) : a.checkin_date.localeCompare(b.checkin_date));
  const map = new Map();
  for (const c of sorted) {
    for (const e of c.symptom_entries || []) {
      const key = e.symptom === OTHER ? `other:${(e.other_label || "").toLowerCase()}` : e.symptom;
      if (!map.has(key)) map.set(key, { symptom: e.symptom, label: e.other_label || null, points: [] });
      map.get(key).points.push({ date: c.checkin_date, severity: e.severity, trend: e.trend, checkinId: c.id });
    }
  }
  const order = (x) => (ALL_SYMPTOMS.indexOf(x.symptom) === -1 ? 99 : ALL_SYMPTOMS.indexOf(x.symptom));
  return [...map.values()]
    .sort((a, b) => order(a) - order(b))
    .map((s) => {
      const latest = s.points[s.points.length - 1] || null;
      const previous = s.points.length > 1 ? s.points[s.points.length - 2] : null;
      return { ...s, latest, previous, change: latest && previous ? latest.severity - previous.severity : null };
    });
}

// Highest severity recorded in a check-in (for list summaries; not a risk score).
export function maxSeverity(entries) {
  return (entries || []).reduce((m, e) => Math.max(m, e.severity || 0), 0);
}

// Symptoms present (severity > 0) in a check-in, highest first.
export function presentSymptoms(entries) {
  return (entries || []).filter((e) => e.severity > 0).sort((a, b) => b.severity - a.severity);
}

// True when the database has not been set up for this feature yet
// (migration 006 not applied): PostgREST / Postgres "table not found".
export function isMissingTable(error) {
  if (!error) return false;
  const code = String(error.code || "");
  const msg = String(error.message || "");
  return code === "42P01" || code === "PGRST205" || code === "PGRST202" || code === "42883" ||
    /does not exist|could not find the (table|function)|schema cache/i.test(msg);
}

// Offline tests for post-chemotherapy side-effect monitoring (app side).
// No network, no database: pure validation, trend helpers, error and
// notification mapping, and safety wording.
//   npm run test:side-effects
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  SYMPTOMS, ALL_SYMPTOMS, TRENDS, parseCheckin, parseSession, symptomSeries, maxSeverity,
  presentSymptoms, isMissingTable, addDays, daysBetween,
} from "../lib/sideEffects.js";
import { friendlyError } from "../lib/errors.js";
import { renderNotification } from "../lib/notifications.js";
import { createTranslator } from "../lib/i18n/translate.js";
import en from "../lib/i18n/dictionaries/en.js";
import ar from "../lib/i18n/dictionaries/ar.js";

const TODAY = "2026-12-06";
const tEn = createTranslator("en", en);
const tAr = createTranslator("ar", ar);

function form(fields) {
  const base = Object.fromEntries(ALL_SYMPTOMS.map((s) => [`sev_${s}`, "0"]));
  const all = { checkin_date: TODAY, session_id: "", note: "", other_label: "", ...base, ...fields };
  return (k) => (k in all ? all[k] : null);
}

test("the requested symptoms are all present, plus optional other", () => {
  assert.deepEqual(SYMPTOMS, ["nausea", "vomiting", "fatigue", "pain", "appetite_loss", "mouth_sores", "diarrhea", "constipation"]);
  assert.deepEqual(TRENDS, ["improving", "stable", "worsening"]);
});

test("all-zero check-in is valid: 8 entries, no onset/trend, other skipped", () => {
  const { value, errors } = parseCheckin(form({}), TODAY);
  assert.deepEqual(errors, {});
  assert.equal(value.entries.length, 8);
  assert.ok(value.entries.every((e) => e.severity === 0 && e.onset_date === null && e.trend === null));
});

test("present symptom needs onset and trend", () => {
  const { errors } = parseCheckin(form({ sev_nausea: "6" }), TODAY);
  assert.equal(errors.onset_nausea, "onsetRequired");
  assert.equal(errors.trend_nausea, "trendRequired");
  const ok = parseCheckin(form({ sev_nausea: "6", onset_nausea: "2026-12-04", trend_nausea: "worsening" }), TODAY);
  assert.deepEqual(ok.errors, {});
  assert.deepEqual(ok.value.entries.find((e) => e.symptom === "nausea"), { symptom: "nausea", severity: 6, onset_date: "2026-12-04", trend: "worsening" });
});

test("severity must be a whole number 0-10", () => {
  for (const bad of ["11", "-1", "3.5", "abc", "", "100"]) {
    assert.equal(parseCheckin(form({ sev_pain: bad }), TODAY).errors.sev_pain, "severityInvalid", `accepted ${bad}`);
  }
  assert.deepEqual(parseCheckin(form({ sev_pain: "10", onset_pain: TODAY, trend_pain: "stable" }), TODAY).errors, {});
});

test("dates: no future check-in, max 14 days back, onset not after check-in", () => {
  assert.equal(parseCheckin(form({ checkin_date: "2026-12-07" }), TODAY).errors.checkin_date, "dateFuture");
  assert.equal(parseCheckin(form({ checkin_date: "2026-11-21" }), TODAY).errors.checkin_date, "dateTooOld");
  assert.deepEqual(parseCheckin(form({ checkin_date: "2026-11-22" }), TODAY).errors, {});
  assert.equal(parseCheckin(form({ checkin_date: "2026-02-30" }), TODAY).errors.checkin_date, "dateRequired");
  const r = parseCheckin(form({ checkin_date: "2026-12-05", sev_pain: "3", onset_pain: "2026-12-06", trend_pain: "stable" }), TODAY);
  assert.equal(r.errors.onset_pain, "onsetAfterCheckin");
  assert.equal(parseCheckin(form({ sev_pain: "3", onset_pain: "2025-11-01", trend_pain: "stable" }), TODAY).errors.onset_pain, "onsetTooOld");
});

test("trend must be one of the three values", () => {
  assert.equal(parseCheckin(form({ sev_pain: "3", onset_pain: TODAY, trend_pain: "better" }), TODAY).errors.trend_pain, "trendRequired");
});

test("other symptom: optional, needs a name when scored, name max 80", () => {
  assert.equal(parseCheckin(form({ sev_other: "4" }), TODAY).errors.other_label, "otherLabelRequired");
  assert.equal(parseCheckin(form({ other_label: "x".repeat(81), sev_other: "4" }), TODAY).errors.other_label, "otherLabelTooLong");
  const ok = parseCheckin(form({ other_label: "Tingling", sev_other: "4", onset_other: TODAY, trend_other: "stable" }), TODAY);
  assert.deepEqual(ok.errors, {});
  assert.equal(ok.value.entries.at(-1).other_label, "Tingling");
  const named0 = parseCheckin(form({ other_label: "Rash", sev_other: "0" }), TODAY);
  assert.equal(named0.value.entries.length, 9);
});

test("note and session id validation", () => {
  assert.equal(parseCheckin(form({ note: "x".repeat(501) }), TODAY).errors.note, "noteTooLong");
  assert.equal(parseCheckin(form({ session_id: "'; drop table x; --" }), TODAY).errors.session_id, "sessionInvalid");
  assert.equal(parseCheckin(form({ session_id: "123e4567-e89b-12d3-a456-426614174000" }), TODAY).value.sessionId, "123e4567-e89b-12d3-a456-426614174000");
});

test("session form validation", () => {
  const get = (o) => (k) => o[k] ?? "";
  assert.deepEqual(parseSession(get({ session_number: "3", session_date: TODAY }), TODAY).errors, {});
  assert.equal(parseSession(get({ session_number: "0", session_date: TODAY }), TODAY).errors.session_number, "sessionNumberInvalid");
  assert.equal(parseSession(get({ session_number: "101", session_date: TODAY }), TODAY).errors.session_number, "sessionNumberInvalid");
  assert.equal(parseSession(get({ session_number: "2", session_date: "" }), TODAY).errors.session_date, "sessionDateRequired");
  assert.equal(parseSession(get({ session_number: "2", session_date: addDays(TODAY, 366) }), TODAY).errors.session_date, "sessionDateRange");
  assert.equal(parseSession(get({ session_number: "2", session_date: addDays(TODAY, -731) }), TODAY).errors.session_date, "sessionDateRange");
});

test("date helpers", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(daysBetween("2026-11-22", "2026-12-06"), 14);
});

test("trend series: ordered by date, change is a plain difference, other symptoms kept apart", () => {
  const checkins = [
    { id: "c3", checkin_date: "2026-12-05", created_at: "2026-12-05T10:00:00Z", symptom_entries: [{ symptom: "nausea", severity: 3, trend: "improving" }, { symptom: "other", other_label: "Rash", severity: 2, trend: "stable" }] },
    { id: "c1", checkin_date: "2026-12-01", created_at: "2026-12-01T10:00:00Z", symptom_entries: [{ symptom: "nausea", severity: 7, trend: "worsening" }, { symptom: "fatigue", severity: 0, trend: null }] },
    { id: "c2", checkin_date: "2026-12-03", created_at: "2026-12-03T10:00:00Z", symptom_entries: [{ symptom: "nausea", severity: 5, trend: "improving" }] },
  ];
  const s = symptomSeries(checkins);
  assert.deepEqual(s.map((x) => x.symptom), ["nausea", "fatigue", "other"]);
  const nausea = s[0];
  assert.deepEqual(nausea.points.map((p) => p.severity), [7, 5, 3]);
  assert.equal(nausea.change, -2);
  assert.equal(s[1].change, null);
  assert.equal(s[2].label, "Rash");
  assert.equal(maxSeverity(checkins[0].symptom_entries), 3);
  assert.deepEqual(presentSymptoms(checkins[1].symptom_entries).map((e) => e.symptom), ["nausea"]);
});

test("missing database objects are recognised (migration not applied)", () => {
  assert.ok(isMissingTable({ code: "42P01", message: 'relation "public.symptom_checkins" does not exist' }));
  assert.ok(isMissingTable({ code: "PGRST205", message: "Could not find the table 'public.chemo_sessions' in the schema cache" }));
  assert.ok(isMissingTable({ code: "PGRST202", message: "Could not find the function public.patient_submit_symptom_checkin" }));
  assert.ok(!isMissingTable({ code: "P0001", message: "Session not found" }));
  assert.ok(!isMissingTable(null));
});

test("every database message from migration 006 has a translated error", () => {
  const messages = [
    "Only patients can record their own sessions", "Only patients can submit their own check-in",
    "Session number must be between 1 and 100", "Session date is out of range", "This session number is already recorded",
    "Session not found", "This session has check-ins and cannot be removed", "Check-in date must be today or within the last 14 days",
    "The check-in date is before the session date", "Invalid symptom list", "Unknown symptom", "Each symptom can be listed once",
    "Severity must be a whole number from 0 to 10", "Please name the other symptom (up to 80 characters)",
    "Onset date is required for each symptom you have", "Onset date must be on or before the check-in date",
    "Choose improving, stable or worsening for each symptom you have", "Check-in not found", "This check-in was already reviewed",
  ];
  const generic = tEn("errors.generic");
  for (const m of messages) {
    for (const t of [tEn, tAr]) {
      const out = friendlyError({ message: m }, t);
      assert.ok(out && !out.startsWith("errors.") && out !== generic && out !== m, `${m} -> ${out}`);
    }
  }
});

test("new notifications render in both languages with the stored names", () => {
  const n1 = { title: "New symptom check-in", body: "Test Patient One recorded a side-effect check-in." };
  // names are wrapped in Unicode bidi isolation marks (U+2068/U+2069) by the translator
  const strip = (o) => ({ title: o.title.replace(/[\u2066-\u2069]/g, ""), body: o.body.replace(/[\u2066-\u2069]/g, "") });
  assert.deepEqual(strip(renderNotification(n1, tEn)), { title: "New symptom check-in", body: "Test Patient One recorded a side-effect check-in." });
  const a1 = renderNotification(n1, tAr);
  assert.match(a1.title, /[؀-ۿ]/);
  assert.ok(a1.body.includes("Test Patient One"));
  const n2 = { title: "Your check-in was reviewed", body: "Dr. Sara Alharbi reviewed your side-effect check-in." };
  assert.ok(renderNotification(n2, tAr).body.includes("Sara Alharbi"));
});

test("safety wording: no thresholds, contact the team, do not delay emergencies, alerts need clinical configuration", () => {
  for (const d of [en, ar]) {
    const se = d.sideEffects;
    assert.ok(se.safety.contactTeam.length > 20 && se.safety.emergency.includes("997"));
    assert.ok(se.alerts.title && se.alerts.doctorText && se.alerts.patientText);
  }
  assert.match(en.sideEffects.alerts.doctorText, /No clinician-approved triage protocol is configured/);
  assert.match(en.sideEffects.alerts.doctorText, /requires a protocol approved by clinicians/);
  assert.match(en.sideEffects.triage.decisionSupport, /Decision support only\. Not a diagnosis/);
  assert.ok(!/\bnormal\b|\bsafe\b/i.test(en.sideEffects.triage.level.insufficient_protocol));
  assert.match(en.sideEffects.triage.level.routine_follow_up, /does not mean normal or safe/);
  assert.match(en.sideEffects.safety.purpose, /does not diagnose/);
  assert.match(en.sideEffects.doctor.scope, /cannot change treatment/);
  // nothing claims validated alerts
  const all = JSON.stringify(en.sideEffects);
  assert.ok(!/validated alert|clinically validated|CTCAE grade/i.test(all));
});

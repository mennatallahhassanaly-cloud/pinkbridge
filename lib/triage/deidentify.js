// Builds the MINIMAL, de-identified description of a check-in that may be
// sent to an external AI service and is stored with the assessment (ai_input).
//
// Included: symptom codes, 0-10 scores, trend, days since each symptom
// started, days since the last chemotherapy session, session number, and the
// scores of up to 3 earlier check-ins as "N days before".
// Also included (revision 3): the follow-up answers as codes
// ({question_id: "yes"|"no"|"not_sure"|"unanswered"}), the patient's overall
// feeling code, and the optional temperature (value, unit, Celsius) WITHOUT
// its measurement time.
// NOT included: name, IDs (patient, check-in, session), any calendar date or
// time, the free-text note, doctor/pharmacist names, medications, diagnoses.
// The optional "other" symptom name is passed through scrubPersonal()
// (removes e-mail addresses and long numbers) and cut to 80 characters;
// it cannot detect names, so the form asks patients not to type them.
import { daysBetween } from "../sideEffects.js";
import { QUESTION_IDS, toCelsius } from "../followup/questions.js";

function scrub(text) {
  return String(text || "")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[removed]")
    .replace(/(\+|00)?[0-9٠-٩][0-9٠-٩ ()-]{7,}[0-9٠-٩]/g, "[removed]")
    .slice(0, 80);
}

// checkin: { checkin_date, symptom_entries: [{symptom, other_label, severity, onset_date, trend}] }
// session: { session_number, session_date } | null
// previous: earlier check-ins (same shape), newest first
export function buildTriageInput({ checkin, session, previous = [] }) {
  const entries = (checkin.symptom_entries || []).map((e) => {
    const out = {
      symptom: e.symptom,
      severity: e.severity,
      trend: e.severity > 0 ? e.trend : null,
      days_since_onset: e.severity > 0 && e.onset_date ? daysBetween(e.onset_date, checkin.checkin_date) : null,
    };
    if (e.symptom === "other") out.other_description = scrub(e.other_label);
    return out;
  });
  const earlier = previous
    .filter((p) => p.checkin_date <= checkin.checkin_date && daysBetween(p.checkin_date, checkin.checkin_date) <= 14)
    .slice(0, 3)
    .map((p) => ({
      days_before: daysBetween(p.checkin_date, checkin.checkin_date),
      scores: Object.fromEntries((p.symptom_entries || []).filter((e) => e.symptom !== "other").map((e) => [e.symptom, e.severity])),
    }));
  // Most recent earlier score per symptom (for "increase vs previous" rules).
  const prevScores = earlier.length ? earlier[0].scores : {};
  const answers = {};
  for (const a of checkin.symptom_followup_answers || []) {
    if (QUESTION_IDS.includes(a.question_id)) answers[a.question_id] = a.answer;
  }
  const hasTemp = checkin.temp_value !== null && checkin.temp_value !== undefined && checkin.temp_unit;
  const temperature = hasTemp
    ? { value: Number(checkin.temp_value), unit: checkin.temp_unit, celsius: toCelsius({ value: Number(checkin.temp_value), unit: checkin.temp_unit }) }
    : null;
  return {
    answers,
    overall_feeling: checkin.overall_feeling || null,
    temperature,
    days_since_session: session && session.session_date <= checkin.checkin_date ? daysBetween(session.session_date, checkin.checkin_date) : null,
    session_number: session ? session.session_number : null,
    entries,
    earlier_checkins: earlier,
    previous: prevScores,
  };
}

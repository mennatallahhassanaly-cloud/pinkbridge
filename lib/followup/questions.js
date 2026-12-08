// Adaptive follow-up questions asked with every symptom check-in.
// Plain data and functions (no secrets): used by the patient form (client),
// the server action, the triage input and the tests.
//
// The database keeps its own copy of this list (function
// public.followup_questions() in supabase/migrations/006) and validates every
// answer against it. tests/followup.db.test.mjs checks the two copies match.
//
// Question text lives in the dictionaries (sideEffects.followup.q.<id>), in
// Arabic and English. Every answer is "yes" | "no" | "not_sure".
// "not_sure" and an unanswered question are NEVER treated as "no".
//
// NOT clinically validated. The question wording and the list of warning
// signs below need review by an oncology clinician before real use.

export const QUESTION_SET_VERSION = "fq-2026-12-06";
export const ANSWERS = ["yes", "no", "not_sure"];
export const UNANSWERED = "unanswered";

// `always`: asked at every check-in, even when no symptom is selected.
// `for`: asked only when one of these symptoms is scored above 0.
// `sign`: the answer that is a DOCUMENTED warning sign (see signs.js), or
//         null when the answer is recorded for clinicians only.
export const QUESTIONS = [
  { id: "breathing", always: true, sign: "yes" },
  { id: "fever", always: true, sign: "yes" },
  { id: "faint_confused", always: true, sign: "yes" },
  { id: "fluids", for: ["nausea", "vomiting", "diarrhea", "appetite_loss"], sign: null },
  { id: "vomit_blood", for: ["vomiting"], sign: "yes" },
  { id: "stool_blood", for: ["diarrhea"], sign: "yes" },
  { id: "chest_pain", for: ["pain"], sign: "yes" },
  { id: "limb_swelling", for: ["pain"], sign: "yes" },
  { id: "pain_sudden", for: ["pain"], sign: null },
  { id: "mouth_eat_drink", for: ["mouth_sores"], sign: "yes" },
  { id: "too_weak", for: ["fatigue"], sign: null },
  { id: "belly_swollen", for: ["constipation"], sign: null },
];

export const QUESTION_IDS = QUESTIONS.map((q) => q.id);
const BY_ID = Object.fromEntries(QUESTIONS.map((q) => [q.id, q]));
export const question = (id) => BY_ID[id] || null;

// Symptoms present = scored above 0. `entries`: [{ symptom, severity }].
export function presentSymptoms(entries) {
  return [...new Set((entries || []).filter((e) => Number(e.severity) > 0).map((e) => e.symptom))];
}

// The questions to ask for these present symptoms, in a stable order:
// the three always-asked questions first, then the symptom-specific ones.
export function applicableQuestions(present) {
  const set = new Set(present || []);
  return QUESTIONS.filter((q) => q.always || (q.for || []).some((s) => set.has(s)));
}

// Reads answers from the form. Field names: fq_<question id>.
// Returns { answers: { id: "yes"|"no"|"not_sure"|"unanswered" }, errors }.
// Only questions that apply are kept; anything else submitted is ignored.
// An empty or missing answer becomes "unanswered" (never "no").
export function parseAnswers(get, present) {
  const answers = {};
  const errors = {};
  for (const q of applicableQuestions(present)) {
    const raw = get(`fq_${q.id}`);
    const v = raw === null || raw === undefined ? "" : String(raw).trim();
    if (v === "") answers[q.id] = UNANSWERED;
    else if (ANSWERS.includes(v)) answers[q.id] = v;
    else errors[`fq_${q.id}`] = "answerInvalid";
  }
  return { answers, errors };
}

// Questions that can show a warning sign and were answered "not sure" or
// left unanswered: the answers are incomplete for the care team, and the
// patient is asked to contact her team if unsure.
export function incompleteQuestions(answers) {
  return Object.entries(answers || {})
    .filter(([id, v]) => question(id)?.sign && (v === "not_sure" || v === UNANSWERED))
    .map(([id]) => id);
}

// ---------- overall feeling and temperature ----------

export const OVERALL = ["well", "new_or_worse", "not_sure"];
export const TEMP_UNITS = ["C", "F"];
// Input sanity range only (to catch typing mistakes such as 375 or 3.7).
// NOT a clinical threshold: the value is stored and shown, never evaluated,
// unless a clinician-approved protocol says how to use it.
export const TEMP_RANGE = { C: [30, 45], F: [86, 113] };

// Reads overall feeling and the optional temperature. Fields:
//   overall, temp_value, temp_unit, temp_measured_at (datetime-local, Riyadh time)
// `nowMs` is the current time (for "not in the future").
export function parseExtras(get, { requireOverall = false, nowMs = Date.now() } = {}) {
  const errors = {};
  const s = (k) => {
    const v = get(k);
    return v === null || v === undefined ? "" : String(v).trim();
  };
  let overall = s("overall") || null;
  if (overall && !OVERALL.includes(overall)) errors.overall = "overallInvalid";
  if (!overall && requireOverall) errors.overall = "overallRequired";
  if (errors.overall) overall = null;

  let temperature = null;
  // accepts Arabic-Indic digits and the Arabic decimal separator (٣٨٫٥)
  const rawValue = s("temp_value").replace(/[٫,]/, ".").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
  if (rawValue) {
    const unit = s("temp_unit") || "C";
    const value = Number(rawValue);
    if (!TEMP_UNITS.includes(unit)) errors.temp_unit = "tempUnitInvalid";
    else if (!/^\d{2,3}(\.\d)?$/.test(rawValue) || !(value >= TEMP_RANGE[unit][0] && value <= TEMP_RANGE[unit][1])) {
      errors.temp_value = "tempValueInvalid";
    } else {
      let measuredAt = null;
      const m = s("temp_measured_at");
      if (m) {
        // datetime-local has no zone: the app's time zone is Asia/Riyadh (UTC+3, no daylight saving).
        const ms = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(m) ? Date.parse(`${m}:00+03:00`) : NaN;
        if (Number.isNaN(ms)) errors.temp_measured_at = "tempTimeInvalid";
        else if (ms > nowMs + 5 * 60 * 1000) errors.temp_measured_at = "tempTimeFuture";
        else if (ms < nowMs - 14 * 86400000) errors.temp_measured_at = "tempTimeTooOld";
        else measuredAt = new Date(ms).toISOString();
      }
      if (!errors.temp_measured_at) temperature = { value, unit, measuredAt };
    }
  }
  return { overall, temperature, errors };
}

// Celsius value for an approved protocol rule (never used to judge anything
// without one). One decimal.
export function toCelsius(t) {
  if (!t) return null;
  const c = t.unit === "F" ? ((t.value - 32) * 5) / 9 : t.value;
  return Math.round(c * 10) / 10;
}

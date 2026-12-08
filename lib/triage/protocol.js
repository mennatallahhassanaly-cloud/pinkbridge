// Deterministic evaluation of a CLINICIAN-APPROVED triage protocol.
// No thresholds live in this file: every number comes from the protocol's
// rules, which clinicians write and approve (table triage_protocols,
// status 'approved'). PinkBridge ships no protocol. With none, the result is
// always "insufficient_protocol" = clinical review required.
//
// Rule format (JSON, one object per rule):
//   { "id": "R1",                                  required, unique
//     "level": "urgent_assessment" | "prompt_clinical_review" | "routine_follow_up",
//     "description": "text for clinicians",
//     "patient_message": { "en": "...", "ar": "..." }   optional, clinician-approved,
//                                                        shown at once for urgent rules
//     "when": {                                     all listed conditions must hold
//       "symptom": "nausea" | ... | "other" | "any",     required, unless the rule
//                                                   only uses answer_is / temperature
//       "answer_is": { "<question id>": ["yes", ...] }   follow-up answers
//                                                   (lib/followup/questions.js); every
//                                                   listed question must match
//       "temperature_c_gte": n, "temperature_c_lte": n   reported temperature in
//                                                   Celsius (converted from F); a rule
//                                                   with these never matches when no
//                                                   temperature was entered
//       "severity_gte": 0-10, "severity_lte": 0-10,
//       "trend_in": ["worsening", ...],
//       "onset_within_days": n,                     symptom started n days ago or less
//       "days_since_session_lte": n, "days_since_session_gte": n,
//       "increase_vs_previous_gte": n               rise vs the previous check-in score
//     } }
// A rule with an unknown condition makes the whole protocol invalid: it is
// then NOT used (fallback), because a silently ignored condition could
// change clinical meaning.

import { QUESTION_IDS } from "../followup/questions.js";

export const LEVELS = ["routine_follow_up", "insufficient_protocol", "prompt_clinical_review", "urgent_assessment"];
export const CLASS_LEVELS = ["routine_follow_up", "prompt_clinical_review", "urgent_assessment"];
export const rank = (level) => LEVELS.indexOf(level) + 1; // 0 for unknown

const SYMPTOM_KEYS = ["nausea", "vomiting", "fatigue", "pain", "appetite_loss", "mouth_sores", "diarrhea", "constipation", "other", "any"];
const CONDITIONS = {
  symptom: (v) => SYMPTOM_KEYS.includes(v),
  severity_gte: (v) => Number.isInteger(v) && v >= 0 && v <= 10,
  severity_lte: (v) => Number.isInteger(v) && v >= 0 && v <= 10,
  trend_in: (v) => Array.isArray(v) && v.length > 0 && v.every((x) => ["improving", "stable", "worsening"].includes(x)),
  onset_within_days: (v) => Number.isInteger(v) && v >= 0 && v <= 365,
  days_since_session_lte: (v) => Number.isInteger(v) && v >= 0 && v <= 730,
  days_since_session_gte: (v) => Number.isInteger(v) && v >= 0 && v <= 730,
  increase_vs_previous_gte: (v) => Number.isInteger(v) && v >= 1 && v <= 10,
  answer_is: (v) => !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length > 0 &&
    Object.entries(v).every(([q, vals]) => QUESTION_IDS.includes(q) && Array.isArray(vals) && vals.length > 0 &&
      vals.every((x) => ["yes", "no", "not_sure", "unanswered"].includes(x))),
  temperature_c_gte: (v) => typeof v === "number" && v >= 30 && v <= 45,
  temperature_c_lte: (v) => typeof v === "number" && v >= 30 && v <= 45,
};
// Conditions that need a symptom entry.
const PER_SYMPTOM = ["severity_gte", "severity_lte", "trend_in", "onset_within_days", "increase_vs_previous_gte"];

// Returns { ok: true } or { ok: false, problem }.
export function validateProtocol(protocol) {
  if (!protocol) return { ok: false, problem: "none" };
  if (protocol.status !== "approved") return { ok: false, problem: "not approved" };
  if (!CLASS_LEVELS.includes(protocol.default_level)) return { ok: false, problem: "default_level" };
  if (!Array.isArray(protocol.rules)) return { ok: false, problem: "rules" };
  const ids = new Set();
  for (const r of protocol.rules) {
    if (!r || typeof r.id !== "string" || !r.id || ids.has(r.id)) return { ok: false, problem: `rule id ${r?.id}` };
    ids.add(r.id);
    if (!CLASS_LEVELS.includes(r.level)) return { ok: false, problem: `rule ${r.id} level` };
    if (!r.when || typeof r.when !== "object") return { ok: false, problem: `rule ${r.id} when` };
    if (!("symptom" in r.when)) {
      // answer/temperature-only rule: no per-symptom condition allowed
      if (!("answer_is" in r.when) && !("temperature_c_gte" in r.when) && !("temperature_c_lte" in r.when)) return { ok: false, problem: `rule ${r.id} when` };
      if (PER_SYMPTOM.some((k) => k in r.when)) return { ok: false, problem: `rule ${r.id} symptom condition without symptom` };
    }
    for (const [k, v] of Object.entries(r.when)) {
      if (!CONDITIONS[k]) return { ok: false, problem: `rule ${r.id} unknown condition ${k}` };
      if (!CONDITIONS[k](v)) return { ok: false, problem: `rule ${r.id} bad value for ${k}` };
    }
  }
  return { ok: true };
}

// input: { entries: [{symptom, severity, trend, days_since_onset}], days_since_session: n|null,
//          previous: { [symptom]: severity }, answers: { [question]: answer },
//          temperature: { value, unit, celsius } | null }  (from deidentify.js)
// Returns { level, matched: [{rule_id, symptom, level}], patientMessages: [{rule_id, en, ar}], protocolUsed }
export function evaluateProtocol(protocol, input) {
  const v = validateProtocol(protocol);
  if (!v.ok) return { level: "insufficient_protocol", matched: [], patientMessages: [], protocolUsed: false, problem: v.problem };

  const matched = [];
  const answers = input.answers || {};
  const tempC = input.temperature ? input.temperature.celsius : null;
  // Conditions on the whole check-in (not on one symptom).
  const globalOk = (w) => {
    if (w.answer_is && !Object.entries(w.answer_is).every(([q, vals]) => vals.includes(answers[q] ?? "unanswered"))) return false;
    if (w.temperature_c_gte !== undefined && !(tempC !== null && tempC >= w.temperature_c_gte)) return false;
    if (w.temperature_c_lte !== undefined && !(tempC !== null && tempC <= w.temperature_c_lte)) return false;
    if (w.days_since_session_lte !== undefined && !(input.days_since_session !== null && input.days_since_session <= w.days_since_session_lte)) return false;
    if (w.days_since_session_gte !== undefined && !(input.days_since_session !== null && input.days_since_session >= w.days_since_session_gte)) return false;
    return true;
  };
  for (const rule of protocol.rules) {
    const w = rule.when;
    if (!globalOk(w)) continue;
    if (!("symptom" in w)) {
      matched.push({ rule_id: rule.id, symptom: null, level: rule.level });
      continue;
    }
    for (const e of input.entries) {
      if (w.symptom !== "any" && w.symptom !== e.symptom) continue;
      if (w.symptom === "any" && e.severity === 0) continue; // "any" means any symptom that is present
      if (w.severity_gte !== undefined && !(e.severity >= w.severity_gte)) continue;
      if (w.severity_lte !== undefined && !(e.severity <= w.severity_lte)) continue;
      if (w.trend_in && !w.trend_in.includes(e.trend)) continue;
      if (w.onset_within_days !== undefined && !(e.days_since_onset !== null && e.days_since_onset <= w.onset_within_days)) continue;
      if (w.days_since_session_lte !== undefined && !(input.days_since_session !== null && input.days_since_session <= w.days_since_session_lte)) continue;
      if (w.days_since_session_gte !== undefined && !(input.days_since_session !== null && input.days_since_session >= w.days_since_session_gte)) continue;
      if (w.increase_vs_previous_gte !== undefined) {
        const prev = input.previous?.[e.symptom];
        if (prev === undefined || !(e.severity - prev >= w.increase_vs_previous_gte)) continue;
      }
      matched.push({ rule_id: rule.id, symptom: e.symptom, level: rule.level });
      break; // one match per rule is enough
    }
  }
  const level = matched.length
    ? matched.reduce((m, x) => (rank(x.level) > rank(m) ? x.level : m), "routine_follow_up")
    : protocol.default_level;
  const finalLevel = rank(protocol.default_level) > rank(level) ? protocol.default_level : level;
  const patientMessages = matched
    .filter((m) => m.level === "urgent_assessment")
    .map((m) => protocol.rules.find((r) => r.id === m.rule_id))
    .filter((r) => r?.patient_message?.en && r?.patient_message?.ar)
    .map((r) => ({ rule_id: r.id, en: r.patient_message.en, ar: r.patient_message.ar }));
  return { level: finalLevel, matched, patientMessages, protocolUsed: true };
}

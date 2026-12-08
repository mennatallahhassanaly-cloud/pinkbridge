// Offline tests for the adaptive follow-up questions, documented warning
// signs (Layer B), stored-only temperature, AI de-identification and AI
// failure handling. No network, no database, no API key.
//   npm run test:followup
// Protocols used here are TEST FIXTURES with made-up rules: NOT clinical
// content, never shipped. Nothing here is clinical validation.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  QUESTIONS, QUESTION_IDS, ANSWERS, applicableQuestions, parseAnswers, incompleteQuestions, parseExtras,
  presentSymptoms, toCelsius, TEMP_RANGE,
} from "../lib/followup/questions.js";
import { SIGNS, SIGN_SOURCES, reportedSigns, sourcesFor } from "../lib/followup/signs.js";
import { evaluateProtocol, validateProtocol } from "../lib/triage/protocol.js";
import { buildTriageInput } from "../lib/triage/deidentify.js";
import { checkTriageOutput } from "../lib/ai/triage.js";
import { runAiStep } from "../lib/triage/run.js";
import { immediateGuidance } from "../lib/triage/guidance.js";
import { detectRedFlags } from "../lib/ai/safety.js";
import { renderNotification, displayCategory } from "../lib/notifications.js";
import { SYMPTOMS } from "../lib/sideEffects.js";
import { createTranslator } from "../lib/i18n/translate.js";
import en from "../lib/i18n/dictionaries/en.js";
import ar from "../lib/i18n/dictionaries/ar.js";

const tEn = createTranslator("en", en);
const tAr = createTranslator("ar", ar);
const form = (o) => (k) => (k in o ? o[k] : null);

// ---------- question bank ----------
test("three always-asked questions; symptom questions only for symptoms scored above 0", () => {
  assert.deepEqual(QUESTIONS.filter((q) => q.always).map((q) => q.id), ["breathing", "fever", "faint_confused"]);
  assert.deepEqual(applicableQuestions([]).map((q) => q.id), ["breathing", "fever", "faint_confused"]);
  assert.deepEqual(applicableQuestions(["pain"]).map((q) => q.id), ["breathing", "fever", "faint_confused", "chest_pain", "limb_swelling", "pain_sudden"]);
  // fluids is asked once even with several GI symptoms
  assert.equal(applicableQuestions(["nausea", "vomiting", "diarrhea"]).filter((q) => q.id === "fluids").length, 1);
  assert.deepEqual(presentSymptoms([{ symptom: "pain", severity: 0 }, { symptom: "nausea", severity: 3 }]), ["nausea"]);
  // with every symptom the list stays bounded (no question twice)
  const all = applicableQuestions(SYMPTOMS).map((q) => q.id);
  assert.equal(new Set(all).size, all.length);
  assert.ok(all.length <= 12);
});

test("every question, answer and warning-sign text exists in Arabic and English", () => {
  for (const t of [tEn, tAr]) {
    for (const id of QUESTION_IDS) assert.notEqual(t(`sideEffects.followup.q.${id}`), `sideEffects.followup.q.${id}`, id);
    for (const a of [...ANSWERS, "unanswered"]) assert.notEqual(t(`sideEffects.followup.${a}`), `sideEffects.followup.${a}`);
    for (const id of Object.keys(SIGNS)) assert.notEqual(t(`sideEffects.signs.item.${id}`), `sideEffects.signs.item.${id}`);
    assert.match(t("sideEffects.banner.emergency"), /997/);
    assert.match(t("sideEffects.banner.limit"), /PinkBridge/);
  }
  // Arabic text is actually Arabic
  for (const id of QUESTION_IDS) assert.match(tAr(`sideEffects.followup.q.${id}`), /[؀-ۿ]/);
});

test("every warning sign is a question with a sign answer and at least one cited https source; record-only questions have none", () => {
  for (const q of QUESTIONS) {
    if (q.sign) {
      assert.ok(SIGNS[q.id], `${q.id} has no source`);
      assert.ok(SIGNS[q.id].sources.length >= 1);
      for (const k of SIGNS[q.id].sources) assert.match(SIGN_SOURCES[k].url, /^https:\/\//);
    } else {
      assert.equal(SIGNS[q.id], undefined, `${q.id} must not show a card (not on the cited pages)`);
    }
  }
  assert.ok(sourcesFor(["breathing"]).some((s) => s.org === "Saudi Red Crescent Authority"));
});

// ---------- answers ----------
test("missing or empty answers become 'unanswered', never 'no'; invalid values are refused; non-applicable answers are ignored", () => {
  const { answers, errors } = parseAnswers(form({ fq_breathing: "yes", fq_fever: "", fq_chest_pain: "no", fq_vomit_blood: "yes" }), ["pain"]);
  assert.deepEqual(errors, {});
  assert.deepEqual(answers, { breathing: "yes", fever: "unanswered", faint_confused: "unanswered", chest_pain: "no", limb_swelling: "unanswered", pain_sudden: "unanswered" });
  assert.equal(answers.vomit_blood, undefined);
  assert.deepEqual(parseAnswers(form({ fq_breathing: "maybe" }), []).errors, { fq_breathing: "answerInvalid" });
  // Arabic or English UI: the submitted values are the same codes
  assert.deepEqual(parseAnswers(form({ fq_breathing: "نعم" }), []).errors, { fq_breathing: "answerInvalid" });
});

test("documented warning signs: only 'yes' on a sign question; 'not sure' and unanswered are incomplete, not 'no' and not a sign", () => {
  assert.deepEqual(reportedSigns({ breathing: "yes", fever: "no", faint_confused: "not_sure", fluids: "no", pain_sudden: "yes" }), ["breathing"]);
  assert.deepEqual(reportedSigns({ mouth_eat_drink: "yes", vomit_blood: "yes", stool_blood: "yes" }).sort(), ["mouth_eat_drink", "stool_blood", "vomit_blood"]);
  assert.deepEqual(reportedSigns({ breathing: "not_sure", fever: "unanswered" }), []);
  assert.deepEqual(incompleteQuestions({ breathing: "not_sure", fever: "unanswered", faint_confused: "no", fluids: "not_sure" }), ["breathing", "fever"]);
});

test("guidance: a reported sign is returned at once (no AI, no server step), with unsure answers; keyword guidance still works", () => {
  const g = immediateGuidance("ar", { signs: ["breathing"], incomplete: ["fever"] });
  assert.deepEqual(g.signs, ["breathing"]);
  assert.deepEqual(g.incomplete, ["fever"]);
  assert.equal(g.keyword, null);
  const k = immediateGuidance("en", { keywordFlags: [{ group: "emergency" }], signs: [] });
  assert.ok(k.keyword.emergencyHeading.includes("997"));
});

test("different ways of describing the same symptom: structured answers catch what keyword matching misses", () => {
  // Free text the patient might write about breathlessness, in English and Arabic.
  // The keyword check catches some, misses others (see the evaluation report);
  // a "yes" to the always-asked breathing question shows the card regardless.
  const phrasings = ["short of breath", "I can't catch my breath", "my chest feels tight", "ضيق في التنفس", "نفسي مكتوم", "ما اقدر اتنفس زين"];
  for (const p of phrasings) {
    const keyword = !!detectRedFlags(p)?.emergency;
    const structured = reportedSigns({ breathing: "yes" }).includes("breathing");
    assert.equal(structured, true, p);
    assert.ok(keyword || structured);
  }
  // and the reverse: a keyword hit that is negated ("no fever") is a known false positive of the keyword check
  assert.ok(detectRedFlags("no fever today")?.careTeam, "documented false positive");
});

// ---------- overall feeling and temperature ----------
test("temperature is stored only: value, unit and time validated for typing mistakes, never judged", () => {
  const now = Date.parse("2026-12-06T20:00:00+03:00");
  const ok = parseExtras(form({ temp_value: "38.4", temp_unit: "C", temp_measured_at: "2026-12-06T19:30" }), { nowMs: now });
  assert.deepEqual(ok.errors, {});
  assert.deepEqual(ok.temperature, { value: 38.4, unit: "C", measuredAt: "2026-12-06T16:30:00.000Z" });
  assert.deepEqual(parseExtras(form({ temp_value: "١٠١٫٢", temp_unit: "F" }), { nowMs: now }).temperature, { value: 101.2, unit: "F", measuredAt: null });
  assert.equal(parseExtras(form({ temp_value: "384", temp_unit: "C" }), { nowMs: now }).errors.temp_value, "tempValueInvalid");
  assert.equal(parseExtras(form({ temp_value: "38", temp_unit: "K" }), { nowMs: now }).errors.temp_unit, "tempUnitInvalid");
  assert.equal(parseExtras(form({ temp_value: "38", temp_unit: "C", temp_measured_at: "2026-12-07T09:00" }), { nowMs: now }).errors.temp_measured_at, "tempTimeFuture");
  assert.equal(parseExtras(form({}), { nowMs: now }).temperature, null);
  assert.equal(toCelsius({ value: 101.2, unit: "F" }), 38.4);
  // the sanity range is wide on purpose (typing mistakes only)
  assert.deepEqual(TEMP_RANGE, { C: [30, 45], F: [86, 113] });
});

test("overall feeling: optional in the daily form, required in the short follow-up form", () => {
  assert.equal(parseExtras(form({})).overall, null);
  assert.equal(parseExtras(form({}), { requireOverall: true }).errors.overall, "overallRequired");
  assert.equal(parseExtras(form({ overall: "fine" })).errors.overall, "overallInvalid");
  assert.equal(parseExtras(form({ overall: "well" })).overall, "well");
});

// ---------- protocol rules on answers and temperature (TEST FIXTURE) ----------
const FIXTURE = {
  id: "00000000-0000-4000-8000-0000000000f2", name: "TEST FIXTURE (not clinical)", version: "test-fq", status: "approved",
  default_level: "routine_follow_up",
  rules: [
    { id: "T-ANS", level: "urgent_assessment", when: { answer_is: { breathing: ["yes"] } } },
    { id: "T-UNSURE", level: "prompt_clinical_review", when: { answer_is: { fever: ["not_sure", "unanswered"] } } },
    { id: "T-TEMP", level: "prompt_clinical_review", when: { temperature_c_gte: 39.9 } },
  ],
};
const input = (o) => ({ entries: [], days_since_session: 1, previous: {}, answers: {}, temperature: null, ...o });

test("without an approved protocol nothing is classified: not answers, not temperature", () => {
  const r = evaluateProtocol(null, input({ answers: { breathing: "yes" }, temperature: { value: 41, unit: "C", celsius: 41 } }));
  assert.equal(r.level, "insufficient_protocol");
  assert.deepEqual(r.matched, []);
});

test("approved protocol (fixture): rules can use answers and temperature; unanswered counts for 'unanswered', not 'no'", () => {
  assert.deepEqual(validateProtocol(FIXTURE), { ok: true });
  assert.equal(evaluateProtocol(FIXTURE, input({ answers: { breathing: "yes" } })).level, "urgent_assessment");
  const r = evaluateProtocol(FIXTURE, input({ answers: { breathing: "no" } })); // fever missing -> unanswered
  assert.deepEqual(r.matched.map((m) => m.rule_id), ["T-UNSURE"]);
  assert.equal(evaluateProtocol(FIXTURE, input({ answers: { breathing: "no", fever: "no" }, temperature: { celsius: 40 } })).level, "prompt_clinical_review");
  assert.equal(evaluateProtocol(FIXTURE, input({ answers: { breathing: "no", fever: "no" } })).level, "routine_follow_up");
  // unknown question or a per-symptom condition without a symptom makes the protocol unusable
  assert.equal(validateProtocol({ ...FIXTURE, rules: [{ id: "X", level: "urgent_assessment", when: { answer_is: { cough: ["yes"] } } }] }).ok, false);
  assert.equal(validateProtocol({ ...FIXTURE, rules: [{ id: "X", level: "urgent_assessment", when: { answer_is: { breathing: ["yes"] }, severity_gte: 5 } }] }).ok, false);
});

// ---------- AI: de-identified input, failure, forbidden wording ----------
const CHECKIN = {
  id: "c0000000-0000-4000-8000-0000000000a1", patient_id: "p0000000-0000-4000-8000-0000000000a1", checkin_date: "2026-12-06",
  note: "Sara Al-Harbi, call me on 0551234567", session_id: "s0000000-0000-4000-8000-0000000000a1",
  overall_feeling: "new_or_worse", temp_value: 38.6, temp_unit: "C", temp_measured_at: "2026-12-06T15:00:00Z",
  symptom_entries: [{ symptom: "pain", other_label: null, severity: 6, onset_date: "2026-12-05", trend: "worsening" }],
  symptom_followup_answers: [{ question_id: "breathing", answer: "yes" }, { question_id: "fever", answer: "not_sure" }, { question_id: "chest_pain", answer: "unanswered" }],
};

test("AI input: answer codes, overall code and temperature value only; no name, note, phone, IDs, dates or times", () => {
  const i = buildTriageInput({ checkin: CHECKIN, session: { session_number: 2, session_date: "2026-12-04" }, previous: [] });
  assert.deepEqual(i.answers, { breathing: "yes", fever: "not_sure", chest_pain: "unanswered" });
  assert.equal(i.overall_feeling, "new_or_worse");
  assert.deepEqual(i.temperature, { value: 38.6, unit: "C", celsius: 38.6 });
  const json = JSON.stringify(i);
  for (const bad of ["Sara", "0551234567", CHECKIN.id, CHECKIN.patient_id, CHECKIN.session_id, "2026-12", "15:00", "T15"]) assert.ok(!json.includes(bad), bad);
});

test("AI failure: recorded as unavailable, no level; the patient's sign guidance does not depend on it", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-ant-FAKE-TEST-KEY-not-real-0000000000";
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error("network down"); };
  const rpcs = [];
  const db = { rpc: async (name, args) => { rpcs.push({ name, args }); return { data: "insufficient_protocol", error: null }; } };
  try {
    const i = buildTriageInput({ checkin: CHECKIN, session: null, previous: [] });
    await runAiStep(db, CHECKIN.id, i, null, { retries: 0, timeoutMs: 200 });
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.ANTHROPIC_API_KEY;
  }
  assert.equal(rpcs[0].name, "system_record_triage_ai");
  assert.equal(rpcs[0].args.p_ai_used, false);
  assert.equal(rpcs[0].args.p_ai_level, null);
  assert.match(rpcs[0].args.p_rationale, /AI unavailable/);
  // guidance is computed from the answers alone
  assert.deepEqual(immediateGuidance("en", { signs: reportedSigns({ breathing: "yes" }) }).signs, ["breathing"]);
});

test("AI output that reassures or judges is replaced", () => {
  for (const bad of ["Temperature 38.6 is normal.", "Symptoms look harmless.", "Not serious, routine.", "Patient is safe at home."]) {
    const r = checkTriageOutput({ findings: [{ symptom: "fever", observation: bad }], summary: bad }, null);
    assert.match(r.rationale, /Removed by PinkBridge/, bad);
    assert.match(r.findings[0].observation, /Removed by PinkBridge/, bad);
  }
  const ok = checkTriageOutput({ findings: [{ symptom: "breathing", observation: "Answered yes to the breathing question." }], summary: "Breathing question answered yes; fever not sure." }, null);
  assert.equal(ok.level, null);
  assert.doesNotMatch(ok.rationale, /Removed/);
});

// ---------- notifications ----------
test("new notifications render in Arabic and English with their own badge categories", () => {
  const rows = [
    { type: "info", title: "Warning sign reported in a check-in", body: "Sara answered yes to a question about a documented warning sign. Reported sign, not a risk classification. Please review now.", cat: "triage_sign" },
    { type: "info", title: "Check-in answers incomplete", body: 'Sara answered "not sure" or skipped a warning-sign question. This does not mean she is well. Please review.', cat: "triage_incomplete" },
    { type: "info", title: "Time for your follow-up check-in", body: "How are you feeling? Tell us if you feel well, have a new side effect, or if a symptom got worse.", cat: "followup" },
    { type: "info", title: "Follow-up check-ins missed", body: "Sara has not answered 2 follow-up check-ins in a row after chemotherapy session 3. No response does not mean she is well. Please consider contacting her.", cat: "followup_missed" },
    { type: "info", title: "Follow-up window ended", body: "Sara: the 72-hour follow-up after chemotherapy session 3 has ended. Answered 7 of 12 check-ins; 5 without a response.", cat: "followup_missed" },
  ];
  for (const n of rows) {
    assert.equal(displayCategory(n), n.cat, n.title);
    const a = renderNotification(n, tAr);
    assert.match(a.title, /[؀-ۿ]/, n.title);
    assert.notEqual(a.body, n.body);
    const e = renderNotification(n, tEn);
    assert.equal(e.title, n.title);
  }
  assert.match(renderNotification(rows[3], tAr).body, /2/);
});

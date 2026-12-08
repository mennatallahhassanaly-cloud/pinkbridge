// Offline tests for AI-assisted symptom triage (decision support).
// No network, no database, no API key: the model and the database are fakes.
//   npm run test:triage
// The protocol used here is a TEST FIXTURE with made-up rules. It is NOT
// clinical content and is never shipped.
import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateProtocol, validateProtocol, rank } from "../lib/triage/protocol.js";
import { buildTriageInput } from "../lib/triage/deidentify.js";
import { checkTriageOutput, assessWithAI } from "../lib/ai/triage.js";
import { recordRulesStep, runAiStep } from "../lib/triage/run.js";
import { immediateGuidance } from "../lib/triage/guidance.js";
import { renderNotification } from "../lib/notifications.js";
import { createTranslator } from "../lib/i18n/translate.js";
import en from "../lib/i18n/dictionaries/en.js";
import ar from "../lib/i18n/dictionaries/ar.js";

const FIXTURE = {
  id: "00000000-0000-4000-8000-0000000000f1", name: "TEST FIXTURE (not clinical)", version: "test-1", status: "approved",
  default_level: "routine_follow_up",
  rules: [
    { id: "T-URG", level: "urgent_assessment", when: { symptom: "vomiting", severity_gte: 8 }, patient_message: { en: "TEST message EN", ar: "رسالة اختبار" } },
    { id: "T-TREND", level: "prompt_clinical_review", when: { symptom: "any", trend_in: ["worsening"], onset_within_days: 2 } },
    { id: "T-RISE", level: "prompt_clinical_review", when: { symptom: "pain", increase_vs_previous_gte: 3, days_since_session_lte: 10 } },
  ],
};
const E = (symptom, severity, trend = "stable", days_since_onset = 1) => ({ symptom, severity, trend: severity ? trend : null, days_since_onset: severity ? days_since_onset : null });

// ---------- protocol engine ----------
test("no protocol, draft, or invalid protocol -> insufficient_protocol (clinical review required)", () => {
  const input = { entries: [E("vomiting", 10, "worsening")], days_since_session: 1, previous: {} };
  for (const p of [null, { ...FIXTURE, status: "draft" }, { ...FIXTURE, rules: [{ id: "X", level: "urgent_assessment", when: { symptom: "pain", temperature_gte: 38 } }] }]) {
    const r = evaluateProtocol(p, input);
    assert.equal(r.level, "insufficient_protocol");
    assert.deepEqual(r.matched, []);
    assert.equal(r.protocolUsed, false);
  }
  assert.match(validateProtocol({ ...FIXTURE, rules: [{ id: "A", level: "x", when: { symptom: "pain" } }] }).problem, /level/);
  assert.match(validateProtocol({ ...FIXTURE, rules: [FIXTURE.rules[0], FIXTURE.rules[0]] }).problem, /rule id/);
});

test("severity alone does not decide: rules also use symptom type, trend, onset and session timing", () => {
  // high fatigue score, stable, old onset: no fixture rule matches -> default level
  let r = evaluateProtocol(FIXTURE, { entries: [E("fatigue", 9, "stable", 6)], days_since_session: 3, previous: {} });
  assert.equal(r.level, "routine_follow_up");
  // low score but worsening with recent onset matches the trend rule
  r = evaluateProtocol(FIXTURE, { entries: [E("mouth_sores", 2, "worsening", 1)], days_since_session: 3, previous: {} });
  assert.equal(r.level, "prompt_clinical_review");
  assert.deepEqual(r.matched.map((m) => m.rule_id), ["T-TREND"]);
  // same, but onset 5 days ago: not matched
  r = evaluateProtocol(FIXTURE, { entries: [E("mouth_sores", 2, "worsening", 5)], days_since_session: 3, previous: {} });
  assert.equal(r.matched.length, 0);
  // rise vs previous within 10 days of session
  r = evaluateProtocol(FIXTURE, { entries: [E("pain", 6, "stable", 4)], days_since_session: 5, previous: { pain: 2 } });
  assert.deepEqual(r.matched.map((m) => m.rule_id), ["T-RISE"]);
  r = evaluateProtocol(FIXTURE, { entries: [E("pain", 6, "stable", 4)], days_since_session: 20, previous: { pain: 2 } });
  assert.equal(r.matched.length, 0);
});

test("highest matched level wins; patient message only from urgent rules with both languages", () => {
  const r = evaluateProtocol(FIXTURE, { entries: [E("vomiting", 9, "worsening", 1), E("pain", 1)], days_since_session: 1, previous: {} });
  assert.equal(r.level, "urgent_assessment");
  assert.deepEqual(r.matched.map((m) => m.rule_id).sort(), ["T-TREND", "T-URG"]);
  assert.deepEqual(r.patientMessages, [{ rule_id: "T-URG", en: "TEST message EN", ar: "رسالة اختبار" }]);
  assert.ok(rank("urgent_assessment") > rank("prompt_clinical_review") && rank("prompt_clinical_review") > rank("insufficient_protocol") && rank("insufficient_protocol") > rank("routine_follow_up"));
});

// ---------- de-identification ----------
test("AI input is de-identified: no name, IDs, dates or note; relative days only", () => {
  const checkin = {
    id: "11111111-2222-4333-8444-555555555555", patient_id: "99999999-2222-4333-8444-555555555555",
    checkin_date: "2026-12-06", note: "My name is Mona Alqahtani, call 0551234567",
    symptom_entries: [
      { symptom: "nausea", severity: 6, onset_date: "2026-12-04", trend: "worsening" },
      { symptom: "pain", severity: 0, onset_date: null, trend: null },
      { symptom: "other", other_label: "Tingling, email mona@example.com", severity: 3, onset_date: "2026-12-05", trend: "stable" },
    ],
  };
  const previous = [
    { checkin_date: "2026-12-04", symptom_entries: [{ symptom: "nausea", severity: 4 }] },
    { checkin_date: "2026-11-01", symptom_entries: [{ symptom: "nausea", severity: 9 }] },
  ];
  const input = buildTriageInput({ checkin, session: { session_number: 3, session_date: "2026-12-02" }, previous });
  const s = JSON.stringify(input);
  for (const bad of ["Mona", "0551234567", "mona@example.com", checkin.id, checkin.patient_id, "2026-", "My name"]) assert.ok(!s.includes(bad), `leaked ${bad}`);
  assert.equal(input.days_since_session, 4);
  assert.equal(input.session_number, 3);
  assert.deepEqual(input.entries[0], { symptom: "nausea", severity: 6, trend: "worsening", days_since_onset: 2 });
  assert.equal(input.entries[1].days_since_onset, null);
  assert.equal(input.earlier_checkins.length, 1, "older than 14 days dropped");
  assert.deepEqual(input.earlier_checkins[0], { days_before: 2, scores: { nausea: 4 } });
  assert.deepEqual(input.previous, { nausea: 4 });
});

// ---------- AI output checks ----------
test("without a protocol the AI can never set a level", () => {
  const r = checkTriageOutput({ level: "urgent_assessment", findings: [{ symptom: "nausea", observation: "Worsening since previous check-in" }], summary: "Nausea rose from 4 to 6." }, null);
  assert.equal(r.level, null);
  assert.equal(r.findings.length, 1);
});

test("with a protocol: only real rule citations count; level = highest cited rule", () => {
  const r = checkTriageOutput({
    level: "urgent_assessment",
    findings: [
      { symptom: "mouth_sores", observation: "worsening, recent", rule_id: "T-TREND" },
      { symptom: "fatigue", observation: "invented", rule_id: "MADE-UP" },
    ],
    summary: "Matches T-TREND.",
  }, FIXTURE);
  assert.equal(r.level, "prompt_clinical_review", "AI claimed urgent without an urgent rule");
  assert.deepEqual(r.findings.map((f) => f.rule_id), ["T-TREND"]);
});

test("AI text that calls symptoms normal/safe, diagnoses or gives doses is removed", () => {
  for (const bad of ["These symptoms are normal after chemo.", "This is safe to manage at home.", "Likely diagnosis: mucositis.", "Give ondansetron 8 mg."]) {
    const r = checkTriageOutput({ findings: [], summary: bad }, null);
    assert.match(r.rationale, /Removed by PinkBridge/, bad);
  }
  assert.match(checkTriageOutput("garbage", null).rationale, /clinical review required/);
});

test("request to the model: de-identified input only, correct model, no-protocol instructions", async () => {
  process.env.ANTHROPIC_API_KEY = "sk-ant-FAKE-TEST-KEY-not-real-0000000000";
  const calls = [];
  const fakeFetch = async (url, init) => {
    calls.push(JSON.parse(init.body));
    return { ok: true, status: 200, json: async () => ({ model: "claude-haiku-5-5", content: [{ type: "text", text: JSON.stringify({ findings: [], summary: "Nausea reported as worsening." }) }] }) };
  };
  const input = { days_since_session: 4, session_number: 3, entries: [E("nausea", 6, "worsening", 2)], earlier_checkins: [], previous: {} };
  const r = await assessWithAI(input, null, { fetchImpl: fakeFetch });
  assert.equal(r.ok, true);
  assert.equal(r.level, null);
  const body = calls[0];
  assert.equal(body.model, "claude-haiku-5-5");
  assert.match(body.system, /must NOT assign or imply any urgency level/);
  assert.ok(!JSON.stringify(body).includes('"previous"'));
  assert.deepEqual(Object.keys(body.output_config.format.schema.properties).sort(), ["findings", "summary"]);
});

// ---------- orchestration with a fake service-role database ----------
function fakeDb({ protocol = null, checkin, previous = [], session = null }) {
  const rpcs = [];
  const builder = (table) => {
    const q = { table, filters: [] };
    const chain = {
      select() { return chain; }, eq(c, v) { q.filters.push([c, v]); return chain; }, neq() { return chain; },
      order() { return chain; }, limit() { return Promise.resolve({ data: previous, error: null }); },
      maybeSingle() {
        if (table === "triage_protocols") return Promise.resolve({ data: protocol, error: null });
        if (table === "chemo_sessions") return Promise.resolve({ data: session, error: null });
        return Promise.resolve({ data: null, error: null });
      },
      single() { return Promise.resolve({ data: checkin, error: null }); },
    };
    return chain;
  };
  return {
    rpcs,
    from: builder,
    rpc: async (name, args) => { rpcs.push({ name, args }); return { data: args.p_rules_level || "insufficient_protocol", error: null }; },
  };
}
const CHECKIN = {
  id: "c0000000-0000-4000-8000-000000000001", patient_id: "p0000000-0000-4000-8000-000000000001", checkin_date: "2026-12-06",
  note: "I think I have a fever", session_id: null,
  symptom_entries: [{ symptom: "vomiting", other_label: null, severity: 9, onset_date: "2026-12-06", trend: "worsening" }],
};

test("rules step without a protocol: records insufficient_protocol, keyword flag, and makes NO AI call", async () => {
  let fetchCalls = 0;
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { fetchCalls++; throw new Error("network must not be used"); };
  try {
    const db = fakeDb({ checkin: CHECKIN });
    const r = await recordRulesStep(db, CHECKIN.id);
    assert.equal(fetchCalls, 0, "the rules step must never wait for AI");
    const call = db.rpcs[0];
    assert.equal(call.name, "system_record_triage_rules");
    assert.equal(call.args.p_protocol_id, null);
    assert.equal(call.args.p_rules_level, null);
    assert.deepEqual(call.args.p_matched, []);
    assert.deepEqual(call.args.p_keyword_flags, [{ group: "careTeam" }]);
    assert.equal(r.protocol, null);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("rules step with an approved (test) protocol: urgent rule recorded and patient message returned at once", async () => {
  const db = fakeDb({ checkin: { ...CHECKIN, note: null }, protocol: FIXTURE });
  const r = await recordRulesStep(db, CHECKIN.id);
  const call = db.rpcs[0];
  assert.equal(call.args.p_protocol_id, FIXTURE.id);
  assert.equal(call.args.p_rules_level, "urgent_assessment");
  assert.ok(call.args.p_matched.some((m) => m.rule_id === "T-URG"));
  assert.deepEqual(r.patientMessages.map((m) => m.rule_id), ["T-URG"]);
  const g = immediateGuidance("en", { keywordFlags: [], patientMessages: r.patientMessages });
  assert.deepEqual(g.protocol, [{ rule_id: "T-URG", text: "TEST message EN" }]);
  assert.equal(immediateGuidance("ar", { patientMessages: r.patientMessages }).protocol[0].text, "رسالة اختبار");
});

test("immediate guidance: keyword hit gives the fixed sourced urgent card (997) with no network", () => {
  const g = immediateGuidance("ar", { keywordFlags: [{ group: "careTeam" }, { group: "crisis" }] });
  assert.ok(g.keyword.emergencyHeading.includes("997"));
  assert.ok(g.keyword.crisis);
  assert.ok(g.keyword.sources.some((s) => s.url.startsWith("https://www.nhs.uk/")));
  // revision 3: always an object, so the page can say that "no warning shown" does not mean safe
  assert.deepEqual(immediateGuidance("en", {}), { keyword: null, protocol: [], signs: [], incomplete: [] });
});

test("AI step: not configured -> recorded as unavailable; configured -> observations only without protocol, no note sent", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  let db = fakeDb({ checkin: CHECKIN });
  await runAiStep(db, CHECKIN.id, { entries: [], previous: {} }, null);
  assert.equal(db.rpcs[0].name, "system_record_triage_ai");
  assert.equal(db.rpcs[0].args.p_ai_used, false);

  process.env.ANTHROPIC_API_KEY = "sk-ant-FAKE-TEST-KEY-not-real-0000000000";
  const sent = [];
  const fakeFetch = async (url, init) => {
    sent.push(init.body);
    return { ok: true, status: 200, json: async () => ({ model: "claude-haiku-5-5", content: [{ type: "text", text: JSON.stringify({ findings: [{ symptom: "vomiting", observation: "Score 9, reported worsening, started today" }], summary: "Vomiting present and worsening." }) }] }) };
  };
  db = fakeDb({ checkin: CHECKIN });
  const input = buildTriageInput({ checkin: CHECKIN, session: null, previous: [] });
  await runAiStep(db, CHECKIN.id, input, null, { fetchImpl: fakeFetch });
  const args = db.rpcs[0].args;
  assert.equal(args.p_ai_used, true);
  assert.equal(args.p_ai_level, null, "no level without a protocol");
  assert.equal(args.p_model, "claude-haiku-5-5");
  assert.ok(!sent[0].includes("fever") && !sent[0].includes(CHECKIN.patient_id) && !sent[0].includes(CHECKIN.id));
  assert.ok(!("previous" in args.p_input));

  // AI failure -> recorded as unavailable, rule result untouched
  db = fakeDb({ checkin: CHECKIN });
  await runAiStep(db, CHECKIN.id, input, null, { fetchImpl: async () => ({ ok: false, status: 500 }) });
  assert.equal(db.rpcs[0].args.p_ai_used, false);
  assert.match(db.rpcs[0].args.p_rationale, /AI unavailable/);
});

// ---------- notifications ----------
test("triage and review notifications render in English and Arabic", () => {
  const tEn = createTranslator("en", en), tAr = createTranslator("ar", ar);
  const strip = (s) => s.replace(/[⁦-⁩]/g, "");
  const cases = [
    { title: "Urgent assessment suggested", body: "Test Patient: a rule of the approved triage protocol suggests urgent assessment. Decision support only; please review now." },
    { title: "Urgent assessment suggested", body: "Test Patient: AI-assisted review against the approved protocol suggests urgent assessment. Decision support only; please review now." },
    { title: "Prompt clinical review suggested", body: "Test Patient: a rule of the approved triage protocol suggests prompt clinical review. Decision support only." },
    { title: "Check-in mentions possible warning signs", body: "Test Patient's check-in text contains words linked to warning signs (keyword match only, not triage). Please review." },
    { title: "Pharmacist note on a symptom check-in", body: "A pharmacist added a recommendation to Test Patient's check-in." },
    { title: "Your care team added a note", body: "Your care team added a note to your side-effect check-in." },
  ];
  for (const n of cases) {
    const a = renderNotification(n, tAr);
    assert.match(a.title, /[؀-ۿ]/, n.title);
    if (n.body.includes("Test Patient")) assert.ok(strip(a.body).includes("Test Patient"), n.body);
    assert.equal(strip(renderNotification(n, tEn).title), n.title);
  }
});

test("notices stored as type 'info' get distinct badges in the UI (no database change)", async () => {
  const { displayCategory } = await import("../lib/notifications.js");
  const urgent = { type: "info", title: "Urgent assessment suggested", body: "X: a rule of the approved triage protocol suggests urgent assessment. Decision support only; please review now." };
  const urgentAi = { type: "info", title: "Urgent assessment suggested", body: "X: AI-assisted review against the approved protocol suggests urgent assessment. Decision support only; please review now." };
  const prompt = { type: "info", title: "Prompt clinical review suggested", body: "X: a rule of the approved triage protocol suggests prompt clinical review. Decision support only." };
  const kw = { type: "info", title: "Check-in mentions possible warning signs", body: "X's check-in text contains words linked to warning signs (keyword match only, not triage). Please review." };
  const newCheckin = { type: "info", title: "New symptom check-in", body: "X recorded a side-effect check-in." };
  const other = { type: "info", title: "Something else", body: "plain" };
  const adherence = { type: "adherence_alert", title: "Adherence alert", body: "anything" };
  assert.equal(displayCategory(urgent), "triage_urgent");
  assert.equal(displayCategory(urgentAi), "triage_urgent");
  assert.equal(displayCategory(prompt), "triage_prompt");
  assert.equal(displayCategory(kw), "triage_keyword");
  assert.equal(displayCategory(newCheckin), "symptom");
  assert.equal(displayCategory(other), "info");
  assert.equal(displayCategory(adherence), "adherence_alert");
  // a forged title with a non-matching body is NOT shown as urgent
  assert.equal(displayCategory({ type: "info", title: "Urgent assessment suggested", body: "free text" }), "info");
  for (const d of [en, ar]) for (const k of ["triage_urgent", "triage_prompt", "triage_keyword", "symptom"]) assert.ok(d.notifications.type[k], k);
});

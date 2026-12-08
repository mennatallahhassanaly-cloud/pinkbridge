// LOCAL integration test: the follow-up questions and warning signs in the app
// (lib/followup) must match the database copy (followup_questions(),
// followup_warning_signs() in migration 006), and the payload the app builds
// must be accepted by the real database function. LOCAL Postgres only, with
// 001..006 applied; never the live project. Everything is rolled back.
//   PB_LOCAL_PG=<local db> node --test tests/followup.db.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { QUESTIONS, ANSWERS, parseAnswers, parseExtras, presentSymptoms, QUESTION_SET_VERSION } from "../lib/followup/questions.js";
import { reportedSigns } from "../lib/followup/signs.js";
import { ALL_SYMPTOMS, parseCheckin, parseSession } from "../lib/sideEffects.js";

const DB = process.env.PB_LOCAL_PG;
const lit = (s) => (s === null || s === undefined ? "null" : `'${String(s).replace(/'/g, "''")}'`);
const psql = (sql) => execFileSync("sudo", ["-u", "postgres", "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-d", DB], { input: sql, encoding: "utf8" });
const skip = !DB && "set PB_LOCAL_PG to run";

test("question list and warning signs: app and database copies are identical", { skip }, () => {
  const rows = psql("select question_id || '|' || always_asked || '|' || array_to_string(for_symptoms, ',') || '|' || coalesce(sign_answer, '') from public.followup_questions() order by ord")
    .trim().split("\n");
  const app = QUESTIONS.map((q) => `${q.id}|${!!q.always}|${(q.for || []).join(",")}|${q.sign || ""}`);
  assert.deepEqual(rows, app);
  // every question x every answer: same warning-sign result
  for (const q of QUESTIONS) {
    for (const a of [...ANSWERS, "unanswered"]) {
      const db = JSON.parse(psql(`select public.followup_warning_signs(${lit(JSON.stringify({ [q.id]: a }))}::jsonb)`).trim());
      assert.deepEqual(db, reportedSigns({ [q.id]: a }), `${q.id}=${a}`);
    }
  }
});

test("app payload (answers, overall, temperature, session time) is accepted by the real database function", { skip }, () => {
  const today = psql("select (now() at time zone 'Asia/Riyadh')::date").trim();
  const base = Object.fromEntries(ALL_SYMPTOMS.map((s) => [`sev_${s}`, "0"]));
  const fields = { checkin_date: today, ...base, sev_vomiting: "7", onset_vomiting: today, trend_vomiting: "worsening",
    fq_breathing: "no", fq_fever: "not_sure", fq_vomit_blood: "yes", fq_fluids: "no", overall: "new_or_worse", temp_value: "٣٨٫٢", temp_unit: "C" };
  const get = (k) => fields[k] ?? null;
  const c = parseCheckin(get, today);
  const a = parseAnswers(get, presentSymptoms(c.value.entries));
  const x = parseExtras(get, { requireOverall: true });
  assert.deepEqual({ ...c.errors, ...a.errors, ...x.errors }, {});
  const s = parseSession((k) => ({ session_number: "1", session_date: today, session_time: "08:30" })[k], today);
  assert.deepEqual(s.errors, {});

  const out = psql(`
    begin;
    insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
      ('bbbbbbbb-0000-4000-8000-000000000001', 'fqit.pa@pb.test', '{"full_name":"FQ IT Patient"}', '{"role":"patient"}'),
      ('bbbbbbbb-0000-4000-8000-000000000002', 'fqit.dr@pb.test', '{"full_name":"FQ IT Doctor"}', '{"role":"doctor"}'),
      ('bbbbbbbb-0000-4000-8000-000000000003', 'fqit.ph@pb.test', '{"full_name":"FQ IT Pharmacist"}', '{"role":"pharmacist"}');
    insert into public.patient_assignments (patient_id, doctor_id, pharmacist_id)
      values ('bbbbbbbb-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-000000000002', 'bbbbbbbb-0000-4000-8000-000000000003');
    select set_config('request.jwt.claim.sub', 'bbbbbbbb-0000-4000-8000-000000000001', true);
    set local role authenticated;
    create temp table r (s uuid, c uuid) on commit drop;
    insert into r (s) select public.patient_add_chemo_session(${s.value.number}, ${lit(s.value.date)}::date, null, ${lit(s.value.time)}::time);
    update r set c = public.patient_submit_symptom_checkin(${lit(c.value.checkinDate)}::date, (select s from r),
      ${lit(JSON.stringify(c.value.entries))}::jsonb, null, ${lit(JSON.stringify(a.answers))}::jsonb, ${lit(x.overall)},
      ${x.temperature.value}, ${lit(x.temperature.unit)}, null, ${lit(QUESTION_SET_VERSION)});
    select 'answers=' || string_agg(question_id || ':' || answer, ',' order by question_id) from public.symptom_followup_answers where checkin_id = (select c from r);
    select 'temp=' || temp_value || temp_unit || ' overall=' || overall_feeling from public.symptom_checkins where id = (select c from r);
    select 'session_time=' || to_char(session_time, 'HH24:MI') from public.chemo_sessions where id = (select s from r);
    reset role;
    select 'signs=' || warning_signs::text || ' incomplete=' || incomplete_questions::text || ' level=' || level from public.symptom_triage_assessments where checkin_id = (select c from r);
    select 'dr_sign=' || count(*) from public.notifications where recipient_id = 'bbbbbbbb-0000-4000-8000-000000000002' and title = 'Warning sign reported in a check-in';
    select 'ph_sign=' || count(*) from public.notifications where recipient_id = 'bbbbbbbb-0000-4000-8000-000000000003' and title = 'Warning sign reported in a check-in';
    select 'patient_sign=' || count(*) from public.notifications where recipient_id = 'bbbbbbbb-0000-4000-8000-000000000001' and title = 'Warning sign reported in a check-in';
    rollback;
  `);
  assert.match(out, /answers=breathing:no,faint_confused:unanswered,fever:not_sure,fluids:no,vomit_blood:yes/);
  assert.match(out, /temp=38\.2C overall=new_or_worse/);
  assert.match(out, /session_time=08:30/);
  assert.match(out, /signs=\["vomit_blood"\] incomplete=\["fever", "faint_confused"\] level=insufficient_protocol/);
  assert.match(out, /dr_sign=1/);
  assert.match(out, /ph_sign=1/);
  assert.match(out, /patient_sign=0/);
});

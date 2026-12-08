// LOCAL integration test: the payload the app builds (parseCheckin) is sent to
// the real database function from migration 006 on a LOCAL Postgres that has
// 001..006 applied. Never touches the live project. Everything is rolled back.
// Skipped unless PB_LOCAL_PG names the local database:
//   PB_LOCAL_PG=se_006 node --test tests/sideEffects.db.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { ALL_SYMPTOMS, parseCheckin, parseSession } from "../lib/sideEffects.js";

const DB = process.env.PB_LOCAL_PG;
const lit = (s) => `'${String(s).replace(/'/g, "''")}'`;

function psql(sql) {
  return execFileSync("sudo", ["-u", "postgres", "psql", "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-d", DB], { input: sql, encoding: "utf8" });
}

test("app payloads are accepted / refused by the real database function", { skip: !DB && "set PB_LOCAL_PG to run" }, () => {
  const today = psql("select (now() at time zone 'Asia/Riyadh')::date").trim();
  const base = Object.fromEntries(ALL_SYMPTOMS.map((s) => [`sev_${s}`, "0"]));
  const form = (o) => { const all = { checkin_date: today, ...base, ...o }; return (k) => all[k] ?? null; };

  const good = parseCheckin(form({
    sev_nausea: "6", onset_nausea: today, trend_nausea: "worsening",
    sev_fatigue: "4", onset_fatigue: today, trend_fatigue: "stable",
    other_label: "Tingling «أصابع»", sev_other: "2", onset_other: today, trend_other: "improving",
    note: "Patient's note with 'quotes' and عربي",
  }), today);
  assert.deepEqual(good.errors, {});
  const session = parseSession((k) => ({ session_number: "1", session_date: today })[k], today);
  assert.deepEqual(session.errors, {});

  const out = psql(`
    begin;
    insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
      ('aaaaaaaa-0000-4000-8000-000000000001', 'it.pa@pb.test', '{"full_name":"IT Patient"}', '{"role":"patient"}'),
      ('aaaaaaaa-0000-4000-8000-000000000002', 'it.dr@pb.test', '{"full_name":"IT Doctor"}', '{"role":"doctor"}');
    insert into public.patient_assignments (patient_id, doctor_id) values ('aaaaaaaa-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-000000000002');
    select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000001', true);
    set local role authenticated;
    create temp table r (s uuid, c uuid) on commit drop;
    insert into r (s) select public.patient_add_chemo_session(${session.value.number}, ${lit(session.value.date)}::date, null);
    update r set c = public.patient_submit_symptom_checkin(${lit(good.value.checkinDate)}::date, (select s from r), ${lit(JSON.stringify(good.value.entries))}::jsonb, ${lit(good.value.note)});
    select 'entries=' || count(*) from public.symptom_entries where checkin_id = (select c from r);
    select 'other=' || other_label from public.symptom_entries where checkin_id = (select c from r) and symptom = 'other';
    select 'note=' || note from public.symptom_checkins where id = (select c from r);
    select 'present=' || string_agg(symptom || ':' || severity || ':' || trend, ',' order by symptom) from public.symptom_entries where checkin_id = (select c from r) and severity > 0;
    reset role;
    select 'doctor_notified=' || count(*) from public.notifications where recipient_id = 'aaaaaaaa-0000-4000-8000-000000000002' and title = 'New symptom check-in';
    rollback;
  `);
  assert.match(out, /entries=9/);
  assert.match(out, /other=Tingling «أصابع»/);
  assert.match(out, /note=Patient's note with 'quotes' and عربي/);
  assert.match(out, /present=fatigue:4:stable,nausea:6:worsening,other:2:improving/);
  assert.match(out, /doctor_notified=1/);

  // A payload that skipped client validation is still refused by the database.
  const tampered = JSON.stringify([{ symptom: "pain", severity: 12, onset_date: today, trend: "stable" }]);
  assert.throws(() => psql(`
    begin;
    insert into auth.users (id, email, raw_app_meta_data) values ('aaaaaaaa-0000-4000-8000-000000000003', 'it.pa3@pb.test', '{"role":"patient"}');
    select set_config('request.jwt.claim.sub', 'aaaaaaaa-0000-4000-8000-000000000003', true);
    set local role authenticated;
    select public.patient_submit_symptom_checkin(${lit(today)}::date, null, ${lit(tampered)}::jsonb, null);
    rollback;`), /Severity must be a whole number from 0 to 10/);
});

// Triage bridge: the exact RPC arguments produced by the app's triage code
// (lib/triage/run.js) are sent to the real service-role functions. Uses a
// TEST FIXTURE protocol inside a transaction that is rolled back.
test("triage: app-produced arguments are accepted by the database; doctor and pharmacist notified", { skip: !DB && "set PB_LOCAL_PG to run" }, async () => {
  const { register } = await import("node:module");
  register("./support/server-only-hooks.mjs", import.meta.url);
  const { recordRulesStep, runAiStep } = await import("../lib/triage/run.js");
  delete process.env.ANTHROPIC_API_KEY;
  const today = psql("select (now() at time zone 'Asia/Riyadh')::date").trim();
  const PROT = {
    id: "fffffff0-0000-4000-8000-000000000001", name: "TEST FIXTURE (not clinical)", version: "bridge-1", status: "approved",
    default_level: "routine_follow_up",
    rules: [{ id: "T-URG", level: "urgent_assessment", when: { symptom: "vomiting", severity_gte: 8 } }],
  };
  const checkin = { id: "ccccccc0-0000-4000-8000-000000000001", patient_id: "aaaaaaaa-0000-4000-8000-000000000011", checkin_date: today,
    note: "fever since morning", session_id: null,
    symptom_entries: [{ symptom: "vomiting", other_label: null, severity: 9, onset_date: today, trend: "worsening" }] };
  const captured = [];
  const db = {
    from: (table) => {
      const c = { select: () => c, eq: () => c, neq: () => c, order: () => c,
        limit: () => Promise.resolve({ data: [], error: null }),
        maybeSingle: () => Promise.resolve({ data: table === "triage_protocols" ? PROT : null, error: null }),
        single: () => Promise.resolve({ data: checkin, error: null }) };
      return c;
    },
    rpc: async (name, args) => { captured.push({ name, args }); return { data: null, error: null }; },
  };
  const rules = await recordRulesStep(db, checkin.id);
  await runAiStep(db, checkin.id, rules.input, rules.protocol);
  const [r1, r2] = captured;
  const sqlArgs1 = `${lit(checkin.id)}::uuid, ${lit(r1.args.p_protocol_id)}::uuid, ${lit(r1.args.p_rules_level)}, ${lit(JSON.stringify(r1.args.p_matched))}::jsonb, ${lit(JSON.stringify(r1.args.p_keyword_flags))}::jsonb`;
  const sqlArgs2 = `${lit(checkin.id)}::uuid, ${r2.args.p_ai_used}, null, null, null, ${lit(r2.args.p_rationale)}, null`;
  const out = psql(`
    begin;
    insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data) values
      ('aaaaaaaa-0000-4000-8000-000000000011', 'br.pa@pb.test', '{"full_name":"Bridge Patient"}', '{"role":"patient"}'),
      ('aaaaaaaa-0000-4000-8000-000000000012', 'br.dr@pb.test', '{"full_name":"Bridge Doctor"}', '{"role":"doctor"}'),
      ('aaaaaaaa-0000-4000-8000-000000000013', 'br.ph@pb.test', '{"full_name":"Bridge Pharmacist"}', '{"role":"pharmacist"}'),
      ('aaaaaaaa-0000-4000-8000-000000000014', 'br.ph2@pb.test', '{"full_name":"Other Pharmacist"}', '{"role":"pharmacist"}');
    insert into public.patient_assignments (patient_id, doctor_id, pharmacist_id) values ('aaaaaaaa-0000-4000-8000-000000000011', 'aaaaaaaa-0000-4000-8000-000000000012', 'aaaaaaaa-0000-4000-8000-000000000013');
    insert into public.triage_protocols (id, name, version, status, rules, default_level, approved_by_name, approved_at)
      values (${lit(PROT.id)}, ${lit(PROT.name)}, ${lit(PROT.version)}, 'approved', ${lit(JSON.stringify(PROT.rules))}::jsonb, 'routine_follow_up', 'Test reviewer', now());
    insert into public.symptom_checkins (id, patient_id, checkin_date, note) values (${lit(checkin.id)}, ${lit(checkin.patient_id)}, ${lit(today)}::date, ${lit(checkin.note)});
    insert into public.symptom_entries (checkin_id, patient_id, symptom, severity, onset_date, trend) values (${lit(checkin.id)}, ${lit(checkin.patient_id)}, 'vomiting', 9, ${lit(today)}::date, 'worsening');
    insert into public.symptom_triage_assessments (checkin_id, patient_id) values (${lit(checkin.id)}, ${lit(checkin.patient_id)});
    set local role service_role;
    select 'rules=' || public.system_record_triage_rules(${sqlArgs1});
    select 'ai=' || public.system_record_triage_ai(${sqlArgs2});
    reset role;
    select 'status=' || status || ' level=' || level from public.symptom_triage_assessments where checkin_id = ${lit(checkin.id)};
    select 'urgent_to=' || string_agg(p.email, ',' order by p.email) from public.notifications n join public.profiles p on p.id = n.recipient_id where n.title = 'Urgent assessment suggested' and n.patient_id = ${lit(checkin.patient_id)};
    select 'keyword_to=' || string_agg(p.email, ',' order by p.email) from public.notifications n join public.profiles p on p.id = n.recipient_id where n.title = 'Check-in mentions possible warning signs' and n.patient_id = ${lit(checkin.patient_id)};
    rollback;`);
  assert.match(out, /rules=urgent_assessment/);
  assert.match(out, /ai=urgent_assessment/);
  assert.match(out, /status=ai_unavailable level=urgent_assessment/);
  assert.match(out, /urgent_to=br\.dr@pb\.test,br\.ph@pb\.test/);
  assert.match(out, /keyword_to=br\.dr@pb\.test,br\.ph@pb\.test/);
  assert.ok(!out.includes("br.ph2@pb.test"), "unassigned pharmacist notified");
});

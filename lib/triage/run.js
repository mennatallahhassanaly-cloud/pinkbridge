import "server-only";
// Symptom triage orchestration (server only). Clinician decision support.
//
//   Step 1 (runs before the patient's "saved" reply, never waits for AI):
//     - load the APPROVED protocol, if any (none is shipped)
//     - build the de-identified input
//     - evaluate the protocol rules (or fall back to insufficient_protocol)
//     - keyword check of the patient's own text (imperfect, not triage)
//     - record via system_record_triage_rules (service role); the database
//       notifies the care team at once for prompt/urgent levels and keyword hits
//   Step 2 (scheduled with next/server `after`, after the reply is sent):
//     - AI-assisted review of the de-identified input (if a key is configured)
//     - record via system_record_triage_ai; the database refuses any AI level
//       without an approved protocol and never lets AI lower a level
//
// `db` must be a Supabase client created with the SERVICE ROLE (the recording
// functions are not executable by signed-in users). It is passed in by the
// caller so that tests can supply a fake.
import { buildTriageInput } from "./deidentify.js";
import { evaluateProtocol } from "./protocol.js";
import { detectRedFlags } from "../ai/safety.js";
import { isConfigured } from "../ai/anthropic.js";
import { assessWithAI } from "../ai/triage.js";

const ENTRY_FIELDS = "symptom, other_label, severity, onset_date, trend";

export async function recordRulesStep(db, checkinId) {
  const { data: checkin, error: cErr } = await db.from("symptom_checkins")
    .select(`id, patient_id, checkin_date, note, session_id, overall_feeling, temp_value, temp_unit, symptom_entries(${ENTRY_FIELDS}), symptom_followup_answers(question_id, answer)`)
    .eq("id", checkinId).single();
  if (cErr || !checkin) throw new Error(`triage: check-in not loaded (${cErr?.code || "none"})`);

  const [{ data: protocol }, sessionRes, { data: previous }] = await Promise.all([
    db.from("triage_protocols").select("id, name, version, status, rules, default_level").eq("status", "approved").maybeSingle(),
    checkin.session_id
      ? db.from("chemo_sessions").select("session_number, session_date").eq("id", checkin.session_id).maybeSingle()
      : Promise.resolve({ data: null }),
    db.from("symptom_checkins").select(`checkin_date, symptom_entries(${ENTRY_FIELDS})`)
      .eq("patient_id", checkin.patient_id).neq("id", checkinId)
      .order("checkin_date", { ascending: false }).order("created_at", { ascending: false }).limit(5),
  ]);

  const input = buildTriageInput({ checkin, session: sessionRes?.data || null, previous: previous || [] });
  const evaluation = evaluateProtocol(protocol || null, input);
  const usedProtocol = evaluation.protocolUsed ? protocol : null;
  if (protocol && !evaluation.protocolUsed) console.error(`[triage] approved protocol not usable: ${evaluation.problem}`);

  // Keyword check of free text written by the patient (note and "other" name).
  const text = [checkin.note, ...(checkin.symptom_entries || []).map((e) => e.other_label)].filter(Boolean).join(" \n ");
  const flags = text ? detectRedFlags(text) : null;
  const keywordFlags = flags ? Object.entries(flags).filter(([, v]) => v).map(([group]) => ({ group })) : [];

  const { data: level, error } = await db.rpc("system_record_triage_rules", {
    p_checkin: checkinId,
    p_protocol_id: usedProtocol ? usedProtocol.id : null,
    p_rules_level: usedProtocol ? evaluation.level : null,
    p_matched: evaluation.matched.map((m) => ({ rule_id: m.rule_id, symptom: m.symptom })),
    p_keyword_flags: keywordFlags,
  });
  if (error) throw new Error(`triage: rules not recorded (${error.code || error.message})`);

  return { input, level, protocol: usedProtocol, patientMessages: evaluation.patientMessages, keywordFlags };
}

export async function runAiStep(db, checkinId, input, protocol, opts) {
  let rec;
  if (!isConfigured()) {
    rec = { p_ai_used: false, p_model: null, p_ai_level: null, p_findings: null, p_rationale: "AI not configured on this server.", p_input: null };
  } else {
    const r = await assessWithAI(input, protocol, opts);
    const { previous: _p, ...sent } = input;
    rec = r.ok
      ? { p_ai_used: true, p_model: r.model, p_ai_level: protocol ? r.level : null, p_findings: r.findings, p_rationale: r.rationale, p_input: sent }
      : { p_ai_used: false, p_model: null, p_ai_level: null, p_findings: null, p_rationale: `AI unavailable (${r.error}).`, p_input: sent };
  }
  const { data, error } = await db.rpc("system_record_triage_ai", { p_checkin: checkinId, ...rec });
  if (error) throw new Error(`triage: AI step not recorded (${error.code || error.message})`);
  return data;
}

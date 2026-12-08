"use server";
// Patient side-effect monitoring: server actions. Signed-in patients only.
// Writes go through the database functions from migration 006, which check
// the role and validate everything again.
//
// A check-in carries the adaptive follow-up answers. Documented warning signs
// reported there are shown at once (computed here, no AI) and the database
// notifies the assigned doctor and pharmacist in the same transaction.
//
// After a check-in is saved, triage decision support runs (lib/triage/run.js):
// step 1 (protocol rules + keyword check) before this action returns, so any
// immediate guidance is shown at once; step 2 (AI, de-identified input only)
// after the response with `after`, so the patient never waits for AI.
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordRulesStep, runAiStep } from "@/lib/triage/run";
import { immediateGuidance } from "@/lib/triage/guidance";
import { detectRedFlags } from "@/lib/ai/safety";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getI18n } from "@/lib/i18n/server";
import { todayISODate } from "@/lib/format";
import { parseCheckin, parseSession, isMissingTable } from "@/lib/sideEffects";
import { parseAnswers, parseExtras, presentSymptoms, incompleteQuestions, QUESTION_SET_VERSION } from "@/lib/followup/questions";
import { reportedSigns } from "@/lib/followup/signs";

function firstError(errors, t) {
  const [field, key] = Object.entries(errors)[0];
  return { error: t(`sideEffects.errors.${key}`), field, fields: errors };
}

function dbError(error, t) {
  if (isMissingTable(error)) return { error: t("sideEffects.notSetUp") };
  return { error: friendlyError(error, t) };
}

export async function addChemoSession(prev, formData) {
  const { supabase } = await requireRole("patient");
  const { t } = await getI18n();
  const { value, errors } = parseSession((k) => formData.get(k), todayISODate());
  if (Object.keys(errors).length) return firstError(errors, t);
  const { error } = await supabase.rpc("patient_add_chemo_session", {
    p_session_number: value.number,
    p_session_date: value.date,
    p_note: value.note,
    p_session_time: value.time,
  });
  if (error) return dbError(error, t);
  revalidatePath("/patient/side-effects");
  return { ok: t("sideEffects.ok.sessionAdded") };
}

export async function deleteChemoSession(sessionId) {
  const { supabase } = await requireRole("patient");
  const { t } = await getI18n();
  if (typeof sessionId !== "string" || !/^[0-9a-f-]{36}$/i.test(sessionId)) return { error: t("sideEffects.errors.sessionInvalid") };
  const { error } = await supabase.rpc("patient_delete_chemo_session", { p_session: sessionId });
  if (error) return dbError(error, t);
  revalidatePath("/patient/side-effects");
  return { ok: t("sideEffects.ok.sessionRemoved") };
}

export async function submitCheckin(prev, formData) {
  const { supabase } = await requireRole("patient");
  const { t, locale } = await getI18n();
  const get = (k) => formData.get(k);
  const { value, errors } = parseCheckin(get, todayISODate());
  const present = presentSymptoms(value.entries);
  const { answers, errors: answerErrors } = parseAnswers(get, present);
  const extras = parseExtras(get, { requireOverall: get("mode") === "short" });
  const allErrors = { ...errors, ...answerErrors, ...extras.errors };
  if (Object.keys(allErrors).length) return firstError(allErrors, t);
  const { data: checkinId, error } = await supabase.rpc("patient_submit_symptom_checkin", {
    p_checkin_date: value.checkinDate,
    p_session: value.sessionId,
    p_entries: value.entries,
    p_note: value.note,
    p_answers: answers,
    p_overall: extras.overall,
    p_temp_value: extras.temperature ? extras.temperature.value : null,
    p_temp_unit: extras.temperature ? extras.temperature.unit : null,
    p_temp_measured_at: extras.temperature ? extras.temperature.measuredAt : null,
    p_question_set: QUESTION_SET_VERSION,
  });
  if (error) return dbError(error, t);
  // Documented warning signs and unsure answers: deterministic, from her own
  // answers, shown whatever happens to the triage step below.
  const signs = reportedSigns(answers);
  const incomplete = incompleteQuestions(answers);

  // Keyword guidance from the patient's own text, computed here so it is
  // shown even if the triage step below fails.
  const typed = [value.note, ...value.entries.map((e) => e.other_label)].filter(Boolean).join(" \n ");
  const flags = typed ? detectRedFlags(typed) : null;
  const keywordFlags = flags ? Object.entries(flags).filter(([, v]) => v).map(([group]) => ({ group })) : [];
  let guidance = immediateGuidance(locale, { keywordFlags, signs, incomplete });

  // Triage step 1. If it fails, the check-in is still saved and its record
  // stays "pending / clinical review required"; the patient is not blocked.
  try {
    const admin = createAdminClient();
    const rules = await recordRulesStep(admin, checkinId);
    guidance = immediateGuidance(locale, { keywordFlags, patientMessages: rules.patientMessages, signs, incomplete });
    after(async () => {
      try {
        await runAiStep(admin, checkinId, rules.input, rules.protocol);
      } catch (e) {
        console.error(`[triage] AI step failed: ${e.message}`);
      }
    });
  } catch (e) {
    console.error(`[triage] rules step failed: ${e.message}`);
  }

  revalidatePath("/patient/side-effects");
  revalidatePath("/patient/side-effects/check-in");
  return { ok: t("sideEffects.ok.checkinSaved"), guidance };
}

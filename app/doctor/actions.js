"use server";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { friendlyError } from "@/lib/errors";
import { getI18n } from "@/lib/i18n/server";

function readTimes(formData) {
  return formData
    .getAll("times")
    .map((t) => String(t).trim())
    .filter(Boolean);
}

// Doctor adds a patient (runs ONLY on the server: this file is "use server").
//
// With a care code: link an EXISTING patient (doctor_assign_patient). Every
// failure gets the same answer, so it reveals nothing, and counts toward the
// rate limit in the database.
// Without a code: ask the database first (doctor_prepare_new_patient), which
// rate-limits and records the request. Only the trusted server may call that
// function (service_role): a doctor calling it directly through the Supabase
// API is refused, so it cannot be used to test which e-mails are registered.
// The doctor id passed to it is userId from the VERIFIED session (getClaims in
// requireRole), never a form value; the database re-checks it is a doctor.
//   "create"      -> create the account here with the service-role admin
//                    client, recording THIS doctor (from the verified session,
//                    never from the form) as creator, then link it
//   "own_patient" -> already her patient (e.g. changing the pharmacist): link
//   "exists"      -> someone else's account: ask the patient for her care code
// The role of a created account is always "patient": it is hard-coded below
// and the form cannot change it.
export async function addPatient(prev, formData) {
  const { supabase, userId } = await requireRole("doctor");
  const { t } = await getI18n();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const fullName = String(formData.get("full_name") || "").trim();
  const code = String(formData.get("care_code") || "").trim() || null;
  const pharmacist = formData.get("pharmacist_id") || null;
  if (!email.includes("@")) return { error: t("form.patientEmailRequired") };

  const link = (withCode) =>
    supabase.rpc("doctor_assign_patient", { p_email: email, p_pharmacist: pharmacist, p_code: withCode });

  let result;
  let error;
  let tempPassword = null;

  if (code) {
    ({ data: result, error } = await link(code));
    if (error) return { error: friendlyError(error, t) };
  } else {
    const admin = createAdminClient();
    const { data: prep, error: prepErr } = await admin.rpc("doctor_prepare_new_patient", {
      p_doctor: userId, // from the verified session
      p_email: email,
    });
    if (prepErr) return { error: friendlyError(prepErr, t) };
    if (prep?.status === "rate_limited") return { error: t("errors.link.rateLimited") };
    if (prep?.status === "exists") return { error: t("errors.link.accountExists") };
    if (prep?.status === "create") {
      if (fullName.length < 3) return { error: t("form.newPatientNameRequired") };
      tempPassword = temporaryPassword();
      const { error: createErr } = await admin.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        app_metadata: { role: "patient", created_by_doctor: userId }, // trusted, server-set
        user_metadata: {
          full_name: fullName,
          date_of_birth: formData.get("date_of_birth") || null,
          gender: formData.get("gender") || null,
        },
      });
      // Someone registered this e-mail a moment ago: same answer as "exists"
      if (createErr) return { error: t("errors.link.accountExists") };
    } else if (prep?.status !== "own_patient") {
      return { error: t("form.assignFailed") };
    }
    ({ data: result, error } = await link(null));
    if (error) return { error: friendlyError(error, t) };
  }

  if (result?.status === "rate_limited") return { error: t("errors.link.rateLimited") };
  if (result?.status === "no_match") return { error: t("errors.link.noMatch") };
  if (result?.status === "disabled") return { error: t("errors.link.disabled") };
  if (result?.status !== "linked") return { error: t("form.assignFailed") };

  revalidatePath("/doctor", "layout");
  return {
    ok: tempPassword ? t("ok.patientCreated", { password: tempPassword }) : t("ok.patientAssigned"),
  };
}

// 12 random bytes (96 bits) from the operating system's secure generator
function temporaryPassword() {
  return `Pb-${randomBytes(12).toString("base64url")}7!`;
}

export async function updatePatientDetails(patientId, prev, formData) {
  const { supabase } = await requireRole("doctor");
  const { t } = await getI18n();
  const { error } = await supabase.rpc("doctor_update_patient", {
    p_patient: patientId,
    p_date_of_birth: formData.get("date_of_birth") || null,
    p_gender: formData.get("gender") || "",
    p_allergies: formData.get("allergies") || "",
    p_conditions: formData.get("conditions") || "",
  });
  if (error) return { error: friendlyError(error, t) };
  revalidatePath(`/doctor/patients/${patientId}`);
  return { ok: t("ok.patientDetailsSaved") };
}

export async function addMedication(patientId, prev, formData) {
  const { supabase } = await requireRole("doctor");
  const { t } = await getI18n();
  let medicationId = formData.get("medication_id");

  // Optional: add a new medication to the catalog first
  if (medicationId === "new") {
    const name = String(formData.get("new_name") || "").trim();
    const generic = String(formData.get("new_generic") || "").trim().toLowerCase();
    const strength = String(formData.get("new_strength") || "").trim();
    if (!name || !generic) return { error: t("form.newMedRequired") };
    const { data, error } = await supabase
      .from("medications")
      .insert({ name, generic_name: generic, strength: strength || null, form: formData.get("new_form") || null })
      .select("id")
      .single();
    if (error) return { error: friendlyError(error, t) };
    medicationId = data.id;
  }
  if (!medicationId) return { error: t("form.chooseMedication") };

  const { error } = await supabase.rpc("doctor_add_medication", {
    p_patient: patientId,
    p_medication: medicationId,
    p_dose: String(formData.get("dose") || ""),
    p_times: readTimes(formData),
    p_start: formData.get("start_date") || null,
    p_end: formData.get("end_date") || null,
    p_instructions: String(formData.get("instructions") || ""),
  });
  if (error) return { error: friendlyError(error, t) };
  revalidatePath(`/doctor/patients/${patientId}`);
  return { ok: t("ok.medAdded") };
}

export async function updateMedication(scheduleId, patientId, prev, formData) {
  const { supabase } = await requireRole("doctor");
  const { t } = await getI18n();
  const { error } = await supabase.rpc("doctor_update_medication", {
    p_schedule: scheduleId,
    p_dose: String(formData.get("dose") || ""),
    p_times: readTimes(formData),
    p_end: formData.get("end_date") || null,
    p_instructions: String(formData.get("instructions") || ""),
    p_reason: String(formData.get("reason") || ""),
  });
  if (error) return { error: friendlyError(error, t) };
  revalidatePath(`/doctor/patients/${patientId}`);
  return { ok: t("ok.planUpdated") };
}

export async function stopMedication(scheduleId, patientId, prev, formData) {
  const { supabase } = await requireRole("doctor");
  const { t } = await getI18n();
  const { error } = await supabase.rpc("doctor_stop_medication", {
    p_schedule: scheduleId,
    p_reason: String(formData.get("reason") || ""),
  });
  if (error) return { error: friendlyError(error, t) };
  revalidatePath(`/doctor/patients/${patientId}`);
  return { ok: t("ok.medStopped") };
}

export async function respondRecommendation(recId, patientId, prev, formData) {
  const { supabase } = await requireRole("doctor");
  const { t } = await getI18n();
  const { error } = await supabase.rpc("doctor_respond_recommendation", {
    p_id: recId,
    p_status: String(formData.get("status")),
    p_response: String(formData.get("response") || ""),
  });
  if (error) return { error: friendlyError(error, t) };
  revalidatePath("/doctor", "layout");
  return { ok: t("ok.responseSent") };
}

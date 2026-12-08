"use server";
// Doctor or pharmacist: add a note or recommendation to a patient's symptom
// check-in. The database function checks the role and the ACTIVE assignment
// (is_doctor_of / is_pharmacist_of); this action checks the role too.
// A review never changes treatment.
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getI18n } from "@/lib/i18n/server";
import { isMissingTable } from "@/lib/sideEffects";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function addSymptomReview(role, checkinId, patientId, prev, formData) {
  if (role !== "doctor" && role !== "pharmacist") throw new Error("invalid role");
  const { supabase } = await requireRole(role);
  const { t } = await getI18n();
  if (!UUID.test(String(checkinId)) || !UUID.test(String(patientId))) return { error: t("sideEffects.errors.checkinNotFound") };
  const kind = String(formData.get("kind") || "");
  const body = String(formData.get("body") || "").trim();
  const visible = formData.get("visible_to_patient") === "on";
  if (kind !== "note" && kind !== "recommendation") return { error: t("sideEffects.errors.reviewKind") };
  if (body.length < 1 || body.length > 1000) return { error: t("sideEffects.errors.reviewLength") };
  const { error } = await supabase.rpc("staff_add_symptom_review", {
    p_checkin: checkinId, p_kind: kind, p_body: body, p_visible_to_patient: visible,
  });
  if (error) return { error: isMissingTable(error) ? t("sideEffects.notSetUp") : friendlyError(error, t) };
  revalidatePath(`/${role}/patients/${patientId}/symptoms`);
  return { ok: t("sideEffects.ok.reviewAdded") };
}

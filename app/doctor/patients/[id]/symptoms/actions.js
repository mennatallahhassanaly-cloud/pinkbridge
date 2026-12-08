"use server";
// Doctor: acknowledge (review) a patient's symptom check-in.
// The database function checks that the doctor is actively assigned to the
// patient, allows one acknowledgement per check-in, and changes no treatment.
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getI18n } from "@/lib/i18n/server";
import { isMissingTable, MAX_NOTE } from "@/lib/sideEffects";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function acknowledgeCheckin(checkinId, patientId, prev, formData) {
  const { supabase } = await requireRole("doctor");
  const { t } = await getI18n();
  if (!UUID.test(String(checkinId)) || !UUID.test(String(patientId))) return { error: t("sideEffects.errors.checkinNotFound") };
  const note = String(formData.get("review_note") || "").trim();
  if (note.length > MAX_NOTE) return { error: t("sideEffects.errors.noteTooLong") };
  const { error } = await supabase.rpc("doctor_acknowledge_checkin", { p_checkin: checkinId, p_note: note || null });
  if (error) return { error: isMissingTable(error) ? t("sideEffects.notSetUp") : friendlyError(error, t) };
  revalidatePath(`/doctor/patients/${patientId}/symptoms`);
  revalidatePath(`/doctor/patients/${patientId}`);
  return { ok: t("sideEffects.ok.acknowledged") };
}

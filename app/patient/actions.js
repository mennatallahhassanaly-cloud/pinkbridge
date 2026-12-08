"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getI18n } from "@/lib/i18n/server";

export async function logDose(doseId, status) {
  const { supabase } = await requireRole("patient");
  const { t } = await getI18n();
  const { error } = await supabase.rpc("patient_log_dose", { p_dose: doseId, p_status: status, p_note: null });
  revalidatePath("/patient", "layout");
  if (error) return { error: friendlyError(error, t) };
  return { ok: status === "taken" ? t("ok.doseTaken") : t("ok.doseMissed") };
}

// Patient gets a fresh care code (valid 7 days). The database does the work;
// the old code stops working immediately.
export async function renewCareCode() {
  const { supabase } = await requireRole("patient");
  const { t } = await getI18n();
  const { error } = await supabase.rpc("patient_new_care_code");
  revalidatePath("/patient/profile");
  if (error) return { error: friendlyError(error, t) };
  return { ok: t("ok.careCodeRenewed") };
}

export async function updateMyProfile(prev, formData) {
  const { supabase, userId } = await requireRole("patient");
  const { t } = await getI18n();
  const fullName = String(formData.get("full_name") || "").trim();
  if (fullName.length < 3) return { error: t("form.fullNameRequired") };
  const { error: e1 } = await supabase.from("profiles")
    .update({ full_name: fullName, phone: String(formData.get("phone") || "").trim() || null }).eq("id", userId);
  if (e1) return { error: friendlyError(e1, t) };
  const { error: e2 } = await supabase.from("patients")
    .update({ allergies: String(formData.get("allergies") || "").trim() || null }).eq("id", userId);
  if (e2) return { error: friendlyError(e2, t) };
  revalidatePath("/patient", "layout");
  return { ok: t("ok.profileSaved") };
}

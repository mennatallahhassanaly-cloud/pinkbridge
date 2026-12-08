"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getI18n } from "@/lib/i18n/server";

export async function sendRecommendation(patientId, prev, formData) {
  const { supabase } = await requireRole("pharmacist");
  const { t } = await getI18n();
  const { error } = await supabase.rpc("pharmacist_recommend", {
    p_patient: patientId,
    p_category: String(formData.get("category") || "other"),
    p_message: String(formData.get("message") || ""),
    p_schedule: formData.get("schedule_id") || null,
    p_prescription: formData.get("prescription_id") || null,
  });
  if (error) return { error: friendlyError(error, t) };
  revalidatePath("/pharmacist", "layout");
  return { ok: t("ok.recommendationSent") };
}

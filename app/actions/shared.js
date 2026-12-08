"use server";
// Actions used by more than one role.
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { friendlyError } from "@/lib/errors";
import { getI18n } from "@/lib/i18n/server";

export async function markAllRead() {
  const { supabase, userId } = await getSession();
  await supabase.from("notifications").update({ is_read: true }).eq("recipient_id", userId).eq("is_read", false);
  revalidatePath("/", "layout");
}

export async function markRead(id) {
  const { supabase } = await getSession();
  await supabase.from("notifications").update({ is_read: true }).eq("id", id);
  revalidatePath("/", "layout");
}

// Pharmacist or doctor approves / rejects a prescription
export async function reviewPrescription(prescriptionId, prev, formData) {
  const { supabase } = await getSession();
  const { t } = await getI18n();
  const decision = String(formData.get("decision"));
  const note = String(formData.get("note") || "");
  const { error } = await supabase.rpc("review_prescription", {
    p_prescription: prescriptionId, p_decision: decision, p_note: note,
  });
  if (error) return { error: friendlyError(error, t) };
  revalidatePath("/", "layout");
  return { ok: decision === "approved" ? t("ok.rxApproved") : t("ok.rxRejected") };
}

// Runs the same missed-dose rule as the 5-minute background job, right now
export async function runMissedDoseCheck() {
  const { supabase } = await getSession();
  const { t } = await getI18n();
  const { data, error } = await supabase.rpc("staff_mark_missed_doses");
  if (error) return { error: friendlyError(error, t) };
  revalidatePath("/", "layout");
  return { ok: t("ok.missedCheck", { count: Number(data) || 0 }) };
}

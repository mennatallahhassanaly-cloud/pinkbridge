import "server-only";

export async function unreadCount(supabase, userId) {
  const { count } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("recipient_id", userId)
    .eq("is_read", false);
  return count || 0;
}

// Adherence over the last N days (only past doses), via the SQL function
export async function adherence(supabase, patientId, days = 7) {
  const { data } = await supabase.rpc("patient_adherence", { p_patient: patientId, p_days: days });
  const row = Array.isArray(data) ? data[0] : data;
  return row || { taken: 0, missed: 0, total: 0, rate: null };
}

// Error messages moved to lib/errors.js (translated). Re-exported for existing imports.
export { friendlyError } from "@/lib/errors";

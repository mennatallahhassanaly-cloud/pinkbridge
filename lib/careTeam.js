import "server-only";

// Loads the patients assigned to a doctor or pharmacist, with adherence
// figures computed from real dose logs (last 7 days, past doses only).
export async function loadAssignedPatients(supabase, staffId, role) {
  const column = role === "doctor" ? "doctor_id" : "pharmacist_id";
  const { data: assignments } = await supabase
    .from("patient_assignments")
    .select("patient_id, doctor_id, pharmacist_id, created_at")
    .eq(column, staffId)
    .eq("active", true)
    .order("created_at", { ascending: false });

  const ids = [...new Set((assignments || []).map((a) => a.patient_id))];
  if (!ids.length) return [];

  const staffIds = [...new Set((assignments || []).flatMap((a) => [a.doctor_id, a.pharmacist_id]).filter(Boolean))];
  const since7 = new Date(Date.now() - 7 * 86400000).toISOString();
  const since48 = new Date(Date.now() - 48 * 3600000).toISOString();
  const nowIso = new Date().toISOString();

  const [{ data: profiles }, { data: patients }, { data: staff }, { data: doses }, { data: meds }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, phone").in("id", ids),
    supabase.from("patients").select("id, date_of_birth, gender, allergies, conditions").in("id", ids),
    supabase.from("profiles").select("id, full_name").in("id", staffIds),
    supabase
      .from("dose_logs")
      .select("patient_id, status, scheduled_at")
      .in("patient_id", ids)
      .gte("scheduled_at", since7)
      .lte("scheduled_at", nowIso)
      .in("status", ["taken", "missed"]),
    supabase.from("medication_schedules").select("patient_id").in("patient_id", ids).eq("status", "active"),
  ]);

  const byId = (rows) => Object.fromEntries((rows || []).map((r) => [r.id, r]));
  const P = byId(profiles), PT = byId(patients), S = byId(staff);

  return ids.map((id) => {
    const a = assignments.find((x) => x.patient_id === id);
    const mine = (doses || []).filter((d) => d.patient_id === id);
    const taken = mine.filter((d) => d.status === "taken").length;
    const missed = mine.filter((d) => d.status === "missed").length;
    const missed48 = mine.filter((d) => d.status === "missed" && d.scheduled_at >= since48).length;
    return {
      id,
      ...PT[id],
      full_name: P[id]?.full_name || "—",
      email: P[id]?.email,
      phone: P[id]?.phone,
      doctor_name: S[a.doctor_id]?.full_name,
      pharmacist_name: a.pharmacist_id ? S[a.pharmacist_id]?.full_name : null,
      assigned_at: a.created_at,
      taken,
      missed,
      missed48,
      rate: taken + missed ? Math.round((1000 * taken) / (taken + missed)) / 10 : null,
      activeMeds: (meds || []).filter((m) => m.patient_id === id).length,
    };
  });
}

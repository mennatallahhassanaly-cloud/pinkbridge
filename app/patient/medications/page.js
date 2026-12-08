import { requireRole } from "@/lib/auth";
import { Card, Badge, EmptyState, PageHeader } from "@/components/ui";
import HistoryTimeline from "@/components/HistoryTimeline";
import { Ltr, Auto } from "@/components/Bidi";
import { shortTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("patient.meds.metaTitle") };
}

export default async function PatientMedications() {
  const { supabase, profile } = await requireRole("patient");
  const { t, f } = await getI18n();
  const [{ data: schedules }, { data: history }, { data: team }] = await Promise.all([
    supabase.from("medication_schedules")
      .select("id, dose, times, start_date, end_date, instructions, status, created_by, medications(name, generic_name, strength, form), prescription_items(prescriptions(status))")
      .eq("patient_id", profile.id).order("created_at", { ascending: false }),
    supabase.from("treatment_change_history").select("id, schedule_id, action, old_value, new_value, reason, created_at, changed_by")
      .eq("patient_id", profile.id).order("created_at", { ascending: false }).limit(20),
    supabase.from("patient_assignments").select("doctor_id, pharmacist_id").eq("patient_id", profile.id).eq("active", true),
  ]);
  const ids = [...new Set([...(history || []).map((h) => h.changed_by), ...(schedules || []).map((s) => s.created_by)])];
  const { data: staff } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const names = Object.fromEntries((staff || []).map((s) => [s.id, s.full_name]));
  const medName = Object.fromEntries((schedules || []).map((s) => [s.id, `${s.medications.name} ${s.medications.strength || ""}`.trim()]));
  const active = (schedules || []).filter((s) => s.status === "active");
  const stopped = (schedules || []).filter((s) => s.status === "stopped");
  const formLabel = (form) => {
    const label = t(`common.medForm.${form}`);
    return label === `common.medForm.${form}` ? form : label;
  };

  return (
    <>
      <PageHeader title={t("patient.meds.title")} subtitle={t("patient.meds.subtitle", { count: active.length })} />
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title={t("patient.meds.current")}>
            {!active.length ? (
              <EmptyState
                title={team?.length ? t("patient.meds.noActive") : t("patient.meds.noTeam")}
                text={team?.length ? "" : t("patient.meds.noTeamText")}
              />
            ) : (
              <ul className="space-y-3">
                {active.map((s) => {
                  const rx = s.prescription_items?.[0]?.prescriptions;
                  return (
                    <li key={s.id} className="rounded-xl border border-ink-200 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="text-base font-semibold text-ink-900">
                            <Ltr>{s.medications.name} <span className="font-normal text-ink-500">{s.medications.strength}</span></Ltr>
                          </p>
                          <p className="text-xs text-ink-500">
                            <Ltr>{s.medications.generic_name}</Ltr>{s.medications.form ? ` · ${formLabel(s.medications.form)}` : ""}
                          </p>
                        </div>
                        {rx?.status === "approved" && <Badge tone="green">{t("patient.meds.checkedByPharmacist")}</Badge>}
                      </div>
                      <p className="mt-2 text-sm text-ink-800"><b><Auto>{s.dose}</Auto></b></p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {s.times.map((time) => <Badge key={time} tone="blue"><Ltr>{shortTime(time)}</Ltr></Badge>)}
                      </div>
                      {s.instructions && <Auto as="p" className="mt-2 block text-sm text-ink-600">{s.instructions}</Auto>}
                      <p className="mt-2 text-xs text-ink-500">
                        {t("patient.meds.since", { date: f.plainDate(s.start_date) })}
                        {s.end_date ? ` ${t("patient.meds.until", { date: f.plainDate(s.end_date) })}` : ` · ${t("common.ongoing")}`}
                        {" · "}{t("common.doctorName", { name: names[s.created_by] || "" })}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          {!!stopped.length && (
            <Card title={t("patient.meds.stopped")}>
              <ul className="divide-y divide-ink-100 text-sm">
                {stopped.map((s) => (
                  <li key={s.id} className="flex justify-between gap-3 py-2">
                    <span className="text-ink-700"><Ltr>{s.medications.name} {s.medications.strength}</Ltr></span>
                    <span className="text-xs text-ink-500">{s.end_date ? t("patient.meds.ended", { date: f.plainDate(s.end_date) }) : ""}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
        <Card title={t("patient.meds.changes")} className="lg:col-span-2">
          <HistoryTimeline items={history || []} names={names} medName={medName} />
        </Card>
      </div>
    </>
  );
}

import { requireRole } from "@/lib/auth";
import { adherence } from "@/lib/queries";
import { Card, Badge, EmptyState, PageHeader, StatCard } from "@/components/ui";
import AdherenceStrip from "@/components/AdherenceStrip";
import { Ltr, Auto } from "@/components/Bidi";
import { TZ, adherenceTone, daysAgoISO, nowISO } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("patient.history.metaTitle") };
}

export default async function PatientHistory() {
  const { supabase, profile } = await requireRole("patient");
  const { t, f } = await getI18n();
  const since = daysAgoISO(30);
  const [{ data: doses }, { data: schedules }, a30] = await Promise.all([
    supabase.from("dose_logs").select("id, schedule_id, scheduled_at, status, logged_at, logged_by")
      .eq("patient_id", profile.id).gte("scheduled_at", since).lte("scheduled_at", nowISO())
      .order("scheduled_at", { ascending: false }),
    supabase.from("medication_schedules").select("id, dose, medications(name, strength)").eq("patient_id", profile.id),
    adherence(supabase, profile.id, 30),
  ]);
  const S = Object.fromEntries((schedules || []).map((s) => [s.id, s]));
  const groups = {};
  for (const d of doses || []) {
    const k = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(d.scheduled_at));
    (groups[k] ||= []).push(d);
  }

  function statusLabel(d) {
    if (d.status === "taken") return d.logged_at ? t("dose.takenAt", { time: f.time(d.logged_at) }) : t("dose.taken");
    if (d.status === "missed") return d.logged_by === "system" ? t("dose.notConfirmed") : t("dose.notTaken");
    return t("dose.pending");
  }

  return (
    <>
      <PageHeader title={t("patient.history.title")} subtitle={t("patient.history.subtitle")} />
      <div className="grid grid-cols-3 gap-3">
        <StatCard label={t("patient.history.adherence")} value={a30.rate === null ? t("common.none") : t("common.percent", { value: a30.rate })} tone={adherenceTone(a30.rate)} />
        <StatCard label={t("patient.history.taken")} value={a30.taken} tone="green" />
        <StatCard label={t("patient.history.missed")} value={a30.missed} tone={a30.missed ? "red" : "slate"} />
      </div>
      <Card title={t("patient.history.daily")} className="mt-5"><AdherenceStrip doses={doses || []} /></Card>
      <Card title={t("patient.history.log")} className="mt-5">
        {!doses?.length ? (
          <EmptyState title={t("patient.history.empty")} />
        ) : (
          <div className="space-y-4">
            {Object.entries(groups).map(([day, items]) => (
              <div key={day}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-ink-500">{f.day(items[0].scheduled_at)}</p>
                <ul className="divide-y divide-ink-100">
                  {items.map((d) => (
                    <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <span>
                        <b><Ltr>{f.time(d.scheduled_at)}</Ltr></b> · <Ltr>{S[d.schedule_id]?.medications.name} {S[d.schedule_id]?.medications.strength}</Ltr> · <Auto>{S[d.schedule_id]?.dose}</Auto>
                      </span>
                      <Badge tone={d.status === "taken" ? "green" : d.status === "missed" ? "red" : "slate"}>{statusLabel(d)}</Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

import Link from "next/link";
import { Activity, CalendarCheck, AlertTriangle, Clock, ClipboardList, ChevronRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { adherence } from "@/lib/queries";
import { Card, StatCard, Badge, EmptyState, PageHeader, SafetyNote } from "@/components/ui";
import DoseButtons from "@/components/DoseButtons";
import { Ltr, Auto } from "@/components/Bidi";
import { riyadhDayRange, adherenceTone, nowMs, nowISO } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { renderNotification } from "@/lib/notifications";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("patient.today.metaTitle") };
}

export default async function PatientToday() {
  const { supabase, profile } = await requireRole("patient");
  const { t, f } = await getI18n();
  const today = riyadhDayRange(0);
  const now = nowMs();

  const [{ data: doses }, { data: schedules }, { data: updates }, a7] = await Promise.all([
    supabase.from("dose_logs").select("id, schedule_id, scheduled_at, status, logged_at, logged_by")
      .eq("patient_id", profile.id).gte("scheduled_at", today.start).lt("scheduled_at", today.end).order("scheduled_at"),
    supabase.from("medication_schedules").select("id, dose, instructions, medications(name, strength, form)").eq("patient_id", profile.id),
    supabase.from("notifications").select("id, title, body, created_at, link").eq("recipient_id", profile.id)
      .eq("type", "plan_updated").order("created_at", { ascending: false }).limit(3),
    adherence(supabase, profile.id, 7),
  ]);

  const S = Object.fromEntries((schedules || []).map((s) => [s.id, s]));
  const list = doses || [];
  const taken = list.filter((d) => d.status === "taken").length;
  const missed = list.filter((d) => d.status === "missed").length;
  const next = list.find((d) => d.status === "pending" && new Date(d.scheduled_at).getTime() > now);
  const nextS = next ? S[next.schedule_id] : null;

  return (
    <>
      <PageHeader title={t("patient.today.hello", { name: profile.full_name.split(" ")[0] })} subtitle={f.day(nowISO())} />

      {next && (
        <div className="mb-4 rounded-2xl bg-gradient-to-br from-brand-700 to-brand-600 p-5 text-white shadow-sm">
          <p className="flex items-center gap-1.5 text-sm text-brand-100"><Clock size={16} /> {t("patient.today.nextDose")}</p>
          <p className="mt-1 text-2xl font-semibold"><Ltr>{f.time(next.scheduled_at)}</Ltr></p>
          <p className="mt-1 text-brand-50">
            <Ltr>{`${nextS?.medications.name || ""} ${nextS?.medications.strength || ""}`.trim()}</Ltr> · <Auto>{nextS?.dose}</Auto>
          </p>
          {nextS?.instructions && <Auto as="p" className="mt-0.5 block text-sm text-brand-100">{nextS.instructions}</Auto>}
        </div>
      )}

      <div className="grid grid-cols-3 gap-3">
        <StatCard label={t("patient.today.takenToday")} value={<Ltr>{t("common.ofTotal", { done: taken, total: list.length })}</Ltr>} icon={CalendarCheck} tone="green" />
        <StatCard label={t("patient.today.missedToday")} value={missed} icon={AlertTriangle} tone={missed ? "red" : "slate"} />
        <StatCard label={t("patient.today.adherence7")} value={a7.rate === null ? t("common.none") : t("common.percent", { value: a7.rate })} icon={Activity} tone={adherenceTone(a7.rate)} />
      </div>

      <Link href="/patient/side-effects" className="mt-4 flex items-center gap-3 rounded-2xl border border-ink-200 bg-white p-4 shadow-sm hover:border-brand-200 hover:bg-brand-50">
        <ClipboardList size={22} className="shrink-0 text-brand-600" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-ink-900">{t("sideEffects.today.title")}</span>
          <span className="block text-xs text-ink-600">{t("sideEffects.today.text")}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-ink-400 rtl:-scale-x-100" aria-hidden="true" />
      </Link>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <Card title={t("patient.today.schedule")} className="lg:col-span-3">
          {!list.length ? (
            <EmptyState title={t("patient.today.noDoses")} text={t("patient.today.noDosesText")} />
          ) : (
            <ul className="divide-y divide-ink-100">
              {list.map((d) => {
                const s = S[d.schedule_id];
                const due = new Date(d.scheduled_at).getTime();
                const canRecord = d.status === "pending" && due <= now + 2 * 3600000;
                return (
                  <li key={d.id} className="flex flex-wrap items-center gap-3 py-3">
                    <div className="w-14 shrink-0 text-center">
                      <p className="text-base font-semibold text-ink-900"><Ltr>{f.time(d.scheduled_at)}</Ltr></p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink-900">
                        <Ltr>{s?.medications.name} <span className="font-normal text-ink-500">{s?.medications.strength}</span></Ltr>
                      </p>
                      <p className="text-sm text-ink-600">
                        <Auto>{s?.dose}</Auto>
                        {s?.instructions && <> · <Auto>{s.instructions}</Auto></>}
                      </p>
                    </div>
                    {canRecord ? (
                      <DoseButtons doseId={d.id} />
                    ) : d.status === "pending" ? (
                      <Badge tone="slate">{t("dose.upcoming")}</Badge>
                    ) : d.status === "taken" ? (
                      <Badge tone="green">{d.logged_at ? t("dose.takenAt", { time: f.time(d.logged_at) }) : t("dose.taken")}</Badge>
                    ) : (
                      <Badge tone="red">{d.logged_by === "system" ? t("dose.missedAuto") : t("dose.missed")}</Badge>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          <div className="mt-3">
            <SafetyNote>{t("dose.doubleDoseWarning")}</SafetyNote>
          </div>
        </Card>

        <Card title={t("patient.today.latestUpdates")} className="lg:col-span-2" action={<Link href="/patient/medications" className="text-sm font-medium text-brand-600">{t("patient.today.myPlan")}</Link>}>
          {!updates?.length ? (
            <EmptyState title={t("history.noChanges")} />
          ) : (
            <ul className="space-y-3">
              {updates.map((u) => {
                const text = renderNotification(u, t);
                return (
                  <li key={u.id} className="rounded-xl bg-ink-50 p-3 ring-1 ring-inset ring-ink-100">
                    <p className="text-sm font-medium text-ink-900">{text.title}</p>
                    {text.body && <p className="mt-0.5 text-sm text-ink-700">{text.body}</p>}
                    <p className="mt-1 text-xs text-ink-500">{f.dateTime(u.created_at)}</p>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}

import Link from "next/link";
import { Users, BellRing, MessageSquareText, Activity, ChevronRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { loadAssignedPatients } from "@/lib/careTeam";
import { Card, StatCard, PageHeader, Badge, EmptyState, btn } from "@/components/ui";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import NotificationsList from "@/components/NotificationsList";
import { Auto } from "@/components/Bidi";
import { runMissedDoseCheck } from "@/app/actions/shared";
import { adherenceTone } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("doctor.dashboard.metaTitle") };
}

export default async function DoctorDashboard() {
  const { supabase, profile } = await requireRole("doctor");
  const { t } = await getI18n();
  const patients = await loadAssignedPatients(supabase, profile.id, "doctor");

  const [{ count: pendingRecs }, { count: alerts }] = await Promise.all([
    supabase.from("recommendations").select("id", { count: "exact", head: true }).eq("doctor_id", profile.id).eq("status", "pending"),
    supabase.from("notifications").select("id", { count: "exact", head: true })
      .eq("recipient_id", profile.id).eq("type", "adherence_alert").eq("is_read", false),
  ]);

  const rated = patients.filter((p) => p.rate !== null);
  const avg = rated.length ? Math.round(rated.reduce((s, p) => s + p.rate, 0) / rated.length) : null;
  const attention = patients
    .filter((p) => p.missed48 > 0 || (p.rate !== null && p.rate < 80))
    .sort((a, b) => b.missed48 - a.missed48 || (a.rate ?? 100) - (b.rate ?? 100));
  const pct = (v) => (v === null ? t("common.noData") : t("common.percent", { value: v }));

  return (
    <>
      <PageHeader
        title={t("doctor.dashboard.welcome", { name: profile.full_name.split(" ")[0] })}
        subtitle={t("doctor.dashboard.subtitle")}
        action={<Link href="/doctor/patients" className={btn.primary}>{t("doctor.dashboard.addPatient")}</Link>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("doctor.dashboard.myPatients")} value={patients.length} icon={Users} />
        <StatCard label={t("doctor.dashboard.avgAdherence")} value={avg === null ? t("common.none") : t("common.percent", { value: avg })} icon={Activity} tone={adherenceTone(avg)} hint={t("doctor.dashboard.pastDosesOnly")} />
        <StatCard label={t("doctor.dashboard.unreadAlerts")} value={alerts || 0} icon={BellRing} tone={alerts ? "red" : "green"} />
        <StatCard label={t("doctor.dashboard.pendingRecs")} value={pendingRecs || 0} icon={MessageSquareText} tone={pendingRecs ? "amber" : "slate"} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title={t("doctor.dashboard.needsAttention")} action={<Badge tone={attention.length ? "red" : "green"}>{attention.length}</Badge>}>
            {!patients.length ? (
              <EmptyState title={t("doctor.dashboard.noPatients")} text={t("doctor.dashboard.noPatientsText")} href="/doctor/patients" linkText={t("doctor.dashboard.addAPatient")} />
            ) : !attention.length ? (
              <EmptyState title={t("doctor.dashboard.allOnTrack")} text={t("doctor.dashboard.allOnTrackText")} />
            ) : (
              <ul className="divide-y divide-ink-100">
                {attention.map((p) => (
                  <li key={p.id}>
                    <Link href={`/doctor/patients/${p.id}`} className="flex items-center gap-3 py-3 hover:bg-ink-50">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink-900"><Auto>{p.full_name}</Auto></p>
                        <p className="text-xs text-ink-500">
                          {t("doctor.dashboard.missed48", { missed: p.missed48 })} · {t("doctor.dashboard.activeMeds", { count: p.activeMeds })}
                        </p>
                      </div>
                      <Badge tone={adherenceTone(p.rate)}>{pct(p.rate)}</Badge>
                      <ChevronRight size={16} className="text-ink-400 rtl:-scale-x-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t("doctor.dashboard.checkTitle")}>
            <p className="text-sm text-ink-600">{t("doctor.dashboard.checkText")}</p>
            <ActionForm action={runMissedDoseCheck} className="mt-3">
              <SubmitButton className={btn.secondary} pendingText={t("common.checking")}>{t("doctor.dashboard.runCheck")}</SubmitButton>
            </ActionForm>
          </Card>
        </div>
        <div className="lg:col-span-2">
          <NotificationsList supabase={supabase} userId={profile.id} title={t("notifications.latestAlerts")} limit={8} />
        </div>
      </div>
    </>
  );
}

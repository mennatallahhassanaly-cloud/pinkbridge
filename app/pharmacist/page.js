import Link from "next/link";
import { Users, ClipboardCheck, BellRing, MessageSquareText, ChevronRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { loadAssignedPatients } from "@/lib/careTeam";
import { Card, StatCard, PageHeader, Badge, EmptyState } from "@/components/ui";
import NotificationsList from "@/components/NotificationsList";
import { Ltr, Auto } from "@/components/Bidi";
import { adherenceTone } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("pharmacist.dashboard.metaTitle") };
}

export default async function PharmacistDashboard() {
  const { supabase, profile } = await requireRole("pharmacist");
  const { t, f } = await getI18n();
  const patients = await loadAssignedPatients(supabase, profile.id, "pharmacist");
  const ids = patients.map((p) => p.id);
  const names = Object.fromEntries(patients.map((p) => [p.id, p.full_name]));

  const [{ data: pending }, { count: alerts }, { count: openRecs }] = await Promise.all([
    ids.length
      ? supabase.from("prescriptions").select("id, patient_id, source, created_at, prescription_items(drug_name, strength, dose)")
          .in("patient_id", ids).eq("status", "pending_review").order("created_at", { ascending: true })
      : { data: [] },
    supabase.from("notifications").select("id", { count: "exact", head: true })
      .eq("recipient_id", profile.id).eq("type", "adherence_alert").eq("is_read", false),
    supabase.from("recommendations").select("id", { count: "exact", head: true }).eq("pharmacist_id", profile.id).eq("status", "pending"),
  ]);

  const attention = patients.filter((p) => p.missed48 > 0 || (p.rate !== null && p.rate < 80));

  return (
    <>
      <PageHeader title={t("pharmacist.dashboard.welcome", { name: profile.full_name.split(" ")[0] })} subtitle={t("pharmacist.dashboard.subtitle")} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("pharmacist.dashboard.assigned")} value={patients.length} icon={Users} />
        <StatCard label={t("pharmacist.dashboard.toReview")} value={pending?.length || 0} icon={ClipboardCheck} tone={pending?.length ? "amber" : "green"} />
        <StatCard label={t("pharmacist.dashboard.unreadAlerts")} value={alerts || 0} icon={BellRing} tone={alerts ? "red" : "green"} />
        <StatCard label={t("pharmacist.dashboard.awaitingDoctor")} value={openRecs || 0} icon={MessageSquareText} tone="teal" />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title={t("pharmacist.dashboard.queue")} action={<Link href="/pharmacist/prescriptions" className="text-sm font-medium text-brand-600">{t("common.all")}</Link>}>
            {!pending?.length ? (
              <EmptyState title={t("pharmacist.dashboard.nothingToReview")} text={t("pharmacist.dashboard.nothingToReviewText")} />
            ) : (
              <ul className="divide-y divide-ink-100">
                {pending.map((rx) => (
                  <li key={rx.id}>
                    <Link href={`/pharmacist/prescriptions/${rx.id}`} className="flex items-center gap-3 py-3 hover:bg-ink-50">
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-ink-900"><Auto>{names[rx.patient_id]}</Auto></p>
                        <p className="truncate text-sm text-ink-600">
                          <Ltr>{rx.prescription_items.map((i) => `${i.drug_name || "?"} ${i.strength || ""} · ${i.dose || ""}`).join("; ")}</Ltr>
                        </p>
                        <p className="text-xs text-ink-500">
                          {rx.source === "upload" ? t("pharmacist.dashboard.uploadedByPatient") : t("pharmacist.dashboard.fromDoctor")} · {f.dateTime(rx.created_at)}
                        </p>
                      </div>
                      <Badge tone="amber">{t("pharmacist.dashboard.review")}</Badge>
                      <ChevronRight size={16} className="text-ink-400 rtl:-scale-x-100" />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title={t("pharmacist.dashboard.followUp")}>
            {!attention.length ? (
              <EmptyState title={t("pharmacist.dashboard.noConcerns")} />
            ) : (
              <ul className="divide-y divide-ink-100">
                {attention.map((p) => (
                  <li key={p.id}>
                    <Link href={`/pharmacist/patients/${p.id}`} className="flex items-center gap-3 py-3 hover:bg-ink-50">
                      <p className="flex-1 font-medium text-ink-900"><Auto>{p.full_name}</Auto></p>
                      {p.missed48 > 0 && <Badge tone="red">{t("pharmacist.dashboard.missed48", { count: p.missed48 })}</Badge>}
                      <Badge tone={adherenceTone(p.rate)}>{p.rate === null ? t("common.noData") : t("common.percent", { value: p.rate })}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="lg:col-span-2">
          <NotificationsList supabase={supabase} userId={profile.id} title={t("notifications.latestAlerts")} limit={8} />
        </div>
      </div>
    </>
  );
}

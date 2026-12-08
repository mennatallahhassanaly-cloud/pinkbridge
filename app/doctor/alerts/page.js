import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { Card, PageHeader, Badge, EmptyState } from "@/components/ui";
import NotificationsList from "@/components/NotificationsList";
import { Auto } from "@/components/Bidi";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("doctor.alerts.metaTitle") };
}

export default async function DoctorAlerts() {
  const { supabase, profile } = await requireRole("doctor");
  const { t, f } = await getI18n();
  const { data: recs } = await supabase
    .from("recommendations")
    .select("id, patient_id, pharmacist_id, category, message, status, created_at")
    .eq("doctor_id", profile.id)
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  const ids = [...new Set((recs || []).flatMap((r) => [r.patient_id, r.pharmacist_id]))];
  const { data: names } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const N = Object.fromEntries((names || []).map((n) => [n.id, n.full_name]));

  return (
    <>
      <PageHeader title={t("doctor.alerts.title")} subtitle={t("doctor.alerts.subtitle")} />
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <NotificationsList supabase={supabase} userId={profile.id} />
        </div>
        <div className="lg:col-span-2">
          <Card title={t("doctor.alerts.waiting")} action={<Badge tone={recs?.length ? "amber" : "slate"}>{recs?.length || 0}</Badge>}>
            {!recs?.length ? (
              <EmptyState title={t("doctor.alerts.nothing")} />
            ) : (
              <ul className="space-y-3">
                {recs.map((r) => (
                  <li key={r.id} className="rounded-xl border border-ink-200 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="teal">{t(`common.category.${r.category}`)}</Badge>
                      <span className="text-xs text-ink-500">{f.dateTime(r.created_at)}</span>
                    </div>
                    <Auto as="p" className="mt-1.5 block text-sm text-ink-800">{r.message}</Auto>
                    <p className="mt-1 text-xs text-ink-500">
                      {t("doctor.alerts.about", { pharmacist: N[r.pharmacist_id] || "" })}{" "}
                      <Link href={`/doctor/patients/${r.patient_id}`} className="font-medium text-brand-600 hover:underline">
                        <Auto>{N[r.patient_id]}</Auto>
                      </Link>
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-ink-500">{t("doctor.alerts.openPatient")}</p>
          </Card>
        </div>
      </div>
    </>
  );
}

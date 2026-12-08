import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { Card, PageHeader, Badge, EmptyState } from "@/components/ui";
import { Auto } from "@/components/Bidi";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("pharmacist.recommendations.metaTitle") };
}

const TONE = { pending: "amber", accepted: "green", declined: "slate" };

export default async function RecommendationsPage() {
  const { supabase, profile } = await requireRole("pharmacist");
  const { t, f } = await getI18n();
  const { data: recs } = await supabase.from("recommendations")
    .select("id, patient_id, doctor_id, category, message, status, doctor_response, created_at, responded_at")
    .eq("pharmacist_id", profile.id).order("created_at", { ascending: false });
  const ids = [...new Set((recs || []).flatMap((r) => [r.patient_id, r.doctor_id]))];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const N = Object.fromEntries((people || []).map((p) => [p.id, p.full_name]));

  return (
    <>
      <PageHeader title={t("pharmacist.recommendations.title")} subtitle={t("pharmacist.recommendations.subtitle")} />
      <Card>
        {!recs?.length ? (
          <EmptyState
            title={t("pharmacist.recommendations.empty")}
            text={t("pharmacist.recommendations.emptyText")}
            href="/pharmacist/patients"
            linkText={t("pharmacist.recommendations.goToPatients")}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {recs.map((r) => (
              <li key={r.id} className="py-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={TONE[r.status]}>{t(`common.recStatus.${r.status}`)}</Badge>
                  <Badge tone="teal">{t(`common.category.${r.category}`)}</Badge>
                  <span className="text-xs text-ink-500">{f.dateTime(r.created_at)}</span>
                </div>
                <Auto as="p" className="mt-1 block text-sm text-ink-800">{r.message}</Auto>
                <p className="mt-1 text-xs text-ink-500">
                  {t("pharmacist.recommendations.toDoctor", { doctor: N[r.doctor_id] || "" })}{" "}
                  <Link href={`/pharmacist/patients/${r.patient_id}`} className="font-medium text-brand-600 hover:underline"><Auto>{N[r.patient_id]}</Auto></Link>
                </p>
                {r.doctor_response && <p className="mt-1 text-sm text-ink-700">{t("pharmacist.recommendations.doctorResponse", { response: r.doctor_response })}</p>}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}

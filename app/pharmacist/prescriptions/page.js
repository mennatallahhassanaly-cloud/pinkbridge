import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { Card, PageHeader, Badge, EmptyState } from "@/components/ui";
import { Ltr, Auto } from "@/components/Bidi";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("pharmacist.prescriptions.metaTitle") };
}

const TONE = { approved: "green", rejected: "red", pending_review: "amber" };

export default async function PrescriptionsPage() {
  const { supabase, profile } = await requireRole("pharmacist");
  const { t, f } = await getI18n();
  const { data: assigned } = await supabase.from("patient_assignments").select("patient_id").eq("pharmacist_id", profile.id).eq("active", true);
  const ids = [...new Set((assigned || []).map((a) => a.patient_id))];
  const [{ data: list }, { data: people }] = ids.length
    ? await Promise.all([
        supabase.from("prescriptions").select("id, patient_id, source, status, created_at, reviewed_at, prescription_items(drug_name, strength, dose)")
          .in("patient_id", ids).order("created_at", { ascending: false }).limit(100),
        supabase.from("profiles").select("id, full_name").in("id", ids),
      ])
    : [{ data: [] }, { data: [] }];
  const names = Object.fromEntries((people || []).map((p) => [p.id, p.full_name]));
  const pending = (list || []).filter((r) => r.status === "pending_review");
  const done = (list || []).filter((r) => r.status !== "pending_review");

  const Row = ({ rx }) => (
    <li>
      <Link href={`/pharmacist/prescriptions/${rx.id}`} className="flex items-center gap-3 py-3 hover:bg-ink-50">
        <div className="min-w-0 flex-1">
          <p className="font-medium text-ink-900"><Auto>{names[rx.patient_id]}</Auto></p>
          <p className="truncate text-sm text-ink-600"><Ltr>{rx.prescription_items.map((i) => `${i.drug_name || "?"} ${i.strength || ""}`).join("; ")}</Ltr></p>
          <p className="text-xs text-ink-500">
            {rx.source === "upload" ? t("pharmacist.prescriptions.patientUpload") : t("pharmacist.prescriptions.doctor")} · {f.dateTime(rx.created_at)}
          </p>
        </div>
        <Badge tone={TONE[rx.status]}>{t(`common.rxStatus.${rx.status}`)}</Badge>
        <ChevronRight size={16} className="text-ink-400 rtl:-scale-x-100" />
      </Link>
    </li>
  );

  return (
    <>
      <PageHeader title={t("pharmacist.prescriptions.title")} subtitle={t("pharmacist.prescriptions.subtitle")} />
      <div className="space-y-5">
        <Card title={t("pharmacist.prescriptions.pending", { count: pending.length })}>
          {!pending.length ? <EmptyState title={t("pharmacist.prescriptions.allCaughtUp")} /> : <ul className="divide-y divide-ink-100">{pending.map((rx) => <Row key={rx.id} rx={rx} />)}</ul>}
        </Card>
        <Card title={t("pharmacist.prescriptions.reviewed")}>
          {!done.length ? <EmptyState title={t("pharmacist.prescriptions.noReviewed")} /> : <ul className="divide-y divide-ink-100">{done.map((rx) => <Row key={rx.id} rx={rx} />)}</ul>}
        </Card>
      </div>
    </>
  );
}

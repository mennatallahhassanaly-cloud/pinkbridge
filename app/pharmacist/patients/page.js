import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { loadAssignedPatients } from "@/lib/careTeam";
import { Card, PageHeader, Badge, EmptyState } from "@/components/ui";
import { Auto } from "@/components/Bidi";
import { adherenceTone, ageFrom } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { isolate } from "@/lib/i18n/translate";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("pharmacist.patients.metaTitle") };
}

export default async function PharmacistPatients() {
  const { supabase, profile } = await requireRole("pharmacist");
  const { t } = await getI18n();
  const patients = await loadAssignedPatients(supabase, profile.id, "pharmacist");
  return (
    <>
      <PageHeader title={t("pharmacist.patients.title")} subtitle={t("pharmacist.patients.subtitle")} />
      <Card>
        {!patients.length ? (
          <EmptyState title={t("pharmacist.patients.empty")} text={t("pharmacist.patients.emptyText")} />
        ) : (
          <ul className="divide-y divide-ink-100">
            {patients.map((p) => {
              const age = ageFrom(p.date_of_birth);
              const details = [
                age !== null && t("common.ageShort", { count: age }),
                t("common.doctorName", { name: p.doctor_name || "" }),
                t("pharmacist.patients.activeMeds", { count: p.activeMeds }),
              ].filter(Boolean).map(isolate).join(" · ");
              return (
                <li key={p.id}>
                  <Link href={`/pharmacist/patients/${p.id}`} className="flex items-center gap-3 py-3 hover:bg-ink-50">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-ink-900"><Auto>{p.full_name}</Auto></p>
                      <p className="text-xs text-ink-500">{details}</p>
                    </div>
                    {p.missed48 > 0 && <Badge tone="red">{t("pharmacist.patients.missedBadge", { count: p.missed48 })}</Badge>}
                    <Badge tone={adherenceTone(p.rate)}>{p.rate === null ? t("common.noData") : t("common.percent", { value: p.rate })}</Badge>
                    <ChevronRight size={16} className="text-ink-400 rtl:-scale-x-100" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}

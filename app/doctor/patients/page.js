import Link from "next/link";
import { ChevronRight, UserPlus } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { loadAssignedPatients } from "@/lib/careTeam";
import { Card, PageHeader, Badge, EmptyState, Field, inputClass, btn } from "@/components/ui";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { Auto } from "@/components/Bidi";
import { addPatient } from "../actions";
import { adherenceTone, ageFrom } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { isolate } from "@/lib/i18n/translate";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("doctor.patients.metaTitle") };
}

function initials(name) {
  return name.split(" ").map((w) => w[0]).slice(0, 2).join("");
}

export default async function DoctorPatients() {
  const { supabase, profile } = await requireRole("doctor");
  const { t } = await getI18n();
  const [patients, { data: pharmacists }] = await Promise.all([
    loadAssignedPatients(supabase, profile.id, "doctor"),
    supabase.rpc("list_pharmacists"), // names only; doctors only (migration 005)
  ]);

  return (
    <>
      <PageHeader title={t("doctor.patients.title")} subtitle={t("doctor.patients.subtitle")} />
      <div className="grid gap-5 lg:grid-cols-5">
        <Card title={t("doctor.patients.count", { count: patients.length })} className="lg:col-span-3">
          {!patients.length ? (
            <EmptyState title={t("doctor.patients.empty")} text={t("doctor.patients.emptyText")} />
          ) : (
            <ul className="divide-y divide-ink-100">
              {patients.map((p) => {
                const age = ageFrom(p.date_of_birth);
                const details = [
                  age !== null && t("common.ageShort", { count: age }),
                  p.gender && t(`common.gender.${p.gender}`),
                  t("doctor.patients.activeMeds", { count: p.activeMeds }),
                  p.pharmacist_name ? t("doctor.patients.pharmacistLabel", { name: p.pharmacist_name }) : t("doctor.patients.noPharmacist"),
                ].filter(Boolean).map(isolate).join(" · ");
                return (
                  <li key={p.id}>
                    <Link href={`/doctor/patients/${p.id}`} className="flex items-center gap-3 py-3 hover:bg-ink-50">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand-700">
                        <Auto>{initials(p.full_name)}</Auto>
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-ink-900"><Auto>{p.full_name}</Auto></p>
                        <p className="truncate text-xs text-ink-500">{details}</p>
                      </div>
                      {p.missed48 > 0 && <Badge tone="red">{t("doctor.patients.missedBadge", { count: p.missed48 })}</Badge>}
                      <Badge tone={adherenceTone(p.rate)}>{p.rate === null ? t("common.noData") : t("common.percent", { value: p.rate })}</Badge>
                      <ChevronRight size={16} className="text-ink-400 rtl:-scale-x-100" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title={t("doctor.patients.addTitle")} className="lg:col-span-2" action={<UserPlus size={18} className="text-brand-600" />}>
          <p className="mb-3 text-sm text-ink-500">{t("doctor.patients.addText")}</p>
          <ActionForm action={addPatient} className="space-y-3" resetOnSuccess>
            <Field label={t("doctor.patients.patientEmail")}><input name="email" type="email" required className={inputClass} /></Field>
            <Field label={t("doctor.patients.careCode")} hint={t("doctor.patients.careCodeHint")}>
              <input name="care_code" autoComplete="off" dir="ltr" placeholder={t("doctor.patients.careCodePlaceholder")} maxLength={11} className={`${inputClass} font-mono uppercase tracking-wider`} />
            </Field>
            <Field label={t("auth.fullName")} hint={t("doctor.patients.requiredForNew")}><input name="full_name" className={inputClass} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label={t("auth.dateOfBirth")}><input name="date_of_birth" type="date" className={inputClass} /></Field>
              <Field label={t("auth.gender")}>
                <select name="gender" defaultValue="" className={inputClass}>
                  <option value="">{t("common.none")}</option>
                  <option value="female">{t("common.gender.female")}</option>
                  <option value="male">{t("common.gender.male")}</option>
                </select>
              </Field>
            </div>
            <Field label={t("doctor.patients.assignPharmacist")}>
              <select name="pharmacist_id" defaultValue={pharmacists?.[0]?.id || ""} className={inputClass}>
                <option value="">{t("doctor.patients.noPharmacist")}</option>
                {(pharmacists || []).map((ph) => (
                  <option key={ph.id} value={ph.id}>{ph.full_name}</option>
                ))}
              </select>
            </Field>
            <SubmitButton className={`${btn.primary} w-full`} pendingText={t("common.adding")}>{t("doctor.patients.addButton")}</SubmitButton>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}

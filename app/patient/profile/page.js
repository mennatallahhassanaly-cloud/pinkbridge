import { requireRole } from "@/lib/auth";
import { Card, PageHeader, Field, inputClass, btn } from "@/components/ui";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import LanguageSettings from "@/components/LanguageSettings";
import { Auto } from "@/components/Bidi";
import { updateMyProfile, renewCareCode } from "../actions";
import { getI18n } from "@/lib/i18n/server";
import { nowMs } from "@/lib/format";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("patient.profile.metaTitle") };
}

export default async function PatientProfile() {
  const { supabase, profile } = await requireRole("patient");
  const { t, f } = await getI18n();
  const [{ data: patient }, { data: team }] = await Promise.all([
    supabase.from("patients").select("date_of_birth, gender, allergies, conditions, care_code, care_code_expires_at").eq("id", profile.id).single(),
    supabase.from("patient_assignments").select("doctor_id, pharmacist_id").eq("patient_id", profile.id).eq("active", true),
  ]);
  const ids = [...new Set((team || []).flatMap((x) => [x.doctor_id, x.pharmacist_id]).filter(Boolean))];
  const { data: staff } = ids.length ? await supabase.from("profiles").select("id, full_name, role").in("id", ids) : { data: [] };

  return (
    <>
      <PageHeader title={t("patient.profile.title")} />
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="space-y-5">
          <LanguageSettings />
          <Card title={t("patient.profile.personal")}>
            <ActionForm action={updateMyProfile} className="space-y-3">
              <Field label={t("auth.fullName")}><input name="full_name" defaultValue={profile.full_name} required className={inputClass} /></Field>
              <Field label={t("auth.email")}><input type="email" value={profile.email} disabled className={`${inputClass} bg-ink-50`} /></Field>
              <Field label={t("patient.profile.phone")}><input name="phone" type="tel" defaultValue={profile.phone || ""} className={inputClass} /></Field>
              <Field label={t("patient.profile.allergies")} hint={t("patient.profile.allergiesHint")}>
                <input name="allergies" defaultValue={patient?.allergies || ""} className={inputClass} />
              </Field>
              <SubmitButton className={btn.primary}>{t("common.save")}</SubmitButton>
            </ActionForm>
          </Card>
        </div>
        <div className="space-y-5">
          <Card title={t("patient.profile.careCodeTitle")}>
            <p className="text-sm text-ink-600">{t("patient.profile.careCodeText")}</p>
            {patient?.care_code && (
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span dir="ltr" className="rounded-xl bg-ink-100 px-4 py-2 font-mono text-xl font-semibold tracking-widest text-ink-900">
                  {`${patient.care_code.slice(0, 5)}-${patient.care_code.slice(5)}`}
                </span>
                {new Date(patient.care_code_expires_at).getTime() > nowMs() ? (
                  <span className="text-xs text-ink-500">{t("patient.profile.careCodeValidUntil", { date: f.dateTime(patient.care_code_expires_at) })}</span>
                ) : (
                  <span className="text-xs font-medium text-red-600">{t("patient.profile.careCodeExpired")}</span>
                )}
              </div>
            )}
            <ActionForm action={renewCareCode} className="mt-3">
              <SubmitButton className={btn.secondary}>{t("patient.profile.careCodeRenew")}</SubmitButton>
            </ActionForm>
            <p className="mt-2 text-xs text-ink-500">{t("patient.profile.careCodeSafety")}</p>
          </Card>
          <Card title={t("patient.profile.medicalRecord")}>
            <dl className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-ink-500">{t("auth.dateOfBirth")}</dt>
                <dd className="font-medium">{patient?.date_of_birth ? f.plainDate(patient.date_of_birth) : t("common.none")}</dd>
              </div>
              <div>
                <dt className="text-ink-500">{t("auth.gender")}</dt>
                <dd className="font-medium">{patient?.gender ? t(`common.gender.${patient.gender}`) : t("common.none")}</dd>
              </div>
              <div className="col-span-2">
                <dt className="text-ink-500">{t("patient.profile.conditions")}</dt>
                <dd className="font-medium">{patient?.conditions ? <Auto>{patient.conditions}</Auto> : t("common.none")}</dd>
              </div>
            </dl>
          </Card>
          <Card title={t("patient.profile.careTeam")}>
            {!staff?.length ? <p className="text-sm text-ink-500">{t("patient.profile.notAssigned")}</p> : (
              <ul className="space-y-2 text-sm">
                {staff.map((s) => (
                  <li key={s.id} className="flex justify-between gap-3">
                    <span className="font-medium">{s.role === "doctor" ? t("common.doctorName", { name: s.full_name }) : <Auto>{s.full_name}</Auto>}</span>
                    <span className="text-ink-500">{t(`common.roles.${s.role}`)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

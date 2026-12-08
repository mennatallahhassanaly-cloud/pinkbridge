import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { Card, Badge, Field, SafetyNote, inputClass, btn } from "@/components/ui";
import ActionForm from "@/components/ActionForm";
import RecommendForm from "@/components/RecommendForm";
import { Ltr, Auto } from "@/components/Bidi";
import { reviewPrescription } from "@/app/actions/shared";
import { shortTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("pharmacist.review.metaTitle") };
}

const TONE = { approved: "green", rejected: "red", pending_review: "amber" };

export default async function ReviewPrescriptionPage({ params }) {
  const { id } = await params;
  const { supabase } = await requireRole("pharmacist");
  const { t, f } = await getI18n();

  const { data: rx } = await supabase
    .from("prescriptions")
    .select("id, patient_id, created_by, source, status, review_note, reviewed_at, created_at, prescription_items(id, schedule_id, drug_name, strength, dose, frequency, duration, unclear_fields, medications(generic_name, form))")
    .eq("id", id)
    .maybeSingle();
  if (!rx) notFound();

  const [{ data: people }, { data: patient }, { data: activeMeds }] = await Promise.all([
    supabase.from("profiles").select("id, full_name").in("id", [rx.patient_id, rx.created_by]),
    supabase.from("patients").select("allergies, conditions, date_of_birth").eq("id", rx.patient_id).single(),
    supabase.from("medication_schedules").select("id, dose, times, medications(name, generic_name, strength)")
      .eq("patient_id", rx.patient_id).eq("status", "active"),
  ]);
  const names = Object.fromEntries((people || []).map((p) => [p.id, p.full_name]));
  const thisSchedules = new Set(rx.prescription_items.map((i) => i.schedule_id));
  const others = (activeMeds || []).filter((m) => !thisSchedules.has(m.id));
  const newGenerics = rx.prescription_items.map((i) => i.medications?.generic_name?.toLowerCase()).filter(Boolean);
  const sameIngredient = others.filter((m) => newGenerics.includes(m.medications.generic_name.toLowerCase()));

  return (
    <>
      <Link href="/pharmacist/prescriptions" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800">
        <ArrowLeft size={16} className="rtl:-scale-x-100" /> {t("pharmacist.review.back")}
      </Link>
      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title={t("pharmacist.review.prescription")} action={<Badge tone={TONE[rx.status]}>{t(`common.rxStatus.${rx.status}`)}</Badge>}>
            <p className="text-sm text-ink-600">
              {t("pharmacist.review.patientLabel")}{" "}
              <Link href={`/pharmacist/patients/${rx.patient_id}`} className="font-medium text-brand-600 hover:underline"><Auto>{names[rx.patient_id]}</Auto></Link>
              {" · "}{rx.source === "upload" ? t("pharmacist.review.uploadedByPatient") : t("pharmacist.review.prescribedBy", { name: names[rx.created_by] || "" })} · {f.dateTime(rx.created_at)}
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-start text-sm">
                <thead className="text-xs uppercase text-ink-500">
                  <tr>
                    <th className="py-2 pe-3 text-start">{t("pharmacist.review.colMedication")}</th>
                    <th className="py-2 pe-3 text-start">{t("pharmacist.review.colDose")}</th>
                    <th className="py-2 pe-3 text-start">{t("pharmacist.review.colFrequency")}</th>
                    <th className="py-2 text-start">{t("pharmacist.review.colDuration")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {rx.prescription_items.map((i) => (
                    <tr key={i.id}>
                      <td className="py-2 pe-3 font-medium text-ink-900">
                        <Ltr>{i.drug_name} {i.strength}</Ltr>
                        <div className="text-xs font-normal text-ink-500"><Ltr>{i.medications?.generic_name}</Ltr></div>
                      </td>
                      <td className="py-2 pe-3"><Auto>{i.dose}</Auto></td>
                      <td className="py-2 pe-3"><Auto>{i.frequency}</Auto></td>
                      <td className="py-2"><Auto>{i.duration}</Auto></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {rx.status !== "pending_review" && (
              <p className="mt-3 text-sm text-ink-600">
                {rx.reviewed_at && t("pharmacist.review.reviewedAt", { date: f.dateTime(rx.reviewed_at) })}
                {rx.review_note ? ` · ${t("pharmacist.review.noteLine", { note: rx.review_note })}` : ""}
              </p>
            )}
          </Card>

          {rx.status === "pending_review" && (
            <Card title={t("pharmacist.review.decision")}>
              <ActionForm action={reviewPrescription.bind(null, rx.id)} className="space-y-3">
                <Field label={t("pharmacist.review.reviewNote")} hint={t("pharmacist.review.reviewNoteHint")}>
                  <textarea name="note" rows={2} className={inputClass} />
                </Field>
                <div className="flex flex-wrap gap-2">
                  <button name="decision" value="approved" className={btn.success}>{t("pharmacist.review.approve")}</button>
                  <button name="decision" value="rejected" className={btn.danger}>{t("pharmacist.review.reject")}</button>
                </div>
              </ActionForm>
            </Card>
          )}
          <Card title={t("pharmacist.review.recommendChange")}>
            <RecommendForm patientId={rx.patient_id} schedules={activeMeds || []} prescriptionId={rx.id} />
          </Card>
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Card title={t("pharmacist.review.checkRecord")}>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-ink-500">{t("pharmacist.review.allergies")}</dt>
                <dd className="font-medium text-ink-900">{patient?.allergies ? <Auto>{patient.allergies}</Auto> : t("common.noneRecordedCap")}</dd>
              </div>
              <div>
                <dt className="text-ink-500">{t("pharmacist.review.conditions")}</dt>
                <dd className="font-medium text-ink-900">{patient?.conditions ? <Auto>{patient.conditions}</Auto> : t("common.noneRecordedCap")}</dd>
              </div>
            </dl>
            {sameIngredient.length > 0 && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">
                {t("pharmacist.review.sameIngredient", { list: sameIngredient.map((m) => `${m.medications.name} ${m.medications.strength}`).join(", ") })}
              </p>
            )}
            <p className="mb-1 mt-4 text-sm font-medium text-ink-700">{t("pharmacist.review.otherActive")}</p>
            {!others.length ? <p className="text-sm text-ink-500">{t("pharmacist.review.noneOther")}</p> : (
              <ul className="space-y-1 text-sm text-ink-700">
                {others.map((m) => (
                  <li key={m.id}>
                    <Ltr>{m.medications.name} {m.medications.strength}</Ltr> · <Auto>{m.dose}</Auto> {t("history.atLabel")} <Ltr>{m.times.map(shortTime).join(", ")}</Ltr>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4">
              <SafetyNote>{t("pharmacist.review.interactionsUnavailable")}</SafetyNote>
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

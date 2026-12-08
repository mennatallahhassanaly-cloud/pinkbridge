import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { Field, inputClass, btn } from "@/components/ui";
import { sendRecommendation } from "@/app/pharmacist/actions";
import { getI18n } from "@/lib/i18n/server";

const CATEGORIES = ["dose", "interaction", "duplication", "adherence", "other"];

// Pharmacist -> doctor recommendation. The pharmacist cannot change the plan.
// The message is sent exactly as typed, in any language.
export default async function RecommendForm({ patientId, schedules = [], prescriptionId }) {
  const { t } = await getI18n();
  return (
    <ActionForm action={sendRecommendation.bind(null, patientId)} className="space-y-3" resetOnSuccess>
      {prescriptionId && <input type="hidden" name="prescription_id" value={prescriptionId} />}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("pharmacist.recommendForm.category")}>
          <select name="category" className={inputClass} defaultValue="dose">
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{t(`common.category.${c}`)}</option>
            ))}
          </select>
        </Field>
        <Field label={t("pharmacist.recommendForm.aboutMed")}>
          <select name="schedule_id" className={inputClass} defaultValue="">
            <option value="">{t("common.general")}</option>
            {schedules.map((s) => (
              <option key={s.id} value={s.id} dir="ltr">{s.medications.name} {s.medications.strength}</option>
            ))}
          </select>
        </Field>
      </div>
      <Field label={t("pharmacist.recommendForm.message")}>
        <textarea name="message" rows={3} required dir="auto" className={inputClass} />
      </Field>
      <SubmitButton className={btn.primary} pendingText={t("common.sending")}>{t("pharmacist.recommendForm.send")}</SubmitButton>
    </ActionForm>
  );
}

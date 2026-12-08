"use client";
// Choose a medication from the catalog, or add a new one.
// Medication names, ingredients and strengths are shown exactly as in the catalog.
import { useState } from "react";
import { Field, inputClass } from "@/components/ui";
import { useI18n } from "@/components/I18nProvider";

export default function MedicationPicker({ medications }) {
  const [value, setValue] = useState("");
  const { t } = useI18n();
  const formLabel = (form) => {
    const key = `common.medForm.${form}`;
    const label = t(key);
    return label === key ? form : label;
  };
  return (
    <div className="space-y-3">
      <Field label={t("doctor.medPicker.medication")}>
        <select name="medication_id" required value={value} onChange={(e) => setValue(e.target.value)} className={inputClass}>
          <option value="" disabled>{t("doctor.medPicker.choose")}</option>
          {medications.map((m) => (
            <option key={m.id} value={m.id} dir="ltr">
              {m.name} {m.strength ? `· ${m.strength}` : ""} ({m.generic_name}){m.form ? ` · ${formLabel(m.form)}` : ""}
            </option>
          ))}
          <option value="new">{t("doctor.medPicker.addNew")}</option>
        </select>
      </Field>
      {value === "new" && (
        <div className="grid gap-3 rounded-xl bg-ink-50 p-3 sm:grid-cols-2">
          <Field label={t("doctor.medPicker.brandName")}><input name="new_name" dir="auto" className={inputClass} /></Field>
          <Field label={t("doctor.medPicker.generic")}><input name="new_generic" dir="auto" className={inputClass} /></Field>
          <Field label={t("doctor.medPicker.strength")}><input name="new_strength" dir="ltr" placeholder={t("doctor.medPicker.strengthPlaceholder")} className={inputClass} /></Field>
          <Field label={t("doctor.medPicker.form")}><input name="new_form" dir="auto" placeholder={t("doctor.medPicker.formPlaceholder")} className={inputClass} /></Field>
        </div>
      )}
    </div>
  );
}

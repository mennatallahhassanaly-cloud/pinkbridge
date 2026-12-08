"use client";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { Field, inputClass, btn } from "@/components/ui";
import { register } from "../actions";
import { useI18n } from "@/components/I18nProvider";

// Patient self-registration. Doctor and pharmacist accounts are created by
// PinkBridge administrators only (see scripts/create-staff.mjs).
export default function RegisterForm() {
  const { t } = useI18n();
  return (
    <ActionForm action={register} className="mt-6 space-y-4">
      <Field label={t("auth.fullName")}>
        <input name="full_name" required className={inputClass} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label={t("auth.dateOfBirth")}>
          <input name="date_of_birth" type="date" className={inputClass} />
        </Field>
        <Field label={t("auth.gender")}>
          <select name="gender" className={inputClass} defaultValue="">
            <option value="">{t("common.gender.unspecified")}</option>
            <option value="female">{t("common.gender.female")}</option>
            <option value="male">{t("common.gender.male")}</option>
          </select>
        </Field>
      </div>
      <Field label={t("auth.email")}>
        <input name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label={t("auth.password")} hint={t("auth.passwordHint")}>
        <input name="password" type="password" minLength={8} autoComplete="new-password" required className={inputClass} />
      </Field>
      <SubmitButton className={`${btn.primary} w-full`} pendingText={t("auth.creatingAccount")}>
        {t("auth.createAccount")}
      </SubmitButton>
      <p className="text-xs text-ink-500">{t("auth.staffAccountsNote")}</p>
    </ActionForm>
  );
}

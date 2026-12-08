import Link from "next/link";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import { Field, inputClass, btn } from "@/components/ui";
import { login } from "../actions";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("auth.metaSignIn") };
}

export default async function LoginPage() {
  const { t } = await getI18n();
  return (
    <>
      <h1 className="text-2xl font-semibold text-ink-900">{t("auth.signInTitle")}</h1>
      <p className="mt-1 text-sm text-ink-500">{t("auth.signInSubtitle")}</p>
      <ActionForm action={login} className="mt-6 space-y-4">
        <Field label={t("auth.email")}>
          <input name="email" type="email" autoComplete="email" required className={inputClass} />
        </Field>
        <Field label={t("auth.password")}>
          <input name="password" type="password" autoComplete="current-password" required className={inputClass} />
        </Field>
        <SubmitButton className={`${btn.primary} w-full`} pendingText={t("auth.signingIn")}>
          {t("auth.signIn")}
        </SubmitButton>
      </ActionForm>
      <p className="mt-6 text-sm text-ink-600">
        {t("auth.newHere")}{" "}
        <Link href="/register" className="font-medium text-brand-600 hover:underline">
          {t("auth.createAccountLink")}
        </Link>
      </p>
    </>
  );
}

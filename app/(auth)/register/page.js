import Link from "next/link";
import RegisterForm from "./RegisterForm";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("auth.metaRegister") };
}

export default async function RegisterPage() {
  const { t } = await getI18n();
  return (
    <>
      <h1 className="text-2xl font-semibold text-ink-900">{t("auth.registerTitle")}</h1>
      <p className="mt-1 text-sm text-ink-500">{t("auth.registerSubtitle")}</p>
      <RegisterForm />
      <p className="mt-6 text-sm text-ink-600">
        {t("auth.haveAccount")}{" "}
        <Link href="/login" className="font-medium text-brand-600 hover:underline">
          {t("auth.signInLink")}
        </Link>
      </p>
    </>
  );
}

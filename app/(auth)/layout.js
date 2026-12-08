import Logo from "@/components/Logo";
import Link from "next/link";
import FirstUseLanguage from "@/components/FirstUseLanguage";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getI18n, hasChosenLocale } from "@/lib/i18n/server";

export default async function AuthLayout({ children }) {
  const { t } = await getI18n();
  const chosen = await hasChosenLocale();
  return (
    <div className="grid min-h-dvh lg:grid-cols-2">
      <div className="hidden flex-col justify-between border-e border-gold-100 bg-gradient-to-br from-brand-50 via-ivory to-accent-50 p-10 text-ink-900 lg:flex">
        <Link href="/" className="self-start">
          <Logo size={88} />
        </Link>
        <div>
          <h2 className="text-3xl font-semibold leading-tight text-brand-800">{t("auth.heroTitle")}</h2>
          <p className="mt-3 max-w-md text-ink-600">{t("auth.heroText")}</p>
        </div>
        <p className="text-xs text-ink-500">{t("common.disclaimer")}</p>
      </div>
      <div className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center justify-between gap-3">
            <Link href="/" className="lg:invisible">
              <Logo />
            </Link>
            {chosen && <LanguageSwitcher />}
          </div>
          {!chosen && <FirstUseLanguage />}
          {children}
        </div>
      </div>
    </div>
  );
}

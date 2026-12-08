import Link from "next/link";
import Logo from "@/components/Logo";
import { btn } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getI18n } from "@/lib/i18n/server";
import { Stethoscope, Pill, UserRound, BellRing, ShieldCheck, History, ScanText, Activity } from "lucide-react";

const ROLES = [
  { icon: Stethoscope, role: "doctor" },
  { icon: Pill, role: "pharmacist" },
  { icon: UserRound, role: "patient" },
];

const FEATURES = [
  { icon: BellRing, key: "alerts" },
  { icon: History, key: "history" },
  { icon: ShieldCheck, key: "privacy" },
  { icon: ScanText, key: "ocr" },
  { icon: Activity, key: "insights" },
];

export default async function Home() {
  const { t } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  let home = null;
  if (data?.claims) {
    const { data: p } = await supabase.from("profiles").select("role").eq("id", data.claims.sub).single();
    home = p ? "/" + p.role : null;
  }

  return (
    <div className="min-h-dvh bg-white">
      <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
        <Logo />
        <div className="flex flex-wrap items-center justify-end gap-2 whitespace-nowrap">
          <LanguageSwitcher />
          {home ? (
            <Link href={home} className={btn.primary}>{t("landing.openDashboard")}</Link>
          ) : (
            <>
              <Link href="/login" className={btn.secondary}>{t("landing.signIn")}</Link>
              <Link href="/register" className={`${btn.primary} hidden sm:inline-flex`}>{t("landing.createAccount")}</Link>
            </>
          )}
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-12 pt-8 sm:pt-16">
        <p className="inline-block rounded-full bg-accent-50 px-3 py-1 text-xs font-medium text-accent-600">
          {t("landing.eyebrow")}
        </p>
        <h1 className="mt-4 max-w-3xl text-3xl font-semibold leading-tight text-ink-900 sm:text-5xl">
          {t("landing.headline")}
        </h1>
        <p className="mt-4 max-w-2xl text-base text-ink-600 sm:text-lg">
          {t("landing.intro")}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href={home || "/login"} className={btn.primary}>{home ? t("landing.openDashboard") : t("landing.tryDemo")}</Link>
          {!home && <Link href="/register" className={btn.secondary}>{t("landing.createAccount")}</Link>}
        </div>
      </section>

      <section className="bg-ink-50 py-12">
        <div className="mx-auto grid max-w-6xl gap-4 px-5 sm:grid-cols-3">
          {ROLES.map(({ icon: Icon, role }) => (
            <div key={role} className="rounded-2xl border border-ink-200 bg-white p-5">
              <span className="inline-flex rounded-xl bg-brand-50 p-2 text-brand-600"><Icon size={22} /></span>
              <h3 className="mt-3 font-semibold text-ink-900">{t(`common.roles.${role}`)}</h3>
              <p className="mt-1 text-sm text-ink-600">{t(`landing.roles.${role}`)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <h2 className="text-xl font-semibold text-ink-900">{t("landing.whatItDoes")}</h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, key }) => (
            <div key={key} className="flex gap-3">
              <span className="h-fit rounded-xl bg-accent-50 p-2 text-accent-600"><Icon size={20} /></span>
              <div>
                <h3 className="font-medium text-ink-900">{t(`landing.features.${key}Title`)}</h3>
                <p className="mt-0.5 text-sm text-ink-600">{t(`landing.features.${key}Text`)}</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-10 text-xs text-ink-500">
          {t("landing.footer")}
        </p>
      </section>
    </div>
  );
}

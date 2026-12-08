// Settings page shared by doctor and pharmacist: language + account summary.
// (The patient's settings live on the Profile page.)
import { Card, PageHeader } from "@/components/ui";
import LanguageSettings from "@/components/LanguageSettings";
import { Auto, Ltr } from "@/components/Bidi";
import { LogOut } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";

export default async function SettingsPage({ profile }) {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("settings.title")} subtitle={t("settings.subtitle")} />
      <div className="grid gap-5 lg:grid-cols-2">
        <LanguageSettings />
        <Card title={t("settings.account")}>
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-ink-500">{t("auth.fullName")}</dt>
              <dd className="font-medium text-ink-900"><Auto>{profile.full_name}</Auto></dd>
            </div>
            <div>
              <dt className="text-ink-500">{t("auth.email")}</dt>
              <dd className="font-medium text-ink-900"><Ltr>{profile.email}</Ltr></dd>
            </div>
            <div>
              <dt className="text-ink-500">{t("settings.role")}</dt>
              <dd className="font-medium text-ink-900">{t(`common.roles.${profile.role}`)}</dd>
            </div>
          </dl>
          <form action="/auth/signout" method="post" className="mt-4">
            <button className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-600 hover:text-red-600">
              <LogOut size={16} className="rtl:-scale-x-100" /> {t("common.signOut")}
            </button>
          </form>
        </Card>
      </div>
    </>
  );
}

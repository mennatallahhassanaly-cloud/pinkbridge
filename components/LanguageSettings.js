// Language card used on every role's Settings page.
import { Card } from "@/components/ui";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { getI18n } from "@/lib/i18n/server";

export default async function LanguageSettings() {
  const { t } = await getI18n();
  return (
    <Card title={t("language.title")}>
      <div id="language" className="scroll-mt-20">
        <LanguageSwitcher variant="cards" />
        <p className="mt-2 text-xs text-ink-500">{t("language.settingsHint")}</p>
        <p className="mt-1 text-xs text-ink-400">{t("language.savedLaterNote")}</p>
      </div>
    </Card>
  );
}

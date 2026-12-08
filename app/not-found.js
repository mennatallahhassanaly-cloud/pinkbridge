import Link from "next/link";
import { btn } from "@/components/ui";
import { getI18n } from "@/lib/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="grid min-h-[60vh] place-items-center p-6 text-center">
      <div>
        <h1 className="text-2xl font-semibold text-ink-900">{t("notFound.title")}</h1>
        <p className="mt-2 text-sm text-ink-500">{t("notFound.text")}</p>
        <Link href="/" className={`${btn.primary} mt-4`}>{t("common.goHome")}</Link>
      </div>
    </div>
  );
}

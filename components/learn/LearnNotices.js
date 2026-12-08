// Notices shown on every page of the breast cancer awareness section:
//   * SeekCareNotice: any new change should be checked by a doctor (never self-diagnose, never wait)
//   * DisclaimerNotice: general education, not individual medical advice
//   * ReviewNote: where the content comes from, and that clinical review is still pending
import { Info, Stethoscope } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";

export async function SeekCareNotice() {
  const { t } = await getI18n();
  return (
    <section className="flex gap-3 rounded-2xl bg-accent-50 p-4 ring-1 ring-inset ring-accent-200">
      <Stethoscope size={20} className="mt-0.5 shrink-0 text-accent-600" aria-hidden="true" />
      <div>
        <h2 className="text-sm font-semibold text-accent-700">{t("learn.ui.seekCareTitle")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-700">{t("learn.ui.seekCareText")}</p>
      </div>
    </section>
  );
}

export async function DisclaimerNotice() {
  const { t } = await getI18n();
  return (
    <section className="flex gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-200">
      <Info size={20} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
      <div>
        <h2 className="text-sm font-semibold text-amber-900">{t("learn.ui.disclaimerTitle")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-amber-900">{t("learn.ui.disclaimerText")}</p>
      </div>
    </section>
  );
}

export async function ReviewNote() {
  const { t } = await getI18n();
  return <p className="text-xs leading-relaxed text-ink-500">{t("learn.ui.reviewNote")}</p>;
}

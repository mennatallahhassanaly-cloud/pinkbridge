"use client";
// Shown if the symptom monitoring page fails to load (the rest of the app keeps working).
import { useI18n } from "@/components/I18nProvider";

export default function SideEffectsError({ reset }) {
  const { t } = useI18n();
  return (
    <div role="alert" className="rounded-2xl bg-red-50 p-5 text-sm text-red-800 ring-1 ring-inset ring-red-200">
      <p className="font-semibold">{t("sideEffects.loadError")}</p>
      <button type="button" onClick={() => reset()} className="mt-3 rounded-xl bg-white px-3 py-1.5 text-sm font-medium text-red-800 ring-1 ring-red-200 hover:bg-red-100">
        {t("sideEffects.retry")}
      </button>
    </div>
  );
}

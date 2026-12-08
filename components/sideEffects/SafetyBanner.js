// Persistent safety reminder for patients. Shown on every patient page (in
// app/patient/layout.js), cannot be dismissed, and does not depend on any
// answer, keyword, score, protocol or AI result.
import { PhoneCall } from "lucide-react";

export default function SafetyBanner({ t }) {
  return (
    <aside aria-label={t("sideEffects.banner.title")} className="mb-4 flex gap-3 rounded-2xl bg-red-50 p-3 text-sm text-red-950 ring-1 ring-inset ring-red-200">
      <PhoneCall size={18} className="mt-0.5 shrink-0 text-red-700" aria-hidden="true" />
      <div className="space-y-0.5">
        <p className="font-semibold">{t("sideEffects.banner.title")}</p>
        <p>{t("sideEffects.banner.team")}</p>
        <p className="font-medium">{t("sideEffects.banner.emergency")}</p>
        <p className="text-xs text-red-900">{t("sideEffects.banner.limit")}</p>
      </div>
    </aside>
  );
}

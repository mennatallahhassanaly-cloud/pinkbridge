"use client";
// "Taken" / "Not taken" buttons for one dose. Calls the server action
// and shows the result (errors come from the database safety rules,
// translated on the server).
import { useState, useTransition } from "react";
import { Check, X } from "lucide-react";
import { logDose } from "@/app/patient/actions";
import { useI18n } from "@/components/I18nProvider";

export default function DoseButtons({ doseId }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(null);
  const { t } = useI18n();

  function record(status) {
    if (status === "missed" && !confirm(t("dose.confirmMissed"))) return;
    start(async () => {
      const res = await logDose(doseId, status);
      setMsg(res?.error ? { error: res.error } : null);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          onClick={() => record("missed")}
          disabled={pending}
          className="inline-flex items-center gap-1 rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm font-medium text-ink-700 hover:bg-ink-50 disabled:opacity-50"
        >
          <X size={16} /> {t("dose.notTaken")}
        </button>
        <button
          onClick={() => record("taken")}
          disabled={pending}
          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Check size={16} /> {t("dose.taken")}
        </button>
      </div>
      {msg?.error && <p className="text-xs text-red-600">{msg.error}</p>}
    </div>
  );
}

"use client";
// Removes a chemotherapy session recorded by mistake (only allowed by the
// database when no check-in uses it).
import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { deleteChemoSession } from "@/app/patient/side-effects/actions";

export default function DeleteSessionButton({ id }) {
  const { t } = useI18n();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(null);
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!confirm(t("sideEffects.sessions.confirmRemove"))) return;
          start(async () => {
            const res = await deleteChemoSession(id);
            setMsg(res?.error || null);
          });
        }}
        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-ink-500 hover:bg-ink-100 hover:text-ink-800 disabled:opacity-50"
      >
        <Trash2 size={14} aria-hidden="true" />
        {pending ? t("common.saving") : t("sideEffects.sessions.remove")}
      </button>
      {msg && <span role="alert" className="mt-1 max-w-[14rem] text-end text-xs text-red-700">{msg}</span>}
    </span>
  );
}

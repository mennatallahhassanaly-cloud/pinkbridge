"use client";
// A form that runs a Server Action and shows its success / error message.
// Server actions return { ok: "message" } or { error: "message" },
// already translated into the user's language on the server.
import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";
import { useI18n } from "@/components/I18nProvider";

export function SubmitButton({ children, className, pendingText }) {
  const { pending } = useFormStatus();
  const { t } = useI18n();
  return (
    <button type="submit" disabled={pending} className={className}>
      {pending ? pendingText || t("common.saving") : children}
    </button>
  );
}

export default function ActionForm({ action, children, className = "", resetOnSuccess = false }) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef(null);

  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      {state?.error && (
        <p role="alert" className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="mt-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
          {state.ok}
        </p>
      )}
    </form>
  );
}

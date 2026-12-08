// Safety and status notices for side-effect monitoring (server components).
import { Info, ShieldAlert, Settings2 } from "lucide-react";

// Patient: what this is for, and when to contact the team or get urgent care.
export function PatientSafetyNotice({ t }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-200">
      <ShieldAlert size={20} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
      <div className="space-y-1.5 text-sm text-amber-900">
        <p className="font-semibold">{t("sideEffects.safety.title")}</p>
        <p>{t("sideEffects.safety.purpose")}</p>
        <p>{t("sideEffects.safety.contactTeam")}</p>
        <p className="font-medium">{t("sideEffects.safety.emergency")}</p>
      </div>
    </div>
  );
}

// Both views: alerts are NOT configured (no clinician-approved rules).
export function AlertsNotConfigured({ t, audience }) {
  return (
    <div className="flex gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-inset ring-slate-200">
      <Settings2 size={18} className="mt-0.5 shrink-0 text-slate-500" aria-hidden="true" />
      <div className="text-xs text-slate-700">
        <p className="font-semibold text-slate-800">{t("sideEffects.alerts.title")}</p>
        <p className="mt-0.5">{t(audience === "doctor" ? "sideEffects.alerts.doctorText" : "sideEffects.alerts.patientText")}</p>
      </div>
    </div>
  );
}

// Migration 006 not applied yet.
export function NotSetUp({ t }) {
  return (
    <div role="status" className="flex gap-3 rounded-2xl bg-slate-100 p-4 text-sm text-slate-700">
      <Info size={20} className="mt-0.5 shrink-0 text-slate-500" aria-hidden="true" />
      <p>{t("sideEffects.notSetUp")}</p>
    </div>
  );
}

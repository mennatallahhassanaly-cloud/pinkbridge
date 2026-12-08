// Guidance shown to the patient immediately after saving a check-in.
// Deterministic only, never produced by AI:
//   1. ALWAYS: the standing reminder (call 997 in an emergency; contact the
//      oncology team about any concerning symptom)
//   2. if her own text contains warning words: the fixed, sourced urgent card
//   3. if an APPROVED protocol's urgent rule matched: its clinician-written message
//   4. if she answered Yes to a DOCUMENTED warning sign: the fixed, sourced
//      warning-sign card (a reported sign, not a risk classification)
//   5. if she answered "not sure" / skipped a warning-sign question: ask her
//      to contact her team
// When nothing is shown it says so plainly, and that this does NOT mean the
// symptoms are safe or normal.
import { Siren, ExternalLink } from "lucide-react";
import WarningSignCard, { UnsureNotice } from "@/components/sideEffects/WarningSignCard";

// Shown after EVERY save, whatever was typed or scored: it does not depend on
// keywords, scores or any protocol.
function StandingReminder({ t }) {
  return (
    <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200" role="status">
      <p className="font-semibold">{t("sideEffects.guidance.alwaysTitle")}</p>
      <p className="mt-1">{t("sideEffects.safety.emergency")}</p>
      <p className="mt-1">{t("sideEffects.safety.contactTeam")}</p>
    </div>
  );
}

export default function ImmediateGuidance({ guidance, t }) {
  const signs = guidance?.signs || [];
  const unsure = !!guidance?.incomplete?.length;
  const k = guidance?.keyword;
  const ruleBox = !!(k || guidance?.protocol?.length);
  if (!ruleBox && !signs.length) {
    return (
      <div className="space-y-3">
        <StandingReminder t={t} />
        {unsure && <UnsureNotice t={t} />}
        <p className="text-xs text-slate-600">{t("sideEffects.guidance.savedNoWarning")}</p>
      </div>
    );
  }
  return (
    <div className="space-y-3">
    <StandingReminder t={t} />
    <WarningSignCard signs={signs} t={t} />
    {unsure && <UnsureNotice t={t} />}
    {ruleBox && (
    <div className="space-y-3 rounded-2xl border border-red-200 bg-white p-4" role="alert">
      <p className="text-[11px] font-medium text-slate-600">{t("sideEffects.guidance.label")}</p>
      {guidance.protocol?.map((m) => (
        <p key={m.rule_id} className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-900 ring-1 ring-inset ring-red-200">{m.text}</p>
      ))}
      {k && (
        <>
          <div className="flex items-start gap-2">
            <Siren size={20} className="mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
            <div>
              <p className="font-semibold text-red-800">{k.title}</p>
              <p className="text-sm text-red-900">{k.intro}</p>
            </div>
          </div>
          {k.crisis && <p className="rounded-xl bg-red-100 p-3 text-sm font-medium text-red-900">{k.crisis}</p>}
          <div className="rounded-xl bg-red-50 p-3 ring-1 ring-inset ring-red-200">
            <p className="text-sm font-semibold text-red-900">{k.emergencyHeading}</p>
            <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm text-red-900">{k.emergency.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
          <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-inset ring-amber-200">
            <p className="text-sm font-semibold text-amber-900">{k.careTeamHeading}</p>
            <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm text-amber-900">{k.careTeam.map((l) => <li key={l}>{l}</li>)}</ul>
          </div>
          <ul className="list-disc space-y-0.5 ps-5 text-sm text-slate-700">{k.notes.map((l) => <li key={l}>{l}</li>)}</ul>
          <p className="text-xs text-slate-500">{k.footer}</p>
          <div>
            <p className="text-xs font-semibold text-slate-500">{k.sourcesTitle}</p>
            <ul className="mt-1 space-y-0.5 text-xs">
              {k.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                    <ExternalLink size={12} aria-hidden="true" /><span dir="ltr">{s.org}: {s.title}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}
    </div>
    )}
    </div>
  );
}

// Decision-support assessment for one check-in (staff only, server component).
// Always labelled as decision support; never says "normal" or "safe".
import { Bot, ShieldAlert, ListChecks } from "lucide-react";

const TONE = {
  urgent_assessment: "bg-red-50 text-red-900 ring-red-200",
  prompt_clinical_review: "bg-amber-50 text-amber-900 ring-amber-200",
  insufficient_protocol: "bg-slate-50 text-slate-800 ring-slate-200",
  routine_follow_up: "bg-slate-50 text-slate-800 ring-slate-200",
};

export default function TriageCard({ a, t, f }) {
  if (!a) return null;
  const findings = Array.isArray(a.ai_findings) ? a.ai_findings : [];
  return (
    <div className={`mt-3 rounded-xl p-3 text-sm ring-1 ring-inset ${TONE[a.level] || TONE.insufficient_protocol}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="inline-flex items-center gap-1.5 font-semibold">
          <ShieldAlert size={16} aria-hidden="true" />{t(`sideEffects.triage.level.${a.level}`)}
        </p>
        <span className="text-[11px] opacity-80">{t(`sideEffects.triage.status.${a.status}`)}</span>
      </div>
      <p className="mt-1 text-xs opacity-90">{t("sideEffects.triage.decisionSupport")}</p>
      <p className="mt-1 text-xs">
        {a.protocol_id
          ? t("sideEffects.triage.protocol", { name: a.protocol_name, version: a.protocol_version })
          : t("sideEffects.triage.noProtocol")}
      </p>
      {Array.isArray(a.matched_rules) && a.matched_rules.length > 0 && (
        <p className="mt-1 inline-flex items-center gap-1 text-xs">
          <ListChecks size={14} aria-hidden="true" />
          {t("sideEffects.triage.matched", { list: a.matched_rules.map((m) => (m.symptom ? `${m.rule_id} (${m.symptom})` : m.rule_id)).join(", ") })}
        </p>
      )}
      {Array.isArray(a.keyword_flags) && a.keyword_flags.length > 0 && (
        <p className="mt-1 text-xs font-medium">{t("sideEffects.triage.keyword")}</p>
      )}
      {a.ai_used ? (
        <div className="mt-2 rounded-lg bg-white/70 p-2 text-xs text-slate-800">
          <p className="inline-flex items-center gap-1 font-semibold"><Bot size={14} aria-hidden="true" />{t("sideEffects.triage.aiTitle")}</p>
          {a.ai_rationale && <p className="mt-1">{a.ai_rationale}</p>}
          {findings.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 ps-4">
              {findings.map((x, i) => (
                <li key={i} dir="ltr">{x.symptom}: {x.observation}{x.rule_id ? ` [${x.rule_id}]` : ""}</li>
              ))}
            </ul>
          )}
          <p className="mt-1 text-[11px] text-slate-500">
            {t("sideEffects.triage.aiMeta", { model: a.ai_model || "", time: a.completed_at ? f.dateTime(a.completed_at) : "" })}
            {a.ai_level && <> · {t("sideEffects.triage.aiSuggested", { level: t(`sideEffects.triage.level.${a.ai_level}`) })}</>}
          </p>
          {!a.protocol_id && <p className="mt-1 text-[11px] text-slate-500">{t("sideEffects.triage.aiNoProtocol")}</p>}
        </div>
      ) : (
        a.status !== "pending" && a.status !== "rules_done" && <p className="mt-1 text-xs opacity-80">{t("sideEffects.triage.aiNotUsed")}</p>
      )}
    </div>
  );
}

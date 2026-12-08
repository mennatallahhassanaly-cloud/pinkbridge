// Staff view of one check-in's follow-up answers (server component).
// Reported warning signs are labelled as such: NOT a risk classification.
// The temperature is shown as reported and is never evaluated.
import { AlertTriangle, HelpCircle, Thermometer } from "lucide-react";
import { QUESTIONS, question } from "@/lib/followup/questions";

const ORDER = Object.fromEntries(QUESTIONS.map((q, i) => [q.id, i]));

export default function FollowUpAnswers({ checkin, assessment, t, f }) {
  const answers = [...(checkin.symptom_followup_answers || [])].sort((a, b) => (ORDER[a.question_id] ?? 99) - (ORDER[b.question_id] ?? 99));
  const signs = new Set(Array.isArray(assessment?.warning_signs) ? assessment.warning_signs : []);
  const incomplete = new Set(Array.isArray(assessment?.incomplete_questions) ? assessment.incomplete_questions : []);
  const hasTemp = checkin.temp_value !== null && checkin.temp_value !== undefined;

  return (
    <div className="mt-3 rounded-xl border border-ink-200 p-3 text-sm">
      <p className="text-xs font-semibold text-ink-700">{t("sideEffects.answers.title")}</p>
      {checkin.overall_feeling && (
        <p className="mt-1 text-xs text-ink-700">
          {t("sideEffects.answers.overall", { value: t(`sideEffects.followup.overall_${checkin.overall_feeling}`) })}
        </p>
      )}
      {hasTemp && (
        <p className="mt-1 inline-flex items-center gap-1 text-xs text-ink-700">
          <Thermometer size={14} aria-hidden="true" />
          {t("sideEffects.answers.temp", { value: Number(checkin.temp_value).toFixed(1), unit: checkin.temp_unit })}
          {checkin.temp_measured_at && <> · {t("sideEffects.answers.tempAt", { time: f.dateTime(checkin.temp_measured_at) })}</>}
        </p>
      )}
      {!answers.length ? (
        <p className="mt-1 text-xs text-ink-500">{t("sideEffects.answers.none")}</p>
      ) : (
        <ul className="mt-2 space-y-1">
          {answers.map((a) => {
            const isSign = signs.has(a.question_id);
            const isGap = incomplete.has(a.question_id);
            const recordOnly = !question(a.question_id)?.sign;
            return (
              <li key={a.question_id}
                className={`rounded-lg px-2 py-1 text-xs ${isSign ? "bg-red-50 text-red-900 ring-1 ring-inset ring-red-200" : isGap ? "bg-amber-50 text-amber-900 ring-1 ring-inset ring-amber-200" : "text-slate-700"}`}>
                <span>{t(`sideEffects.followup.q.${a.question_id}`)}</span>{" "}
                <span className="font-semibold">{t(`sideEffects.followup.${a.answer}`)}</span>
                {isSign && <span className="ms-1 inline-flex items-center gap-0.5 font-medium"><AlertTriangle size={12} aria-hidden="true" />{t("sideEffects.answers.signLabel")}</span>}
                {isGap && <span className="ms-1 inline-flex items-center gap-0.5"><HelpCircle size={12} aria-hidden="true" />{t("sideEffects.answers.incompleteLabel")}</span>}
                {recordOnly && <span className="ms-1 text-ink-500">· {t("sideEffects.answers.recordOnly")}</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

"use client";
// Adaptive follow-up questions inside the check-in form. Shows the three
// always-asked questions plus the ones for the symptoms scored above 0.
// Answers: Yes / No / Not sure (radio buttons, keyboard and screen-reader
// friendly). Nothing is preselected: a skipped question is sent as empty and
// stored as "unanswered", never as "no".
// A Yes to a documented warning sign shows the fixed, sourced guidance at
// once, before the check-in is even saved (no AI, no server round trip).
import { useState } from "react";
import { ANSWERS, OVERALL, TEMP_UNITS, applicableQuestions, incompleteQuestions, QUESTION_SET_VERSION } from "@/lib/followup/questions";
import { reportedSigns } from "@/lib/followup/signs";
import WarningSignCard, { UnsureNotice } from "@/components/sideEffects/WarningSignCard";

const input = "w-full rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200";
const choice = "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-ink-300 px-3 py-2 text-sm has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-300";

function Err({ k, errors, t }) {
  if (!errors?.[k]) return null;
  return <p className="mt-1 text-xs text-red-700" role="alert">{t(`sideEffects.errors.${errors[k]}`)}</p>;
}

export function OverallQuestion({ required, errors, t }) {
  return (
    <fieldset className="rounded-xl border border-ink-200 p-3">
      <legend className="px-1 text-sm font-semibold text-ink-800">{t("sideEffects.followup.overall")}</legend>
      <div className="mt-2 flex flex-col gap-2">
        {OVERALL.map((o) => (
          <label key={o} className={choice}>
            <input type="radio" name="overall" value={o} required={required} className="accent-brand-600" />
            {t(`sideEffects.followup.overall_${o}`)}
          </label>
        ))}
      </div>
      <Err k="overall" errors={errors} t={t} />
    </fieldset>
  );
}

export default function FollowUpQuestions({ present, errors, t }) {
  const [answers, setAnswers] = useState({});
  const questions = applicableQuestions(present);
  // only answers to questions that still apply count
  const current = Object.fromEntries(questions.map((q) => [q.id, answers[q.id] || ""]).filter(([, v]) => v));
  const signs = reportedSigns(current);
  const unsure = incompleteQuestions(current).length > 0;

  return (
    <section className="space-y-3" aria-labelledby="fq_title">
      <input type="hidden" name="question_set" value={QUESTION_SET_VERSION} />
      <div>
        <h3 id="fq_title" className="text-sm font-semibold text-ink-900">{t("sideEffects.followup.title")}</h3>
        <p className="text-xs text-ink-600">{t("sideEffects.followup.intro")}</p>
      </div>
      {questions.map((q) => (
        <fieldset key={q.id} className="rounded-xl border border-ink-200 p-3">
          <legend className="px-1 text-sm font-medium text-ink-800">{t(`sideEffects.followup.q.${q.id}`)}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ANSWERS.map((a) => (
              <label key={a} className={choice}>
                <input type="radio" name={`fq_${q.id}`} value={a} checked={answers[q.id] === a}
                  onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: a }))} className="accent-brand-600" />
                {t(`sideEffects.followup.${a}`)}
              </label>
            ))}
          </div>
          <Err k={`fq_${q.id}`} errors={errors} t={t} />
        </fieldset>
      ))}

      {signs.length > 0 && <WarningSignCard signs={signs} t={t} />}
      {unsure && <UnsureNotice t={t} />}

      <fieldset className="rounded-xl border border-ink-200 p-3">
        <legend className="px-1 text-sm font-medium text-ink-800">{t("sideEffects.followup.tempTitle")}</legend>
        <p className="text-xs text-ink-600">{t("sideEffects.followup.tempHelp")}</p>
        <div className="mt-2 grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="temp_value" className="mb-1 block text-xs font-medium text-ink-700">{t("sideEffects.followup.tempValue")}</label>
            <input id="temp_value" name="temp_value" inputMode="decimal" maxLength={5} dir="ltr" className={input} />
            <Err k="temp_value" errors={errors} t={t} />
          </div>
          <div>
            <label htmlFor="temp_unit" className="mb-1 block text-xs font-medium text-ink-700">{t("sideEffects.followup.tempUnit")}</label>
            <select id="temp_unit" name="temp_unit" defaultValue="C" className={input}>
              {TEMP_UNITS.map((u) => <option key={u} value={u}>°{u}</option>)}
            </select>
            <Err k="temp_unit" errors={errors} t={t} />
          </div>
          <div>
            <label htmlFor="temp_measured_at" className="mb-1 block text-xs font-medium text-ink-700">{t("sideEffects.followup.tempMeasuredAt")}</label>
            <input id="temp_measured_at" name="temp_measured_at" type="datetime-local" className={input} />
            <Err k="temp_measured_at" errors={errors} t={t} />
          </div>
        </div>
      </fieldset>
    </section>
  );
}

"use client";
// Symptom check-in form (patient). Severity 0-10 for each symptom; onset
// date and trend are asked only for symptoms the patient has (> 0), followed
// by the adaptive follow-up questions (components/sideEffects/FollowUpQuestions).
// Two modes:
//   "full"  - the daily check-in on the side-effects page
//   "short" - the follow-up check-in opened from a post-chemotherapy reminder:
//             "how are you feeling" first, then only the symptoms she taps
// Validated here for quick feedback and again on the server and in the database.
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Loader2 } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { SYMPTOMS, OTHER, TRENDS, MAX_NOTE, MAX_OTHER_LABEL, parseCheckin, addDays, CHECKIN_BACKDATE_DAYS } from "@/lib/sideEffects";
import { parseAnswers, parseExtras, presentSymptoms } from "@/lib/followup/questions";
import { submitCheckin } from "@/app/patient/side-effects/actions";
import ImmediateGuidance from "@/components/sideEffects/ImmediateGuidance";
import FollowUpQuestions, { OverallQuestion } from "@/components/sideEffects/FollowUpQuestions";

const input = "w-full rounded-xl border border-ink-300 bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200";

function Submit({ t }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60">
      {pending && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
      {pending ? t("sideEffects.checkin.saving") : t("sideEffects.checkin.submit")}
    </button>
  );
}

function FieldError({ k, errors, t }) {
  if (!errors?.[k]) return null;
  return <p className="mt-1 text-xs text-red-700" role="alert">{t(`sideEffects.errors.${errors[k]}`)}</p>;
}

function SymptomRow({ symptom, label, value, onChange, today, checkinDate, errors, t, children }) {
  const id = `sev_${symptom}`;
  const present = value > 0;
  return (
    <fieldset className="rounded-xl border border-ink-200 p-3">
      <legend className="sr-only">{label}</legend>
      {children}
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ink-800">{label}</label>
        <span className="min-w-[4.5rem] rounded-lg bg-ink-100 px-2 py-0.5 text-center text-sm font-semibold text-ink-800" aria-hidden="true">
          {t("sideEffects.checkin.scoreOf10", { value })}
        </span>
      </div>
      <input
        id={id}
        name={id}
        type="range"
        min={0}
        max={10}
        step={1}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-valuetext={t("sideEffects.checkin.scoreOf10", { value })}
        className="mt-2 w-full accent-brand-600"
      />
      <div className="flex justify-between text-[11px] text-ink-500" aria-hidden="true">
        <span>{t("sideEffects.checkin.scaleNone")}</span>
        <span>{t("sideEffects.checkin.scaleWorst")}</span>
      </div>
      <FieldError k={id} errors={errors} t={t} />
      {present && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor={`onset_${symptom}`} className="mb-1 block text-xs font-medium text-ink-700">{t("sideEffects.checkin.onset")}</label>
            <input id={`onset_${symptom}`} name={`onset_${symptom}`} type="date" max={checkinDate || today} className={input} required />
            <FieldError k={`onset_${symptom}`} errors={errors} t={t} />
          </div>
          <div>
            <span className="mb-1 block text-xs font-medium text-ink-700" id={`trend_${symptom}_label`}>{t("sideEffects.checkin.trend")}</span>
            <div role="radiogroup" aria-labelledby={`trend_${symptom}_label`} className="flex flex-wrap gap-2">
              {TRENDS.map((tr) => (
                <label key={tr} className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-ink-300 px-2.5 py-1.5 text-xs has-[:checked]:border-brand-500 has-[:checked]:bg-brand-50">
                  <input type="radio" name={`trend_${symptom}`} value={tr} required className="accent-brand-600" />
                  {t(`sideEffects.trend.${tr}`)}
                </label>
              ))}
            </div>
            <FieldError k={`trend_${symptom}`} errors={errors} t={t} />
          </div>
        </div>
      )}
    </fieldset>
  );
}

// Short mode: a symptom stays folded (sent as 0) until she taps "I have this".
function ShortSymptoms({ values, set, today, checkinDate, errors, t }) {
  const [open, setOpen] = useState({});
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-semibold text-ink-800">{t("sideEffects.quick.whichSymptoms")}</legend>
      <p className="text-xs text-ink-600">{t("sideEffects.checkin.scaleHelp")}</p>
      {SYMPTOMS.map((s) => open[s] ? (
        <SymptomRow key={s} symptom={s} label={t(`sideEffects.symptom.${s}`)} value={values[s]} onChange={set(s)}
          today={today} checkinDate={checkinDate} errors={errors} t={t} />
      ) : (
        <div key={s} className="flex items-center justify-between gap-3 rounded-xl border border-ink-200 px-3 py-2">
          <input type="hidden" name={`sev_${s}`} value="0" />
          <span className="text-sm text-ink-800">{t(`sideEffects.symptom.${s}`)}</span>
          <button type="button" onClick={() => setOpen((o) => ({ ...o, [s]: true }))}
            className="min-h-11 rounded-xl border border-brand-300 px-3 text-sm font-medium text-brand-700 hover:bg-brand-50">
            {t("sideEffects.quick.have")}
          </button>
        </div>
      ))}
    </fieldset>
  );
}

// Inputs of one check-in. Re-created (fresh state) after each successful save.
function CheckinFields({ sessions, today, errors, t, f, mode }) {
  const [values, setValues] = useState(() => Object.fromEntries([...SYMPTOMS, OTHER].map((s) => [s, 0])));
  const [checkinDate, setCheckinDate] = useState(today);
  const [otherLabel, setOtherLabel] = useState("");
  const set = (s) => (v) => setValues((prev) => ({ ...prev, [s]: v }));
  const present = presentSymptoms(Object.entries(values).map(([symptom, severity]) => ({ symptom, severity })));

  if (mode === "short") {
    return (
      <>
        <input type="hidden" name="mode" value="short" />
        <input type="hidden" name="checkin_date" value={today} />
        <input type="hidden" name="session_id" value={sessions[0]?.id || ""} />
        <OverallQuestion required errors={errors} t={t} />
        <ShortSymptoms values={values} set={set} today={today} checkinDate={today} errors={errors} t={t} />
        <FollowUpQuestions present={present} errors={errors} t={t} />
        <div>
          <label htmlFor="note" className="mb-1 block text-sm font-medium text-ink-700">{t("sideEffects.checkin.note")}</label>
          <textarea id="note" name="note" rows={2} maxLength={MAX_NOTE} dir="auto" className={input} placeholder={t("sideEffects.checkin.notePlaceholder")} />
          <FieldError k="note" errors={errors} t={t} />
        </div>
      </>
    );
  }

  return (
    <>
      <OverallQuestion required={false} errors={errors} t={t} />
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="checkin_date" className="mb-1 block text-sm font-medium text-ink-700">{t("sideEffects.checkin.date")}</label>
          <input id="checkin_date" name="checkin_date" type="date" value={checkinDate} onChange={(e) => setCheckinDate(e.target.value)}
            min={addDays(today, -CHECKIN_BACKDATE_DAYS)} max={today} className={input} required />
          <FieldError k="checkin_date" errors={errors} t={t} />
        </div>
        <div>
          <label htmlFor="session_id" className="mb-1 block text-sm font-medium text-ink-700">{t("sideEffects.checkin.session")}</label>
          <select id="session_id" name="session_id" defaultValue={sessions[0]?.id || ""} className={input}>
            <option value="">{t("sideEffects.checkin.noSession")}</option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>{t("sideEffects.sessions.label", { number: s.session_number, date: f.plainDate(s.session_date) })}</option>
            ))}
          </select>
          <FieldError k="session_id" errors={errors} t={t} />
        </div>
      </div>

      <p className="text-xs text-ink-600">{t("sideEffects.checkin.scaleHelp")}</p>

      <div className="grid gap-3 md:grid-cols-2">
        {SYMPTOMS.map((s) => (
          <SymptomRow key={s} symptom={s} label={t(`sideEffects.symptom.${s}`)} value={values[s]} onChange={set(s)}
            today={today} checkinDate={checkinDate} errors={errors} t={t} />
        ))}
        <SymptomRow symptom={OTHER} label={otherLabel || t("sideEffects.symptom.other")} value={values[OTHER]} onChange={set(OTHER)}
          today={today} checkinDate={checkinDate} errors={errors} t={t}>
          <div className="mb-2">
            <label htmlFor="other_label" className="mb-1 block text-xs font-medium text-ink-700">{t("sideEffects.checkin.otherLabel")}</label>
            <input id="other_label" name="other_label" value={otherLabel} onChange={(e) => setOtherLabel(e.target.value)}
              maxLength={MAX_OTHER_LABEL} dir="auto" placeholder={t("sideEffects.checkin.otherPlaceholder")} className={input} />
            <FieldError k="other_label" errors={errors} t={t} />
          </div>
        </SymptomRow>
      </div>

      <FollowUpQuestions present={present} errors={errors} t={t} />

      <div>
        <label htmlFor="note" className="mb-1 block text-sm font-medium text-ink-700">{t("sideEffects.checkin.note")}</label>
        <textarea id="note" name="note" rows={2} maxLength={MAX_NOTE} dir="auto" className={input} placeholder={t("sideEffects.checkin.notePlaceholder")} />
        <FieldError k="note" errors={errors} t={t} />
      </div>
    </>
  );
}

export default function CheckinForm({ sessions, today, mode = "full" }) {
  const { t, f } = useI18n();
  const [formKey, setFormKey] = useState(0);
  const [clientErrors, setClientErrors] = useState(null);
  const [state, action] = useActionState(async (prev, formData) => {
    const result = await submitCheckin(prev, formData);
    if (result?.ok) setFormKey((k) => k + 1); // fresh, empty inputs after a save
    return result;
  }, null);

  const errors = clientErrors || state?.fields || null;

  function onSubmit(e) {
    const fd = new FormData(e.currentTarget);
    const get = (k) => fd.get(k);
    const parsed = parseCheckin(get, today);
    const errs = {
      ...parsed.errors,
      ...parseAnswers(get, presentSymptoms(parsed.value.entries)).errors,
      ...parseExtras(get, { requireOverall: mode === "short" }).errors,
    };
    if (Object.keys(errs).length) {
      e.preventDefault();
      setClientErrors(errs);
      return;
    }
    setClientErrors(null);
  }

  return (
    <form action={action} onSubmit={onSubmit} noValidate className="space-y-4">
      <CheckinFields key={formKey} sessions={sessions} today={today} errors={errors} t={t} f={f} mode={mode} />

      {clientErrors && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{t("sideEffects.errors.fixFields")}</p>}
      {!clientErrors && state?.error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {!clientErrors && state?.ok && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{state.ok}</p>}
      {!clientErrors && state?.ok && <ImmediateGuidance guidance={state.guidance} t={t} />}

      <Submit t={t} />
    </form>
  );
}

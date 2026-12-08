// Side-effect monitoring for ONE patient, shared by the doctor and the
// pharmacist views (server component). Access is checked here (active
// assignment for this role) and again by RLS in the database.
//   doctor:     acknowledge, add notes, see triage decision support
//   pharmacist: add notes / recommendations, see triage decision support
// Nothing here can change treatment.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { Card, EmptyState, StatCard, Field, inputClass, btn } from "@/components/ui";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import CheckinHistory, { symptomName } from "@/components/sideEffects/CheckinHistory";
import TrendChart from "@/components/sideEffects/TrendChart";
import TriageCard from "@/components/sideEffects/TriageCard";
import FollowUpAnswers from "@/components/sideEffects/FollowUpAnswers";
import { AlertsNotConfigured, NotSetUp } from "@/components/sideEffects/Notices";
import { Auto } from "@/components/Bidi";
import { acknowledgeCheckin } from "@/app/doctor/patients/[id]/symptoms/actions";
import { addSymptomReview } from "@/app/care-team/symptom-review-actions";
import { isMissingTable, symptomSeries, MAX_NOTE } from "@/lib/sideEffects";
import { getI18n } from "@/lib/i18n/server";

export default async function StaffSymptomsView({ role, id }) {
  if (role !== "doctor" && role !== "pharmacist") throw new Error("invalid role");
  const { supabase, profile } = await requireRole(role);
  const { t, f } = await getI18n();

  const { data: assignment } = await supabase
    .from("patient_assignments").select("id")
    .eq("patient_id", id).eq(role === "doctor" ? "doctor_id" : "pharmacist_id", profile.id).eq("active", true)
    .limit(1).maybeSingle();
  if (!assignment) notFound();

  const [{ data: person }, sessionsRes, checkinsRes, triageRes, reviewsRes, promptsRes] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", id).single(),
    supabase.from("chemo_sessions").select("id, session_number, session_date, session_time, note").eq("patient_id", id).order("session_date", { ascending: false }),
    supabase.from("symptom_checkins")
      .select("id, checkin_date, session_id, note, created_at, acknowledged_by, acknowledged_at, review_note, overall_feeling, temp_value, temp_unit, temp_measured_at, symptom_entries(symptom, other_label, severity, onset_date, trend), symptom_followup_answers(question_id, answer)")
      .eq("patient_id", id).order("checkin_date", { ascending: false }).order("created_at", { ascending: false }).limit(90),
    supabase.from("symptom_triage_assessments")
      .select("checkin_id, status, level, protocol_id, protocol_name, protocol_version, matched_rules, keyword_flags, warning_signs, incomplete_questions, ai_used, ai_model, ai_level, ai_findings, ai_rationale, created_at, completed_at")
      .eq("patient_id", id),
    supabase.from("symptom_reviews").select("id, checkin_id, author_id, author_role, kind, body, visible_to_patient, created_at")
      .eq("patient_id", id).order("created_at"),
    supabase.from("followup_prompts").select("id, session_id, slot, due_at, status, sent_at, completed_at, missed_at")
      .eq("patient_id", id).in("status", ["scheduled", "sent", "completed", "missed", "not_sent"]).order("due_at", { ascending: false }).limit(48),
  ]);
  if (!person) notFound();

  const back = (
    <Link href={`/${role}/patients/${id}`} className="mb-3 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800">
      <ArrowLeft size={16} className="rtl:-scale-x-100" /> {t("sideEffects.doctor.back")}
    </Link>
  );
  const title = (
    <div className="mb-4">
      <h1 className="text-xl font-semibold text-ink-900 sm:text-2xl">{t("sideEffects.doctor.title")}</h1>
      <p className="mt-1 text-sm text-ink-500"><Auto>{person.full_name}</Auto></p>
    </div>
  );
  if ([sessionsRes, checkinsRes, triageRes, reviewsRes, promptsRes].some((r) => isMissingTable(r.error))) {
    return (<>{back}{title}<NotSetUp t={t} /></>);
  }
  if (sessionsRes.error || checkinsRes.error || triageRes.error || reviewsRes.error || promptsRes.error) throw new Error("symptom monitoring load failed");

  const sessions = sessionsRes.data || [];
  const checkins = checkinsRes.data || [];
  const triageByCheckin = Object.fromEntries((triageRes.data || []).map((a) => [a.checkin_id, a]));
  const reviewsByCheckin = {};
  for (const r of reviewsRes.data || []) (reviewsByCheckin[r.checkin_id] ||= []).push(r);
  const sessionsById = Object.fromEntries(sessions.map((s) => [s.id, s]));
  const series = symptomSeries(checkins);
  const pending = checkins.filter((c) => !c.acknowledged_at).length;
  const flagged = (triageRes.data || []).filter((a) => a.level === "urgent_assessment" || a.level === "prompt_clinical_review").length;
  const withSign = (triageRes.data || []).filter((a) => Array.isArray(a.warning_signs) && a.warning_signs.length > 0).length;
  const prompts = promptsRes.data || [];
  const lastSession = sessions.find(Boolean);
  const peopleIds = [...new Set([...checkins.map((c) => c.acknowledged_by), ...(reviewsRes.data || []).map((r) => r.author_id)].filter(Boolean))];
  const { data: people } = peopleIds.length ? await supabase.from("profiles").select("id, full_name").in("id", peopleIds) : { data: [] };
  const nameOf = Object.fromEntries((people || []).map((p) => [p.id, p.full_name]));
  const reviewerNames = Object.fromEntries(Object.entries(nameOf).map(([k, v]) => [k, t("sideEffects.history.drName", { name: v })]));

  return (
    <>
      {back}
      {title}
      <div className="space-y-5">
        <div className="rounded-xl bg-accent-50 p-3 text-sm text-accent-700 ring-1 ring-inset ring-accent-200">
          {t(role === "doctor" ? "sideEffects.doctor.scope" : "sideEffects.pharmacist.scope")}
        </div>
        <AlertsNotConfigured t={t} audience="doctor" />

        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard label={t("sideEffects.doctor.statCheckins")} value={checkins.length} tone="slate" />
          <StatCard label={t("sideEffects.doctor.statPending")} value={pending} tone="slate" />
          <StatCard label={t("sideEffects.triage.statFlagged")} value={flagged} tone="slate" />
          <StatCard label={t("sideEffects.triage.statSigns")} value={withSign} tone="slate" />
          <StatCard label={t("sideEffects.doctor.statSession")}
            value={lastSession ? t("sideEffects.sessions.number", { number: lastSession.session_number }) : t("common.none")}
            hint={lastSession ? f.plainDate(lastSession.session_date) : undefined} tone="slate" />
        </div>
        <Card title={t("sideEffects.doctor.trendsTitle")}>
          {!series.length ? (
            <EmptyState title={t("sideEffects.history.empty")} text={t("sideEffects.doctor.noDataText")} />
          ) : (
            <>
              <p className="mb-3 text-xs text-ink-500">{t("sideEffects.doctor.trendsHelp")}</p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {series.map((s) => {
                  const name = symptomName({ symptom: s.symptom, other_label: s.label }, t);
                  return (
                    <div key={`${s.symptom}-${s.label || ""}`} className="rounded-xl border border-ink-200 p-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="text-sm font-semibold text-ink-900"><Auto>{name}</Auto></p>
                        <p className="text-sm tabular-nums text-ink-800">{t("sideEffects.checkin.scoreOf10", { value: s.latest.severity })}</p>
                      </div>
                      <TrendChart points={s.points} label={t("sideEffects.doctor.chartLabel", { symptom: name, count: s.points.length })} />
                      <p className="mt-1 text-xs text-ink-600">
                        {s.change === null
                          ? t("sideEffects.doctor.singlePoint")
                          : t("sideEffects.doctor.change", { from: s.previous.severity, to: s.latest.severity })}
                        {s.latest.trend && <> · {t("sideEffects.doctor.patientSays", { trend: t(`sideEffects.trend.${s.latest.trend}`) })}</>}
                      </p>
                      <p className="text-[11px] text-ink-400">{t("sideEffects.doctor.range", { from: f.plainDate(s.points[0].date), to: f.plainDate(s.latest.date) })}</p>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </Card>

        <Card title={t("sideEffects.history.title", { count: checkins.length })}>
          {!checkins.length ? (
            <EmptyState title={t("sideEffects.history.empty")} text={t("sideEffects.doctor.noDataText")} />
          ) : (
            <CheckinHistory
              checkins={checkins}
              sessionsById={sessionsById}
              t={t}
              f={f}
              reviewerNames={reviewerNames}
              renderActions={(c) => (
                <>
                  <FollowUpAnswers checkin={c} assessment={triageByCheckin[c.id]} t={t} f={f} />
                  <TriageCard a={triageByCheckin[c.id]} t={t} f={f} />
                  {(reviewsByCheckin[c.id] || []).length > 0 && (
                    <ul className="mt-3 space-y-1.5">
                      {reviewsByCheckin[c.id].map((r) => (
                        <li key={r.id} className="rounded-lg bg-ink-50 p-2 text-xs text-ink-700">
                          <span className="font-semibold">
                            {t(`sideEffects.reviews.${r.kind}`)} · {t(`sideEffects.reviews.by_${r.author_role}`, { name: nameOf[r.author_id] || "" })}
                          </span>
                          <span className="text-ink-500"> · {f.dateTime(r.created_at)}{r.visible_to_patient ? ` · ${t("sideEffects.reviews.visible")}` : ""}</span>
                          <p className="mt-0.5"><Auto>{r.body}</Auto></p>
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {role === "doctor" && !c.acknowledged_at && (
                      <details className="w-full sm:w-auto">
                        <summary className={`${btn.secondary} px-3 py-1.5 text-xs`}>{t("sideEffects.doctor.acknowledge")}</summary>
                        <ActionForm action={acknowledgeCheckin.bind(null, c.id, id)} className="mt-2 space-y-2 rounded-xl bg-ink-50 p-3">
                          <Field label={t("sideEffects.doctor.reviewNote")} hint={t("sideEffects.doctor.reviewNoteHint")}>
                            <textarea name="review_note" rows={2} maxLength={MAX_NOTE} dir="auto" className={inputClass} />
                          </Field>
                          <SubmitButton className={btn.primary}>{t("sideEffects.doctor.confirmAcknowledge")}</SubmitButton>
                        </ActionForm>
                      </details>
                    )}
                    <details className="w-full sm:w-auto">
                      <summary className={`${btn.secondary} px-3 py-1.5 text-xs`}>{t("sideEffects.reviews.add")}</summary>
                      <ActionForm action={addSymptomReview.bind(null, role, c.id, id)} resetOnSuccess className="mt-2 space-y-2 rounded-xl bg-ink-50 p-3">
                        <Field label={t("sideEffects.reviews.kindLabel")}>
                          <select name="kind" defaultValue={role === "pharmacist" ? "recommendation" : "note"} className={inputClass}>
                            <option value="note">{t("sideEffects.reviews.note")}</option>
                            <option value="recommendation">{t("sideEffects.reviews.recommendation")}</option>
                          </select>
                        </Field>
                        <Field label={t("sideEffects.reviews.bodyLabel")} hint={t("sideEffects.reviews.bodyHint")}>
                          <textarea name="body" rows={3} maxLength={1000} required dir="auto" className={inputClass} />
                        </Field>
                        <label className="flex items-center gap-2 text-xs text-ink-700">
                          <input type="checkbox" name="visible_to_patient" className="accent-brand-600" />
                          {t("sideEffects.reviews.visibleLabel")}
                        </label>
                        <SubmitButton className={btn.primary}>{t("sideEffects.reviews.save")}</SubmitButton>
                      </ActionForm>
                    </details>
                  </div>
                </>
              )}
            />
          )}
        </Card>

        <Card title={t("sideEffects.prompts.staffTitle")}>
          <p className="text-xs text-ink-600">{t("sideEffects.prompts.staffHelp")}</p>
          <p className="mt-1 text-xs text-ink-500">{t("sideEffects.prompts.notPush")}</p>
          {!prompts.length ? (
            <p className="mt-3 text-sm text-ink-500">{t("sideEffects.prompts.staffEmpty")}</p>
          ) : (
            <table className="mt-3 w-full text-sm">
              <thead>
                <tr className="text-start text-xs text-ink-500">
                  <th className="py-1 text-start font-medium">{t("sideEffects.prompts.colDue")}</th>
                  <th className="py-1 text-start font-medium">{t("sideEffects.prompts.colStatus")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {prompts.map((p) => (
                  <tr key={p.id}>
                    <td className="py-1.5 text-ink-800">
                      {f.dateTime(p.due_at)}
                      {sessionsById[p.session_id] && <span className="text-xs text-ink-500"> · {t("sideEffects.prompts.session", { number: sessionsById[p.session_id].session_number })}</span>}
                    </td>
                    <td className={`py-1.5 ${p.status === "missed" || p.status === "not_sent" ? "font-medium text-amber-800" : "text-slate-700"}`}>
                      {t(`sideEffects.prompts.status.${p.status}`)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        {sessions.length > 0 && (
          <Card title={t("sideEffects.sessions.title")}>
            <ul className="divide-y divide-ink-100">
              {sessions.map((s) => (
                <li key={s.id} className="py-2 text-sm">
                  <span className="font-medium text-ink-900">{t("sideEffects.sessions.number", { number: s.session_number })}</span>
                  <span className="text-ink-500"> · {f.plainDate(s.session_date)}</span>
                  {s.note && <span className="text-ink-600"> · <Auto>{s.note}</Auto></span>}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-ink-500">{t("sideEffects.doctor.sessionsByPatient")}</p>
          </Card>
        )}
      </div>
    </>
  );
}

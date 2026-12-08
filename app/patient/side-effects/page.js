// Patient: post-chemotherapy side-effect monitoring.
// Record chemotherapy sessions, submit a daily symptom check-in, see history,
// and see the follow-up check-in reminders scheduled after each session.
// Monitoring and documentation only: no diagnosis, no risk classification.
import Link from "next/link";
import { CalendarDays, BellRing } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { Card, EmptyState, PageHeader, Field, inputClass, btn } from "@/components/ui";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import CheckinForm from "@/components/sideEffects/CheckinForm";
import CheckinHistory from "@/components/sideEffects/CheckinHistory";
import DeleteSessionButton from "@/components/sideEffects/DeleteSessionButton";
import { PatientSafetyNotice, AlertsNotConfigured, NotSetUp } from "@/components/sideEffects/Notices";
import { Auto } from "@/components/Bidi";
import { addChemoSession } from "./actions";
import { todayISODate } from "@/lib/format";
import { isMissingTable, MAX_SESSION_NOTE, addDays } from "@/lib/sideEffects";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("sideEffects.patient.metaTitle") };
}

// One line under a session: next reminder and how many were answered/missed.
function FollowupLine({ prompts, t, f }) {
  if (!prompts?.length) return null;
  const next = prompts.find((p) => p.status === "scheduled");
  const count = (st) => prompts.filter((p) => p.status === st).length;
  return (
    <p className="mt-1 text-xs text-brand-800">
      {next && <>{t("sideEffects.sessions.followupNext", { time: f.dateTime(next.due_at) })} · </>}
      {t("sideEffects.sessions.followupDone", { done: count("completed"), missed: count("missed"), left: count("scheduled") + count("sent") })}
    </p>
  );
}

export default async function PatientSideEffectsPage() {
  const { supabase, profile } = await requireRole("patient");
  const { t, f } = await getI18n();
  const today = todayISODate();

  const [sessionsRes, checkinsRes, promptsRes] = await Promise.all([
    supabase.from("chemo_sessions").select("id, session_number, session_date, session_time, note, created_at")
      .eq("patient_id", profile.id).order("session_date", { ascending: false }),
    supabase.from("symptom_checkins")
      .select("id, checkin_date, session_id, note, created_at, acknowledged_by, acknowledged_at, review_note, symptom_entries(symptom, other_label, severity, onset_date, trend)")
      .eq("patient_id", profile.id).order("checkin_date", { ascending: false }).order("created_at", { ascending: false }).limit(60),
    supabase.from("followup_prompts").select("session_id, slot, due_at, status")
      .eq("patient_id", profile.id).in("status", ["scheduled", "sent", "completed", "missed"])
      .gte("due_at", `${addDays(today, -5)}T00:00:00+03:00`).order("due_at"),
  ]);

  const header = <PageHeader title={t("sideEffects.patient.title")} subtitle={t("sideEffects.patient.subtitle")} />;
  if (isMissingTable(sessionsRes.error) || isMissingTable(checkinsRes.error)) {
    return (<>{header}<div className="space-y-4"><PatientSafetyNotice t={t} /><NotSetUp t={t} /></div></>);
  }
  if (sessionsRes.error || checkinsRes.error) throw new Error("side-effects load failed");

  const sessions = sessionsRes.data || [];
  // Follow-up reminders per session (a failed read just hides this part).
  const promptsBySession = {};
  for (const p of promptsRes.error ? [] : promptsRes.data || []) (promptsBySession[p.session_id] ||= []).push(p);
  const openPrompt = (promptsRes.data || []).some((p) => p.status === "sent");
  const checkins = checkinsRes.data || [];
  const sessionsById = Object.fromEntries(sessions.map((s) => [s.id, s]));
  const usedSessions = new Set(checkins.map((c) => c.session_id).filter(Boolean));
  // Sessions on or before today can be linked to a check-in.
  const pastSessions = sessions.filter((s) => s.session_date <= today);
  // Names of the doctors who reviewed (the patient can read her own care team).
  const reviewerIds = [...new Set(checkins.map((c) => c.acknowledged_by).filter(Boolean))];
  const { data: reviewers } = reviewerIds.length ? await supabase.from("profiles").select("id, full_name").in("id", reviewerIds) : { data: [] };
  const reviewerNames = Object.fromEntries((reviewers || []).map((r) => [r.id, t("sideEffects.history.drName", { name: r.full_name })]));
  // Care-team notes the author marked as visible to the patient (RLS returns only those).
  const { data: notes } = await supabase.from("symptom_reviews").select("id, checkin_id, body, created_at").eq("patient_id", profile.id).order("created_at");
  const notesByCheckin = {};
  for (const n of notes || []) (notesByCheckin[n.checkin_id] ||= []).push(n);

  return (
    <>
      {header}
      <div className="space-y-5">
        <PatientSafetyNotice t={t} />

        {openPrompt && (
          <Link href="/patient/side-effects/check-in" className="flex items-center gap-3 rounded-2xl bg-brand-600 p-4 text-white hover:bg-brand-700">
            <BellRing size={20} aria-hidden="true" />
            <span className="font-semibold">{t("notifications.tpl.followup_prompt.title")}</span>
          </Link>
        )}

        <div className="grid gap-5 lg:grid-cols-5">
          <div className="space-y-5 lg:col-span-3">
            <Card title={t("sideEffects.checkin.title")}>
              <p className="mb-4 text-sm text-ink-600">{t("sideEffects.checkin.intro")}</p>
              <CheckinForm sessions={pastSessions} today={today} />
            </Card>
          </div>

          <div className="space-y-5 lg:col-span-2">
            <Card title={t("sideEffects.sessions.title")}>
              {!sessions.length ? (
                <EmptyState title={t("sideEffects.sessions.empty")} text={t("sideEffects.sessions.emptyText")} />
              ) : (
                <ul className="divide-y divide-ink-100">
                  {sessions.map((s) => (
                    <li key={s.id} className="flex items-start justify-between gap-2 py-2.5">
                      <div className="flex gap-2">
                        <CalendarDays size={18} className="mt-0.5 shrink-0 text-brand-600" aria-hidden="true" />
                        <div>
                          <p className="text-sm font-medium text-ink-900">{t("sideEffects.sessions.number", { number: s.session_number })}</p>
                          <p className="text-xs text-ink-500">
                            {f.plainDate(s.session_date)}
                            {s.session_date > today && <> · {t("sideEffects.sessions.upcoming")}</>}
                          </p>
                          {s.note && <p className="mt-0.5 text-xs text-ink-600"><Auto>{s.note}</Auto></p>}
                          <FollowupLine prompts={promptsBySession[s.id]} t={t} f={f} />
                        </div>
                      </div>
                      {!usedSessions.has(s.id) && <DeleteSessionButton id={s.id} />}
                    </li>
                  ))}
                </ul>
              )}
              <details className="mt-3">
                <summary className={btn.secondary}>{t("sideEffects.sessions.add")}</summary>
                <ActionForm action={addChemoSession} resetOnSuccess className="mt-3 space-y-3 rounded-xl bg-ink-50 p-3">
                  <div className="grid grid-cols-2 gap-3">
                    <Field label={t("sideEffects.sessions.numberLabel")}>
                      <input name="session_number" type="number" inputMode="numeric" min={1} max={100} required className={inputClass}
                        defaultValue={sessions.length ? Math.min(100, Math.max(...sessions.map((s) => s.session_number)) + 1) : 1} />
                    </Field>
                    <Field label={t("sideEffects.sessions.dateLabel")}>
                      <input name="session_date" type="date" required defaultValue={today} className={inputClass} />
                    </Field>
                  </div>
                  <Field label={t("sideEffects.sessions.timeLabel")} hint={t("sideEffects.sessions.timeHint")}>
                    <input name="session_time" type="time" className={inputClass} />
                  </Field>
                  <Field label={t("sideEffects.sessions.noteLabel")} hint={t("sideEffects.sessions.noteHint")}>
                    <input name="note" maxLength={MAX_SESSION_NOTE} dir="auto" className={inputClass} />
                  </Field>
                  <SubmitButton className={btn.primary}>{t("sideEffects.sessions.save")}</SubmitButton>
                </ActionForm>
              </details>
            </Card>
            <AlertsNotConfigured t={t} audience="patient" />
          </div>
        </div>

        <Card title={t("sideEffects.history.title", { count: checkins.length })}>
          {!checkins.length ? (
            <EmptyState title={t("sideEffects.history.empty")} text={t("sideEffects.history.emptyText")} />
          ) : (
            <CheckinHistory checkins={checkins} sessionsById={sessionsById} t={t} f={f} reviewerNames={reviewerNames}
              renderActions={(c) => (notesByCheckin[c.id] || []).map((n) => (
                <p key={n.id} className="mt-2 rounded-lg bg-accent-50 p-2 text-xs text-accent-700">
                  <span className="font-semibold">{t("sideEffects.reviews.fromTeam")}</span> · {f.dateTime(n.created_at)} · <Auto>{n.body}</Auto>
                </p>
              ))} />
          )}
        </Card>
      </div>
    </>
  );
}

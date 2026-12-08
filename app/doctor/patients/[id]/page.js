import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pill, Activity, AlertTriangle, CalendarClock, ClipboardList } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { adherence } from "@/lib/queries";
import { Card, StatCard, Badge, EmptyState, Field, SafetyNote, inputClass, btn } from "@/components/ui";
import ActionForm, { SubmitButton } from "@/components/ActionForm";
import TimesInput from "@/components/TimesInput";
import MedicationPicker from "@/components/MedicationPicker";
import AdherenceStrip from "@/components/AdherenceStrip";
import HistoryTimeline from "@/components/HistoryTimeline";
import { Ltr, Auto } from "@/components/Bidi";
import { addMedication, updateMedication, stopMedication, updatePatientDetails, respondRecommendation } from "../../actions";
import { reviewPrescription } from "@/app/actions/shared";
import { shortTime, ageFrom, adherenceTone, riyadhDayRange, todayISODate, daysAgoISO, hoursAgoISO } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { isolate } from "@/lib/i18n/translate";
import { isMissingTable } from "@/lib/sideEffects";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("doctor.patient.metaTitle") };
}

const RX_TONE = { approved: "green", rejected: "red", pending_review: "amber" };
const RX_KEY = { approved: "rxApproved", rejected: "rxRejected", pending_review: "rxPending" };
const REC_TONE = { pending: "amber", accepted: "green", declined: "slate" };

export default async function DoctorPatientPage({ params }) {
  const { id } = await params;
  const { supabase, profile } = await requireRole("doctor");
  const { t, f } = await getI18n();

  const { data: assignment } = await supabase
    .from("patient_assignments")
    .select("pharmacist_id")
    .eq("patient_id", id)
    .eq("doctor_id", profile.id)
    .eq("active", true)
    .maybeSingle();
  if (!assignment) notFound();

  const since14 = daysAgoISO(14);
  const today = riyadhDayRange(0);

  const [
    { data: person }, { data: patient }, { data: schedules }, { data: doses }, { data: catalog },
    { data: history }, { data: recs }, { data: pendingRx }, a7, a30,
  ] = await Promise.all([
    supabase.from("profiles").select("full_name, email, phone").eq("id", id).single(),
    supabase.from("patients").select("date_of_birth, gender, allergies, conditions").eq("id", id).single(),
    supabase.from("medication_schedules")
      .select("id, dose, times, start_date, end_date, instructions, status, created_at, medications(name, generic_name, strength, form), prescription_items(prescriptions(id, status, review_note))")
      .eq("patient_id", id).order("created_at", { ascending: false }),
    supabase.from("dose_logs").select("id, schedule_id, scheduled_at, status, logged_by").eq("patient_id", id)
      .gte("scheduled_at", since14).lt("scheduled_at", today.end).order("scheduled_at"),
    supabase.from("medications").select("id, name, generic_name, strength, form").order("name"),
    supabase.from("treatment_change_history").select("id, schedule_id, action, old_value, new_value, reason, created_at, changed_by")
      .eq("patient_id", id).order("created_at", { ascending: false }).limit(30),
    supabase.from("recommendations").select("id, category, message, status, doctor_response, created_at, responded_at, pharmacist_id")
      .eq("patient_id", id).eq("doctor_id", profile.id).order("created_at", { ascending: false }),
    supabase.from("prescriptions").select("id, source, created_at").eq("patient_id", id).eq("status", "pending_review").eq("source", "upload"),
    adherence(supabase, id, 7),
    adherence(supabase, id, 30),
  ]);
  if (!person) notFound();

  const staffIds = [...new Set([...(history || []).map((h) => h.changed_by), ...(recs || []).map((r) => r.pharmacist_id), assignment.pharmacist_id].filter(Boolean))];
  const { data: staff } = staffIds.length ? await supabase.from("profiles").select("id, full_name").in("id", staffIds) : { data: [] };
  const names = Object.fromEntries((staff || []).map((s) => [s.id, s.full_name]));

  // Side-effect monitoring summary (migration 006). If the tables are not set
  // up yet, the card says so and the rest of this page is unaffected.
  const { data: seRows, error: seError } = await supabase
    .from("symptom_checkins").select("id, checkin_date, acknowledged_at")
    .eq("patient_id", id).order("checkin_date", { ascending: false }).limit(200);
  const seReady = !seError;
  const seNotSetUp = isMissingTable(seError);
  const sePending = (seRows || []).filter((r) => !r.acknowledged_at).length;
  const seLast = seRows?.[0]?.checkin_date || null;

  const active = (schedules || []).filter((s) => s.status === "active");
  const stopped = (schedules || []).filter((s) => s.status === "stopped");
  const medName = Object.fromEntries((schedules || []).map((s) => [s.id, `${s.medications.name} ${s.medications.strength || ""}`.trim()]));
  const todayDoses = (doses || []).filter((d) => d.scheduled_at >= today.start);
  const missed48 = (doses || []).filter((d) => d.status === "missed" && d.scheduled_at >= hoursAgoISO(48)).length;
  const age = ageFrom(patient?.date_of_birth);
  const pct = (v) => (v === null ? t("common.none") : t("common.percent", { value: v }));
  const formLabel = (form) => {
    const label = t(`common.medForm.${form}`);
    return label === `common.medForm.${form}` ? form : label;
  };
  const summary = [
    age !== null && t("common.ageYears", { count: age }),
    patient?.gender && t(`common.gender.${patient.gender}`),
    person.email,
    person.phone,
  ].filter(Boolean).map(isolate).join(" · ");

  return (
    <>
      <Link href="/doctor/patients" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800">
        <ArrowLeft size={16} className="rtl:-scale-x-100" /> {t("doctor.patient.back")}
      </Link>

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-semibold text-ink-900 sm:text-2xl"><Auto>{person.full_name}</Auto></h1>
            <p className="mt-1 text-sm text-ink-500">{summary}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Badge tone={patient?.allergies ? "red" : "slate"}>{t("doctor.patient.allergiesBadge", { value: patient?.allergies || t("common.noneRecorded") })}</Badge>
              {patient?.conditions && <Badge tone="blue">{t("doctor.patient.conditionsBadge", { value: patient.conditions })}</Badge>}
              <Badge tone="teal">{t("doctor.patient.pharmacistBadge", { value: names[assignment.pharmacist_id] || t("common.notAssigned") })}</Badge>
            </div>
          </div>
          <details className="w-full sm:w-auto">
            <summary className={btn.secondary}>{t("doctor.patient.editDetails")}</summary>
            <ActionForm action={updatePatientDetails.bind(null, id)} className="mt-3 grid gap-3 rounded-xl bg-ink-50 p-3 sm:w-96">
              <div className="grid grid-cols-2 gap-3">
                <Field label={t("auth.dateOfBirth")}><input name="date_of_birth" type="date" defaultValue={patient?.date_of_birth || ""} className={inputClass} /></Field>
                <Field label={t("auth.gender")}>
                  <select name="gender" defaultValue={patient?.gender || ""} className={inputClass}>
                    <option value="">{t("common.none")}</option>
                    <option value="female">{t("common.gender.female")}</option>
                    <option value="male">{t("common.gender.male")}</option>
                  </select>
                </Field>
              </div>
              <Field label={t("patient.profile.allergies")}><input name="allergies" defaultValue={patient?.allergies || ""} className={inputClass} /></Field>
              <Field label={t("doctor.patient.conditions")}><input name="conditions" defaultValue={patient?.conditions || ""} className={inputClass} /></Field>
              <SubmitButton className={btn.primary}>{t("doctor.patient.saveDetails")}</SubmitButton>
            </ActionForm>
          </details>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("doctor.patient.adherence7")} value={pct(a7.rate)} hint={t("doctor.patient.takenOfDue", { taken: a7.taken, total: a7.total })} icon={Activity} tone={adherenceTone(a7.rate)} />
        <StatCard label={t("doctor.patient.adherence30")} value={pct(a30.rate)} hint={t("doctor.patient.takenOfDue", { taken: a30.taken, total: a30.total })} icon={Activity} tone={adherenceTone(a30.rate)} />
        <StatCard label={t("doctor.patient.missed48")} value={missed48} icon={AlertTriangle} tone={missed48 >= 2 ? "red" : missed48 ? "amber" : "green"} />
        <StatCard label={t("doctor.patient.activeMeds")} value={active.length} icon={Pill} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title={t("doctor.patient.daily14")}>
            <AdherenceStrip doses={doses || []} />
          </Card>

          <Card title={t("doctor.patient.activeMedsCount", { count: active.length })}>
            {!active.length ? (
              <EmptyState title={t("doctor.patient.noActive")} text={t("doctor.patient.noActiveText")} />
            ) : (
              <ul className="space-y-3">
                {active.map((s) => {
                  const rx = s.prescription_items?.[0]?.prescriptions;
                  return (
                    <li key={s.id} className="rounded-xl border border-ink-200 p-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-ink-900">
                            <Ltr>{s.medications.name} <span className="font-normal text-ink-500">{s.medications.strength}</span></Ltr>
                          </p>
                          <p className="text-xs text-ink-500">
                            <Ltr>{s.medications.generic_name}</Ltr>{s.medications.form ? ` · ${formLabel(s.medications.form)}` : ""}
                          </p>
                        </div>
                        {rx && <Badge tone={RX_TONE[rx.status]}>{t(`doctor.patient.${RX_KEY[rx.status]}`)}</Badge>}
                      </div>
                      <p className="mt-2 text-sm text-ink-700">
                        <b><Auto>{s.dose}</Auto></b> {t("history.atLabel")} <Ltr>{s.times.map(shortTime).join(", ")}</Ltr>
                      </p>
                      <p className="text-xs text-ink-500">
                        {t("doctor.patient.fromDate", { date: f.plainDate(s.start_date) })}{" "}
                        {s.end_date ? t("doctor.patient.toDate", { date: f.plainDate(s.end_date) }) : `· ${t("common.ongoing")}`}
                        {s.instructions && <> · <Auto>{s.instructions}</Auto></>}
                      </p>
                      {rx?.status === "rejected" && rx.review_note && (
                        <p className="mt-1 text-xs text-red-700">{t("doctor.patient.pharmacistNote", { note: rx.review_note })}</p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <details className="w-full">
                          <summary className={`${btn.secondary} px-3 py-1.5 text-xs`}>{t("doctor.patient.changeDose")}</summary>
                          <ActionForm action={updateMedication.bind(null, s.id, id)} className="mt-3 space-y-3 rounded-xl bg-ink-50 p-3">
                            <Field label={t("doctor.patient.newDose")}><input name="dose" defaultValue={s.dose} required className={inputClass} /></Field>
                            <TimesInput initial={s.times} />
                            <div className="grid grid-cols-2 gap-3">
                              <Field label={t("doctor.patient.endDate")}><input name="end_date" type="date" defaultValue={s.end_date || ""} className={inputClass} /></Field>
                              <Field label={t("doctor.patient.instructions")}><input name="instructions" defaultValue={s.instructions || ""} className={inputClass} /></Field>
                            </div>
                            <Field label={t("doctor.patient.reasonChange")}>
                              <input name="reason" required className={inputClass} />
                            </Field>
                            <SubmitButton className={btn.primary}>{t("doctor.patient.saveChange")}</SubmitButton>
                          </ActionForm>
                        </details>
                        <details className="w-full">
                          <summary className={`${btn.secondary} px-3 py-1.5 text-xs text-red-700`}>{t("doctor.patient.stopMed")}</summary>
                          <ActionForm action={stopMedication.bind(null, s.id, id)} className="mt-3 space-y-3 rounded-xl bg-red-50 p-3">
                            <Field label={t("doctor.patient.reasonStop")}><input name="reason" required className={inputClass} /></Field>
                            <SubmitButton className={btn.danger}>{t("doctor.patient.stopNotify")}</SubmitButton>
                          </ActionForm>
                        </details>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card title={t("doctor.patient.addMed")}>
            <ActionForm action={addMedication.bind(null, id)} className="space-y-3" resetOnSuccess>
              <MedicationPicker medications={catalog || []} />
              <Field label={t("doctor.patient.dose")}><input name="dose" required placeholder={t("doctor.patient.dosePlaceholder")} className={inputClass} /></Field>
              <TimesInput />
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label={t("doctor.patient.startDate")}><input name="start_date" type="date" defaultValue={todayISODate()} className={inputClass} /></Field>
                <Field label={t("doctor.patient.endDate")} hint={t("doctor.patient.emptyOngoing")}><input name="end_date" type="date" className={inputClass} /></Field>
                <Field label={t("doctor.patient.instructions")}><input name="instructions" placeholder={t("doctor.patient.instructionsPlaceholder")} className={inputClass} /></Field>
              </div>
              <SafetyNote>{t("doctor.patient.addSafety")}</SafetyNote>
              <SubmitButton className={btn.primary} pendingText={t("common.adding")}>{t("doctor.patient.addToPlan")}</SubmitButton>
            </ActionForm>
          </Card>

          {!!stopped.length && (
            <Card title={t("doctor.patient.stoppedCount", { count: stopped.length })}>
              <ul className="divide-y divide-ink-100 text-sm">
                {stopped.map((s) => (
                  <li key={s.id} className="flex justify-between gap-3 py-2">
                    <span className="text-ink-700"><Ltr>{s.medications.name} {s.medications.strength}</Ltr> · <Auto>{s.dose}</Auto></span>
                    <span className="text-xs text-ink-500">{s.end_date ? t("doctor.patient.ended", { date: f.plainDate(s.end_date) }) : ""}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <div className="space-y-5 lg:col-span-2">
          <Card title={t("sideEffects.doctor.cardTitle")} action={<ClipboardList size={18} className="text-ink-400" />}>
            {seReady ? (
              <>
                <p className="text-sm text-ink-700">
                  {seRows.length
                    ? t("sideEffects.doctor.cardSummary", { count: seRows.length, pending: sePending, date: f.plainDate(seLast) })
                    : t("sideEffects.doctor.cardEmpty")}
                </p>
                <Link href={`/doctor/patients/${id}/symptoms`} className={`${btn.secondary} mt-3 inline-flex px-3 py-1.5 text-xs`}>
                  {t("sideEffects.doctor.cardOpen")}
                </Link>
              </>
            ) : (
              <p className="text-sm text-ink-600">{seNotSetUp ? t("sideEffects.notSetUp") : t("sideEffects.loadError")}</p>
            )}
          </Card>
          <Card title={t("doctor.patient.todayDoses")} action={<CalendarClock size={18} className="text-ink-400" />}>
            {!todayDoses.length ? (
              <EmptyState title={t("doctor.patient.noDosesToday")} />
            ) : (
              <ul className="divide-y divide-ink-100">
                {todayDoses.map((d) => (
                  <li key={d.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span><b><Ltr>{f.time(d.scheduled_at)}</Ltr></b> · <Ltr>{medName[d.schedule_id]}</Ltr></span>
                    <Badge tone={d.status === "taken" ? "green" : d.status === "missed" ? "red" : "slate"}>
                      {t(`common.doseStatus.${d.status}`)}{d.status === "missed" && d.logged_by === "system" ? ` ${t("dose.auto")}` : ""}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title={t("doctor.patient.recs")}>
            {!recs?.length ? (
              <EmptyState title={t("doctor.patient.noRecs")} />
            ) : (
              <ul className="space-y-3">
                {recs.map((r) => (
                  <li key={r.id} className="rounded-xl border border-ink-200 p-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={REC_TONE[r.status]}>{t(`common.recStatus.${r.status}`)}</Badge>
                      <Badge tone="teal">{t(`common.category.${r.category}`)}</Badge>
                      <span className="text-xs text-ink-500"><Auto>{names[r.pharmacist_id]}</Auto> · {f.dateTime(r.created_at)}</span>
                    </div>
                    <Auto as="p" className="mt-1.5 block text-sm text-ink-800">{r.message}</Auto>
                    {r.doctor_response && <p className="mt-1 text-xs text-ink-600">{t("doctor.patient.yourResponse", { response: r.doctor_response })}</p>}
                    {r.status === "pending" && (
                      <ActionForm action={respondRecommendation.bind(null, r.id, id)} className="mt-2 space-y-2">
                        <input name="response" placeholder={t("doctor.patient.responsePlaceholder")} className={inputClass} />
                        <div className="flex gap-2">
                          <button name="status" value="accepted" className={`${btn.success} px-3 py-1.5 text-xs`}>{t("doctor.patient.accept")}</button>
                          <button name="status" value="declined" className={`${btn.secondary} px-3 py-1.5 text-xs`}>{t("doctor.patient.decline")}</button>
                        </div>
                      </ActionForm>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-ink-500">{t("doctor.patient.acceptNote")}</p>
          </Card>

          {!!pendingRx?.length && (
            <Card title={t("doctor.patient.uploadedToVerify")}>
              <ul className="space-y-2">
                {pendingRx.map((p) => (
                  <li key={p.id} className="rounded-xl border border-ink-200 p-3 text-sm">
                    <p>{t("doctor.patient.uploadedAt", { date: f.dateTime(p.created_at) })}</p>
                    <ActionForm action={reviewPrescription.bind(null, p.id)} className="mt-2 flex gap-2">
                      <input name="note" placeholder={t("doctor.patient.note")} className={inputClass} />
                      <button name="decision" value="approved" className={`${btn.success} px-3 py-1.5 text-xs`}>{t("doctor.patient.approve")}</button>
                      <button name="decision" value="rejected" className={`${btn.secondary} px-3 py-1.5 text-xs`}>{t("doctor.patient.reject")}</button>
                    </ActionForm>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title={t("doctor.patient.changeHistory")}>
            <HistoryTimeline items={history || []} names={names} medName={medName} />
          </Card>
        </div>
      </div>
    </>
  );
}

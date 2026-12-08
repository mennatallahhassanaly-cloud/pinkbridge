import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Activity, AlertTriangle, Pill, Lock, ClipboardList } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { adherence } from "@/lib/queries";
import { Card, StatCard, Badge, EmptyState, btn } from "@/components/ui";
import AdherenceStrip from "@/components/AdherenceStrip";
import HistoryTimeline from "@/components/HistoryTimeline";
import RecommendForm from "@/components/RecommendForm";
import { Ltr, Auto } from "@/components/Bidi";
import { shortTime, ageFrom, adherenceTone, daysAgoISO, hoursAgoISO, nowISO } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";
import { isolate } from "@/lib/i18n/translate";
import { isMissingTable } from "@/lib/sideEffects";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("pharmacist.patient.metaTitle") };
}

const RX_TONE = { approved: "green", rejected: "red", pending_review: "amber" };
const RX_KEY = { approved: "rxApproved", rejected: "rxRejected", pending_review: "rxPending" };
const REC_TONE = { pending: "amber", accepted: "green", declined: "slate" };

export default async function PharmacistPatientPage({ params }) {
  const { id } = await params;
  const { supabase, profile } = await requireRole("pharmacist");
  const { t, f } = await getI18n();

  const { data: assignment } = await supabase.from("patient_assignments").select("doctor_id")
    .eq("patient_id", id).eq("pharmacist_id", profile.id).eq("active", true).limit(1).maybeSingle();
  if (!assignment) notFound();

  // Side-effect monitoring summary (migration 006); unaffected if not set up.
  const { data: seRows, error: seError } = await supabase
    .from("symptom_checkins").select("id, checkin_date").eq("patient_id", id).order("checkin_date", { ascending: false }).limit(200);
  const { data: seFlags } = seError ? { data: [] } : await supabase
    .from("symptom_triage_assessments").select("level").eq("patient_id", id).in("level", ["urgent_assessment", "prompt_clinical_review"]);

  const since14 = daysAgoISO(14);
  const [{ data: person }, { data: patient }, { data: schedules }, { data: doses }, { data: history }, { data: recs }, a7] = await Promise.all([
    supabase.from("profiles").select("full_name, email").eq("id", id).single(),
    supabase.from("patients").select("date_of_birth, gender, allergies, conditions").eq("id", id).single(),
    supabase.from("medication_schedules")
      .select("id, dose, times, start_date, end_date, instructions, status, medications(name, generic_name, strength, form), prescription_items(prescriptions(id, status))")
      .eq("patient_id", id).eq("status", "active").order("created_at"),
    supabase.from("dose_logs").select("scheduled_at, status").eq("patient_id", id).gte("scheduled_at", since14).lte("scheduled_at", nowISO()),
    supabase.from("treatment_change_history").select("id, schedule_id, action, old_value, new_value, reason, created_at, changed_by")
      .eq("patient_id", id).order("created_at", { ascending: false }).limit(20),
    supabase.from("recommendations").select("id, category, message, status, doctor_response, created_at")
      .eq("patient_id", id).eq("pharmacist_id", profile.id).order("created_at", { ascending: false }),
    adherence(supabase, id, 7),
  ]);
  if (!person) notFound();

  const staffIds = [...new Set([assignment.doctor_id, ...(history || []).map((h) => h.changed_by)])];
  const { data: staff } = await supabase.from("profiles").select("id, full_name").in("id", staffIds);
  const names = Object.fromEntries((staff || []).map((s) => [s.id, s.full_name]));
  const medName = Object.fromEntries((schedules || []).map((s) => [s.id, `${s.medications.name} ${s.medications.strength || ""}`.trim()]));
  const missed48 = (doses || []).filter((d) => d.status === "missed" && d.scheduled_at >= hoursAgoISO(48)).length;

  // Same active ingredient prescribed twice = possible duplication (shown for review)
  const generics = (schedules || []).map((s) => s.medications.generic_name.toLowerCase());
  const duplicates = [...new Set(generics.filter((g, i) => generics.indexOf(g) !== i))];

  const age = ageFrom(patient?.date_of_birth);
  const summary = [
    age !== null && t("common.ageYears", { count: age }),
    patient?.gender && t(`common.gender.${patient.gender}`),
    t("pharmacist.patient.doctorLabel", { name: names[assignment.doctor_id] || "" }),
  ].filter(Boolean).map(isolate).join(" · ");

  return (
    <>
      <Link href="/pharmacist/patients" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-800">
        <ArrowLeft size={16} className="rtl:-scale-x-100" /> {t("pharmacist.patient.back")}
      </Link>
      <Card>
        <h1 className="text-xl font-semibold text-ink-900 sm:text-2xl"><Auto>{person.full_name}</Auto></h1>
        <p className="mt-1 text-sm text-ink-500">{summary}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Badge tone={patient?.allergies ? "red" : "slate"}>{t("doctor.patient.allergiesBadge", { value: patient?.allergies || t("common.noneRecorded") })}</Badge>
          {patient?.conditions && <Badge tone="blue">{t("doctor.patient.conditionsBadge", { value: patient.conditions })}</Badge>}
        </div>
        <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-ink-500">
          <Lock size={14} /> {t("pharmacist.patient.readOnly")}
        </p>
      </Card>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <StatCard
          label={t("pharmacist.patient.adherence7")}
          value={a7.rate === null ? t("common.none") : t("common.percent", { value: a7.rate })}
          icon={Activity}
          tone={adherenceTone(a7.rate)}
          hint={t("common.ofTotal", { done: a7.taken, total: a7.total })}
        />
        <StatCard label={t("pharmacist.patient.missed48")} value={missed48} icon={AlertTriangle} tone={missed48 >= 2 ? "red" : missed48 ? "amber" : "green"} />
        <StatCard label={t("pharmacist.patient.activeMeds")} value={schedules?.length || 0} icon={Pill} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-5">
        <div className="space-y-5 lg:col-span-3">
          <Card title={t("pharmacist.patient.activeMedsTitle")}>
            {duplicates.length > 0 && (
              <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">
                {t("pharmacist.patient.duplicate", { list: duplicates.join(", ") })}
              </p>
            )}
            {!schedules?.length ? (
              <EmptyState title={t("pharmacist.patient.noActive")} />
            ) : (
              <ul className="divide-y divide-ink-100">
                {schedules.map((s) => {
                  const rx = s.prescription_items?.[0]?.prescriptions;
                  return (
                    <li key={s.id} className="py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-ink-900">
                          <Ltr>{s.medications.name} <span className="font-normal text-ink-500">{s.medications.strength} · {s.medications.generic_name}</span></Ltr>
                        </p>
                        {rx && (
                          <Link href={`/pharmacist/prescriptions/${rx.id}`}><Badge tone={RX_TONE[rx.status]}>{t(`pharmacist.patient.${RX_KEY[rx.status]}`)}</Badge></Link>
                        )}
                      </div>
                      <p className="text-sm text-ink-700"><Auto>{s.dose}</Auto> {t("history.atLabel")} <Ltr>{s.times.map(shortTime).join(", ")}</Ltr></p>
                      <p className="text-xs text-ink-500">
                        {t("doctor.patient.fromDate", { date: f.plainDate(s.start_date) })}{" "}
                        {s.end_date ? t("doctor.patient.toDate", { date: f.plainDate(s.end_date) }) : `· ${t("common.ongoing")}`}
                        {s.instructions && <> · <Auto>{s.instructions}</Auto></>}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card title={t("sideEffects.doctor.cardTitle")} action={<ClipboardList size={18} className="text-ink-400" />}>
            {!seError ? (
              <>
                <p className="text-sm text-ink-700">
                  {seRows.length
                    ? t("sideEffects.pharmacist.cardSummary", { count: seRows.length, flagged: (seFlags || []).length, date: f.plainDate(seRows[0].checkin_date) })
                    : t("sideEffects.doctor.cardEmpty")}
                </p>
                <Link href={`/pharmacist/patients/${id}/symptoms`} className={`${btn.secondary} mt-3 inline-flex px-3 py-1.5 text-xs`}>
                  {t("sideEffects.doctor.cardOpen")}
                </Link>
              </>
            ) : (
              <p className="text-sm text-ink-600">{isMissingTable(seError) ? t("sideEffects.notSetUp") : t("sideEffects.loadError")}</p>
            )}
          </Card>
          <Card title={t("pharmacist.patient.daily14")}><AdherenceStrip doses={doses || []} /></Card>
          <Card title={t("pharmacist.patient.sendRec")}>
            <RecommendForm patientId={id} schedules={schedules || []} />
          </Card>
        </div>
        <div className="space-y-5 lg:col-span-2">
          <Card title={t("pharmacist.patient.myRecs")}>
            {!recs?.length ? <EmptyState title={t("pharmacist.patient.noneSent")} /> : (
              <ul className="space-y-3">
                {recs.map((r) => (
                  <li key={r.id} className="rounded-xl border border-ink-200 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={REC_TONE[r.status]}>{t(`common.recStatus.${r.status}`)}</Badge>
                      <Badge tone="teal">{t(`common.category.${r.category}`)}</Badge>
                      <span className="text-xs text-ink-500">{f.dateTime(r.created_at)}</span>
                    </div>
                    <Auto as="p" className="mt-1 block text-ink-800">{r.message}</Auto>
                    {r.doctor_response && <p className="mt-1 text-xs text-ink-600">{t("pharmacist.patient.doctorResponse", { response: r.doctor_response })}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title={t("pharmacist.patient.changeHistory")}><HistoryTimeline items={history || []} names={names} medName={medName} /></Card>
        </div>
      </div>
    </>
  );
}

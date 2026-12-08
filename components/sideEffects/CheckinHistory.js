// List of symptom check-ins with their symptoms (server component).
// Used by the patient page and the doctor's monitoring page.
// Severity is shown as a neutral 0-10 bar: one colour, no red/green, because
// no clinician-approved thresholds exist to say what is "high".
import { ArrowDownRight, ArrowUpRight, ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { Badge } from "@/components/ui";
import { Auto } from "@/components/Bidi";
import { presentSymptoms } from "@/lib/sideEffects";

const TREND_ICON = { improving: ArrowDownRight, stable: ArrowRight, worsening: ArrowUpRight };

export function SeverityBar({ value, label }) {
  return (
    <span className="inline-flex items-center gap-2" title={label}>
      <span className="relative h-2 w-20 overflow-hidden rounded-full bg-ink-200" aria-hidden="true">
        <span className="absolute inset-y-0 start-0 rounded-full bg-slate-600" style={{ width: `${value * 10}%` }} />
      </span>
      <span className="w-10 text-xs font-semibold tabular-nums text-ink-800">{label}</span>
    </span>
  );
}

export function symptomName(e, t) {
  return e.symptom === "other" ? e.other_label : t(`sideEffects.symptom.${e.symptom}`);
}

export default function CheckinHistory({ checkins, sessionsById, t, f, renderActions, reviewerNames = {} }) {
  return (
    <ul className="space-y-3">
      {checkins.map((c) => {
        const present = presentSymptoms(c.symptom_entries);
        const absent = (c.symptom_entries || []).filter((e) => e.severity === 0);
        const session = c.session_id ? sessionsById[c.session_id] : null;
        return (
          <li key={c.id} className="rounded-xl border border-ink-200 p-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-ink-900">{f.plainDate(c.checkin_date)}</p>
                <p className="text-xs text-ink-500">
                  {session ? t("sideEffects.sessions.label", { number: session.session_number, date: f.plainDate(session.session_date) }) : t("sideEffects.checkin.noSession")}
                  {" · "}{t("sideEffects.history.recordedAt", { time: f.dateTime(c.created_at) })}
                </p>
              </div>
              {c.acknowledged_at ? (
                <Badge tone="green"><CheckCircle2 size={12} className="me-1 inline" aria-hidden="true" />{t("sideEffects.history.reviewed")}</Badge>
              ) : (
                <Badge tone="slate"><Clock size={12} className="me-1 inline" aria-hidden="true" />{t("sideEffects.history.notReviewed")}</Badge>
              )}
            </div>

            {present.length ? (
              <table className="mt-3 w-full text-sm">
                <thead className="sr-only">
                  <tr><th>{t("sideEffects.history.colSymptom")}</th><th>{t("sideEffects.history.colSeverity")}</th><th>{t("sideEffects.history.colTrend")}</th><th>{t("sideEffects.history.colOnset")}</th></tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {present.map((e) => {
                    const Icon = TREND_ICON[e.trend] || ArrowRight;
                    return (
                      <tr key={e.symptom}>
                        <td className="py-1.5 pe-2 text-ink-800"><Auto>{symptomName(e, t)}</Auto></td>
                        <td className="py-1.5 pe-2"><SeverityBar value={e.severity} label={t("sideEffects.checkin.scoreOf10", { value: e.severity })} /></td>
                        <td className="py-1.5 pe-2 text-xs text-ink-700">
                          <span className="inline-flex items-center gap-1"><Icon size={14} aria-hidden="true" className="rtl:-scale-x-100" />{t(`sideEffects.trend.${e.trend}`)}</span>
                        </td>
                        <td className="py-1.5 text-xs text-ink-500">{t("sideEffects.history.since", { date: f.plainDate(e.onset_date) })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : (
              <p className="mt-2 text-sm text-ink-600">{t("sideEffects.history.noneReported")}</p>
            )}
            {absent.length > 0 && present.length > 0 && (
              <p className="mt-2 text-xs text-ink-500">
                {t("sideEffects.history.absent", { list: absent.map((e) => symptomName(e, t)).join(t("sideEffects.history.listSeparator")) })}
              </p>
            )}
            {c.note && <p className="mt-2 rounded-lg bg-ink-50 p-2 text-sm text-ink-700"><Auto>{c.note}</Auto></p>}
            {c.acknowledged_at && (
              <p className="mt-2 text-xs text-emerald-800">
                {t("sideEffects.history.reviewedBy", { name: reviewerNames[c.acknowledged_by] || t("sideEffects.history.yourDoctor"), time: f.dateTime(c.acknowledged_at) })}
                {c.review_note && <> · <Auto>{c.review_note}</Auto></>}
              </p>
            )}
            {renderActions && renderActions(c)}
          </li>
        );
      })}
    </ul>
  );
}

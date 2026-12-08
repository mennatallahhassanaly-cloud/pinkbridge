// Audit trail of treatment changes: who, when, what changed, why.
// Medication names, doses and reasons are shown exactly as recorded.
import { EmptyState } from "@/components/ui";
import { Ltr, Auto } from "@/components/Bidi";
import { shortTime } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

const DOT = { plan_created: "bg-slate-400", added: "bg-brand-500", dose_changed: "bg-amber-500", stopped: "bg-red-500" };

function Describe({ h, medName, t }) {
  const n = h.new_value || {}, o = h.old_value || {};
  const med = medName?.[h.schedule_id] || n.medication;
  const times = (list) => (list || []).map(shortTime).join(", ");
  if (h.action === "added") {
    return (
      <>
        <Ltr>{`${n.medication} ${n.strength || ""}`.trim()}</Ltr> · <Auto>{n.dose}</Auto> {t("history.atLabel")} <Ltr>{times(n.times)}</Ltr>
      </>
    );
  }
  if (h.action === "dose_changed") {
    return (
      <>
        <Ltr>{med || ""}</Ltr>: <Auto>{o.dose}</Auto> (<Ltr>{times(o.times)}</Ltr>) <span aria-hidden="true">{" → "}</span>
        <Auto>{n.dose}</Auto> (<Ltr>{times(n.times)}</Ltr>)
      </>
    );
  }
  if (h.action === "stopped") return t("history.stoppedLine", { med: med || "" });
  return t("history.planStarted");
}

export default async function HistoryTimeline({ items, names = {}, medName }) {
  const { t, f } = await getI18n();
  if (!items.length) return <EmptyState title={t("history.noChanges")} />;
  return (
    <ol className="relative space-y-4 border-s border-ink-200 ps-4">
      {items.map((h) => (
        <li key={h.id} className="relative">
          <span className={`absolute -start-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${DOT[h.action]}`} />
          <p className="text-sm font-medium text-ink-900">{t(`history.${h.action}`)}</p>
          <p className="text-sm text-ink-700">
            <Describe h={h} medName={medName} t={t} />
          </p>
          {h.reason && (
            <p className="text-xs text-ink-600">
              {t("history.reasonLabel")} <Auto>{h.reason}</Auto>
            </p>
          )}
          <p className="text-xs text-ink-500">
            {names[h.changed_by] ? t("common.doctorName", { name: names[h.changed_by] }) : t("history.byDoctor")} · {f.dateTime(h.created_at)}
          </p>
        </li>
      ))}
    </ol>
  );
}

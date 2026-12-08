// 14-day adherence strip: one bar per day, coloured by % of doses taken.
// Days run in reading order: oldest at the start side, today at the end side.
import { TZ, lastNDays } from "@/lib/format";
import { getI18n } from "@/lib/i18n/server";

function dayKey(d) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
}

export default async function AdherenceStrip({ doses, days = 14 }) {
  const { t, f } = await getI18n();
  const byDay = {};
  for (const d of doses) {
    if (d.status === "pending") continue;
    const k = dayKey(d.scheduled_at);
    byDay[k] ||= { taken: 0, missed: 0 };
    byDay[k][d.status] += 1;
  }
  const keys = lastNDays(days);
  return (
    <div>
      <div className="flex items-end gap-1" role="img" aria-label={t("adherence.stripAria", { days })}>
        {keys.map((k) => {
          const v = byDay[k];
          const total = v ? v.taken + v.missed : 0;
          const rate = total ? v.taken / total : null;
          const color =
            rate === null ? "bg-slate-200" : rate >= 0.8 ? "bg-emerald-500" : rate >= 0.5 ? "bg-amber-400" : "bg-red-500";
          const day = f.plainDate(k);
          return (
            <div
              key={k}
              className="flex flex-1 flex-col items-center gap-1"
              title={v ? t("adherence.dayTitle", { day, taken: v.taken, missed: v.missed }) : t("adherence.dayNone", { day })}
            >
              <div className={`w-full rounded-md ${color}`} style={{ height: rate === null ? 8 : 12 + rate * 36 }} />
              <span className="text-[10px] text-ink-400">{Number(k.slice(8))}</span>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-ink-500">
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-emerald-500" /> <bdi>{t("adherence.legendGood")}</bdi></span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-amber-400" /> <bdi dir="ltr">{t("adherence.legendMid")}</bdi></span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-red-500" /> <bdi dir="ltr">{t("adherence.legendLow")}</bdi></span>
        <span className="flex items-center gap-1"><i className="h-2 w-2 rounded-sm bg-slate-200" /> {t("adherence.legendNone")}</span>
      </div>
    </div>
  );
}

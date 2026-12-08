"use client";
// Frequency selector that shows one time field per daily dose.
// Times are always 24-hour with Latin digits (e.g. 08:00) in every language.
import { useState } from "react";
import { inputClass } from "@/components/ui";
import { useI18n } from "@/components/I18nProvider";

const PRESETS = {
  1: ["08:00"],
  2: ["08:00", "20:00"],
  3: ["08:00", "14:00", "20:00"],
  4: ["06:00", "12:00", "18:00", "22:00"],
};

export default function TimesInput({ initial }) {
  const start = initial?.length ? initial.map((t) => String(t).slice(0, 5)) : PRESETS[2];
  const [times, setTimes] = useState(start);
  const { t } = useI18n();

  function setCount(n) {
    setTimes((cur) => (n <= cur.length ? cur.slice(0, n) : [...cur, ...PRESETS[n].slice(cur.length)]));
  }

  return (
    <div>
      <span className="mb-1 block text-sm font-medium text-ink-700">{t("dose.howOften")}</span>
      <div className="mb-2 flex flex-wrap gap-1.5">
        {[1, 2, 3, 4].map((n) => (
          <button
            type="button"
            key={n}
            onClick={() => setCount(n)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ring-1 ring-inset ${
              times.length === n ? "bg-brand-600 text-white ring-brand-600" : "bg-white text-ink-700 ring-ink-300"
            }`}
          >
            {t("dose.timesDaily", { n })}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {times.map((value, i) => (
          <input
            key={i}
            type="time"
            name="times"
            required
            dir="ltr"
            lang="en-GB"
            value={value}
            onChange={(e) => setTimes((cur) => cur.map((x, j) => (j === i ? e.target.value : x)))}
            className={inputClass}
            aria-label={t("dose.timeAria", { n: i + 1 })}
          />
        ))}
      </div>
    </div>
  );
}

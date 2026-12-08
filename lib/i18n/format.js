// Locale-aware date and time formatting.
// Always: Riyadh time zone, Gregorian calendar, Latin digits (1, 2, 3), 24-hour clock.
import { intlOf } from "./config.js";

export const TZ = "Asia/Riyadh";

export function createFormatters(locale) {
  const intl = intlOf(locale);
  const make = (options) => new Intl.DateTimeFormat(intl, { timeZone: TZ, ...options });
  const time = make({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const date = make({ day: "numeric", month: "short", year: "numeric" });
  const dateTime = make({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const day = make({ weekday: "long", day: "numeric", month: "long" });

  return {
    time: (value) => time.format(new Date(value)),
    date: (value) => date.format(new Date(value)),
    dateTime: (value) => dateTime.format(new Date(value)),
    day: (value) => day.format(new Date(value)),
    // A plain date column ("2026-12-03") is shown as that calendar day,
    // without shifting through time zones.
    plainDate: (value) => date.format(new Date(`${String(value).slice(0, 10)}T12:00:00+03:00`)),
  };
}

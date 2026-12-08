import "server-only";
import { cookies } from "next/headers";
import { DEFAULT_LOCALE, LOCALE_COOKIE, isLocale, dirOf } from "./config.js";
import { dictionaries } from "./dictionaries/index.js";
import { createTranslator } from "./translate.js";
import { createFormatters } from "./format.js";

// The language for this request. Order:
//   1. the language the user chose (cookie set by the picker / Settings),
//   2. Arabic by default.
// When migration 005 adds profiles.preferred_language, a signed-in user's
// saved choice will be read first, so it follows them to every device.
export async function getLocale() {
  const store = await cookies();
  const value = store.get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

// True once the visitor has explicitly picked a language on this device.
export async function hasChosenLocale() {
  const store = await cookies();
  return isLocale(store.get(LOCALE_COOKIE)?.value);
}

// Everything a server page, layout or action needs for one request.
export async function getI18n() {
  const locale = await getLocale();
  const dict = dictionaries[locale];
  return { locale, dir: dirOf(locale), dict, t: createTranslator(locale, dict), f: createFormatters(locale) };
}

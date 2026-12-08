// Supported languages. To add a language later:
//   1. add an entry here,
//   2. add lib/i18n/dictionaries/<code>.js with the same keys as en.js,
//   3. register it in lib/i18n/dictionaries/index.js,
//   4. (when the language column exists) allow the code in the database check.
// `intl` is the locale used for dates and numbers: Gregorian calendar and
// Latin digits (1, 2, 3) in every language, so doses and times never change shape.
export const LOCALES = {
  ar: { label: "العربية", dir: "rtl", intl: "ar-SA-u-ca-gregory-nu-latn" },
  en: { label: "English", dir: "ltr", intl: "en-GB-u-ca-gregory-nu-latn" },
};

export const LOCALE_CODES = Object.keys(LOCALES);
export const DEFAULT_LOCALE = "ar";
export const LOCALE_COOKIE = "pb_lang";
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // one year

export function isLocale(value) {
  return typeof value === "string" && Object.hasOwn(LOCALES, value);
}

export function dirOf(locale) {
  return LOCALES[locale]?.dir || "ltr";
}

export function intlOf(locale) {
  return LOCALES[locale]?.intl || LOCALES[DEFAULT_LOCALE].intl;
}

"use client";
// Gives interactive (client) components the same t() and date formatters
// the server uses, for the language chosen on this request.
import { createContext, useContext, useMemo } from "react";
import { createTranslator } from "@/lib/i18n/translate";
import { createFormatters } from "@/lib/i18n/format";
import { dirOf } from "@/lib/i18n/config";

const I18nContext = createContext(null);

export default function I18nProvider({ locale, dict, children }) {
  const value = useMemo(
    () => ({ locale, dir: dirOf(locale), t: createTranslator(locale, dict), f: createFormatters(locale) }),
    [locale, dict]
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside <I18nProvider>");
  return value;
}

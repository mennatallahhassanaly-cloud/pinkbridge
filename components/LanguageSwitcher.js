"use client";
// Arabic / English switcher.
//   variant="compact" : small pill for headers.
//   variant="cards"   : two large choices, used for first use and in Settings.
// Each language name is always written in its own language (العربية / English),
// so anyone can find theirs whatever the current interface language is.
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Languages, Check } from "lucide-react";
import { setLanguage } from "@/app/actions/language";
import { LOCALES, LOCALE_CODES } from "@/lib/i18n/config";
import { useI18n } from "@/components/I18nProvider";

export default function LanguageSwitcher({ variant = "compact", className = "" }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();

  function choose(code) {
    if (code === locale && variant === "compact") return;
    start(async () => {
      await setLanguage(code);
      router.refresh();
    });
  }

  if (variant === "cards") {
    return (
      <div className={`grid grid-cols-2 gap-2 ${className}`} role="radiogroup" aria-label={t("language.title")}>
        {LOCALE_CODES.map((code) => {
          const active = code === locale;
          return (
            <button
              key={code}
              type="button"
              role="radio"
              aria-checked={active}
              lang={code}
              dir={LOCALES[code].dir}
              disabled={pending}
              onClick={() => choose(code)}
              className={`flex items-center justify-between gap-2 rounded-xl border px-4 py-3 text-base font-medium disabled:opacity-60 ${
                active ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-200 bg-white text-ink-700 hover:bg-ink-50"
              }`}
            >
              <span>{LOCALES[code].label}</span>
              {active && <Check size={18} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center gap-1 rounded-xl border border-ink-200 bg-white p-0.5 text-xs ${className}`}
      role="radiogroup"
      aria-label={t("language.title")}
    >
      <Languages size={14} className="ms-1.5 text-ink-400" aria-hidden="true" />
      {LOCALE_CODES.map((code) => {
        const active = code === locale;
        return (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={active}
            lang={code}
            disabled={pending}
            onClick={() => choose(code)}
            className={`rounded-lg px-2 py-1 font-medium disabled:opacity-60 ${
              active ? "bg-brand-600 text-white" : "text-ink-600 hover:bg-ink-100"
            }`}
          >
            {LOCALES[code].label}
          </button>
        );
      })}
    </div>
  );
}

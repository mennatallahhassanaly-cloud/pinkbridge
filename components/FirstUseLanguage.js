// Shown on the sign-in and register pages until the visitor has picked a
// language on this device. The heading is shown in every supported language
// at once (each from its own dictionary), because no language is chosen yet.
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { dictionaries } from "@/lib/i18n/dictionaries";
import { LOCALES, LOCALE_CODES } from "@/lib/i18n/config";

export default function FirstUseLanguage() {
  return (
    <section className="mb-6 rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
      <h2 className="flex flex-wrap gap-x-2 text-base font-semibold text-ink-900">
        {LOCALE_CODES.map((code, i) => (
          <span key={code} className="inline-flex gap-2">
            {i > 0 && <span className="text-ink-400" aria-hidden="true">·</span>}
            <span lang={code} dir={LOCALES[code].dir}>{dictionaries[code].language.chooseTitle}</span>
          </span>
        ))}
      </h2>
      <LanguageSwitcher variant="cards" className="mt-3" />
    </section>
  );
}

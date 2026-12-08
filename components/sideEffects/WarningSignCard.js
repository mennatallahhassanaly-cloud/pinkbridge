// Fixed, sourced guidance for DOCUMENTED warning signs the patient reported
// in the follow-up answers ("Layer B"). Deterministic: never produced by AI,
// never waits for the server. Labelled as a reported warning sign, not a
// clinical risk classification. Used live in the form (as soon as she taps
// Yes) and again after saving. Works in server and client components (pure).
import { Siren, ExternalLink } from "lucide-react";
import { sourcesFor } from "@/lib/followup/signs";

// Array entries of a dictionary list ("a.b.0", "a.b.1", ...) through t().
export function tList(t, key) {
  const out = [];
  for (let i = 0; i < 50; i++) {
    const k = `${key}.${i}`;
    const v = t(k);
    if (v === k) break;
    out.push(v);
  }
  return out;
}

export default function WarningSignCard({ signs, t }) {
  if (!signs?.length) return null;
  const sources = sourcesFor(signs);
  return (
    <div className="space-y-3 rounded-2xl border border-red-300 bg-white p-4" role="alert" aria-live="assertive">
      <div className="flex items-start gap-2">
        <Siren size={20} className="mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <p className="font-semibold text-red-800">{t("sideEffects.signs.title")}</p>
          <p className="text-sm text-red-900">{t("sideEffects.signs.intro")}</p>
        </div>
      </div>
      <ul className="space-y-2">
        {signs.map((id) => (
          <li key={id} className="rounded-xl bg-red-50 p-3 text-sm font-medium text-red-900 ring-1 ring-inset ring-red-200">
            {t(`sideEffects.signs.item.${id}`)}
          </li>
        ))}
      </ul>
      <div className="rounded-xl bg-red-50 p-3 ring-1 ring-inset ring-red-200">
        <p className="text-sm font-semibold text-red-900">{t("assistant.urgent.emergencyHeading")}</p>
        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm text-red-900">{tList(t, "assistant.urgent.emergency").map((l) => <li key={l}>{l}</li>)}</ul>
      </div>
      <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-inset ring-amber-200">
        <p className="text-sm font-semibold text-amber-900">{t("assistant.urgent.careTeamHeading")}</p>
        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm text-amber-900">{tList(t, "assistant.urgent.careTeam").map((l) => <li key={l}>{l}</li>)}</ul>
      </div>
      <ul className="list-disc space-y-0.5 ps-5 text-sm text-slate-700">{tList(t, "assistant.urgent.notes").map((l) => <li key={l}>{l}</li>)}</ul>
      <p className="text-xs text-slate-500">{t("sideEffects.signs.footer")}</p>
      <div>
        <p className="text-xs font-semibold text-slate-500">{t("sideEffects.signs.sourcesTitle")}</p>
        <ul className="mt-1 space-y-0.5 text-xs">
          {sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                <ExternalLink size={12} aria-hidden="true" /><span dir="ltr">{s.org}: {s.title}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// "Not sure / not answered" on a warning-sign question.
export function UnsureNotice({ t }) {
  return (
    <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200" role="status">
      <p className="font-semibold">{t("sideEffects.followup.unsureTitle")}</p>
      <p className="mt-1">{t("sideEffects.followup.unsureText")}</p>
    </div>
  );
}

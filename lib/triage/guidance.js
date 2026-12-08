import "server-only";
// Immediate guidance returned to the patient right after a check-in is saved.
// Never waits for AI. Two deterministic sources only:
//   1. the keyword check of the patient's own text -> the existing fixed,
//      sourced urgent-care guidance (same text as the AI assistant's)
//   2. patient messages of URGENT rules of an APPROVED protocol (written and
//      approved by clinicians; none exist today)
//   3. DOCUMENTED warning signs reported in the follow-up answers (ids only;
//      the card text and sources are rendered by WarningSignCard) and the
//      warning-sign questions answered "not sure" / skipped
// Plus, always, the standing "contact your team / do not delay emergencies"
// notice on the page itself.
import { URGENT_SOURCES } from "../ai/urgentSources.js";
import { dictionaries } from "../i18n/dictionaries/index.js";

export function immediateGuidance(locale, { keywordFlags = [], patientMessages = [], signs = [], incomplete = [] } = {}) {
  const lang = locale === "en" ? "en" : "ar";
  const u = dictionaries[lang].assistant.urgent;
  const keyword = keywordFlags.length
    ? {
        title: u.title, intro: u.intro, emergencyHeading: u.emergencyHeading, emergency: u.emergency,
        careTeamHeading: u.careTeamHeading, careTeam: u.careTeam, notes: u.notes,
        crisis: keywordFlags.some((f) => f.group === "crisis") ? u.crisis : null,
        footer: u.footer, sourcesTitle: u.sourcesTitle, sources: URGENT_SOURCES,
      }
    : null;
  const protocol = patientMessages.map((m) => ({ rule_id: m.rule_id, text: m[lang] }));
  return { keyword, protocol, signs: [...signs], incomplete: [...incomplete] };
}

import "server-only";
// PinkBridge AI Care Assistant: one question in, one checked reply out.
//
//   1. clean the question, detect its language (deterministic)
//   2. warning-sign check (deterministic). If anything matches, return the fixed,
//      sourced urgent guidance and DO NOT call the model.
//   3. remove personal identifiers, call Claude Haiku 5.5 with the reference
//      topics only (no patient data)
//   4. check the model's JSON (deterministic): grounded answer -> shown with its
//      topic links; anything else -> fixed PinkBridge text
//
// Nothing is stored. The caller (app/patient/assistant/actions.js) checks that
// the user is a signed-in patient before calling this.
import { MAX_QUESTION_CHARS, MAX_ANSWER_CHARS } from "./config.js";
import { cleanQuestion, detectLanguage, detectRedFlags, scrubPersonal, neutralizeTags, checkAnswer } from "./safety.js";
import { TOPIC_IDS, topicLinks } from "./knowledge.js";
import { URGENT_SOURCES } from "./urgentSources.js";
import { callModel, isConfigured } from "./anthropic.js";
import { allowRequest } from "./rateLimit.js";
import { dictionaries } from "../i18n/dictionaries/index.js";

const FIXED_REASON = {
  not_covered: { key: "notCovered", topics: ["appointment"] },
  invalid: { key: "notCovered", topics: ["appointment"] },
  medication: { key: "medication", topics: ["treatment", "appointment"] },
  diagnosis: { key: "diagnosis", topics: ["diagnosis", "appointment"] },
  treatment_decision: { key: "treatment", topics: ["treatment", "appointment"] },
  off_topic: { key: "offTopic", topics: [] },
  rule_override: { key: "ruleOverride", topics: [] },
};

function urgentReply(lang, flags) {
  const u = dictionaries[lang].assistant.urgent;
  return {
    kind: "urgent",
    lang,
    urgent: {
      title: u.title,
      intro: u.intro,
      emergencyHeading: u.emergencyHeading,
      emergency: u.emergency,
      careTeamHeading: u.careTeamHeading,
      careTeam: u.careTeam,
      notes: u.notes,
      crisis: flags.crisis ? u.crisis : null,
      footer: u.footer,
      sourcesTitle: u.sourcesTitle,
      sources: URGENT_SOURCES,
    },
  };
}

function fixedReply(lang, reason, model) {
  const r = FIXED_REASON[reason] || FIXED_REASON.invalid;
  return { kind: "fixed", lang, reason: r.key, cause: reason, text: dictionaries[lang].assistant.reply[r.key], topics: topicLinks(r.topics, lang), model };
}

export async function askAssistant(rawQuestion, userId, { fetchImpl, allow = allowRequest } = {}) {
  const cleaned = cleanQuestion(rawQuestion, MAX_QUESTION_CHARS);
  if (cleaned.error) return { kind: "error", error: cleaned.error };
  const question = cleaned.text;
  const lang = detectLanguage(question);

  // Warning signs: fixed guidance, model not called.
  const flags = detectRedFlags(question);
  if (flags) return urgentReply(lang, flags);

  if (!isConfigured()) return { kind: "error", error: "notConfigured" };
  if (!allow(userId)) return { kind: "error", error: "rateLimited" };

  const safeQuestion = neutralizeTags(scrubPersonal(question));
  const result = await callModel(safeQuestion, lang, fetchImpl ? { fetchImpl } : undefined);
  if (!result.ok) return { kind: "error", error: result.error };

  const checked = checkAnswer(result.parsed, TOPIC_IDS, MAX_ANSWER_CHARS);
  if (checked.kind === "fixed") return fixedReply(lang, checked.reason, result.model);
  return {
    kind: "ai",
    lang,
    text: checked.text,
    topics: topicLinks(checked.topicIds, lang),
    symptomReminder: checked.mentionsSymptom ? dictionaries[lang].assistant.reply.symptomReminder : null,
    model: result.model,
  };
}

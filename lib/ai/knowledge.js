import "server-only";
// The ONLY knowledge the assistant may use: PinkBridge's 10 breast cancer
// awareness topics (lib/i18n/dictionaries/learn/*.js), in English and Arabic,
// with the sources each topic was written from (lib/education/topics.js).
// Nothing about the patient is ever added here.
import { TOPICS } from "../education/topics.js";
import learnEn from "../i18n/dictionaries/learn/en.js";
import learnAr from "../i18n/dictionaries/learn/ar.js";

export const TOPIC_IDS = TOPICS.map((t) => t.id);
const LEARN = { en: learnEn, ar: learnAr };

function topicText(id, lang) {
  const tp = LEARN[lang].topics[id];
  const lines = [`Title: ${tp.title}`, `Summary: ${tp.summary}`, "Key points:"];
  for (const k of tp.keyPoints || []) lines.push(`- ${k}`);
  for (const sec of tp.sections || []) {
    lines.push(`Section: ${sec.heading}`);
    for (const b of sec.body || []) lines.push(b);
    for (const l of sec.list || []) lines.push(`- ${l}`);
  }
  return lines.join("\n");
}

// Built once per server start. About 15-20 thousand tokens for both languages.
let cached;
export function referenceText() {
  if (cached) return cached;
  const blocks = TOPICS.map(({ id, sources }) => {
    const src = sources.map((s) => `${learnEn.orgs[s.org]}: ${s.title}`).join("; ");
    return [
      `<topic id="${id}">`,
      `Sources: ${src}`,
      "[English]",
      topicText(id, "en"),
      "[Arabic]",
      topicText(id, "ar"),
      "</topic>",
    ].join("\n");
  });
  cached = blocks.join("\n\n");
  return cached;
}

// Plain text of one topic in one language (used by the evaluation script's
// word-overlap heuristic).
export function topicPlainText(id, lang) {
  return LEARN[lang]?.topics[id] ? topicText(id, lang) : "";
}

// Title and link of each topic, in the language of the answer, for the
// "based on these topics" list under an answer.
export function topicLinks(ids, lang) {
  return ids
    .map((id) => TOPICS.find((t) => t.id === id))
    .filter(Boolean)
    .map((t) => ({ id: t.id, title: LEARN[lang].topics[t.id].title, href: `/patient/learn/${t.slug}` }));
}

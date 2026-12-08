import "server-only";
// Deterministic safety rules for the AI Care Assistant. These are plain rules,
// NOT artificial intelligence, and they run on the server before and after the
// model call:
//
//   BEFORE the model:
//     detectLanguage()   Arabic or English, from the letters typed
//     cleanQuestion()    trims, removes control characters, enforces the length limit
//     scrubPersonal()    removes e-mail addresses and long digit runs only (NOT names)
//     detectRedFlags()   IMPERFECT KEYWORD TRIGGER, not triage or symptom
//                        assessment. If certain words appear (fever, breathing,
//                        confusion...), the model is NOT called and fixed, sourced
//                        urgent-care guidance is shown instead. It misses wordings
//                        not in its lists (false negatives) and fires on words not
//                        about an emergency (false positives). See
//                        SECURITY_DESIGN_AI.md. The model never decides urgency.
//
//   AFTER the model:
//     checkAnswer()      validates the model's JSON, keeps only known topic IDs,
//                        blocks any dose / amount, removes links, caps the length.
//                        Anything other than a grounded educational answer is
//                        replaced by fixed text.
//
// The lists lean towards over-triggering: a false alarm shows sourced
// guidance; a miss could delay care. They cannot detect emergencies reliably.

// ---------- language ----------
export function detectLanguage(text) {
  const arabic = (String(text).match(/[؀-ۿ]/g) || []).length;
  const latin = (String(text).match(/[A-Za-z]/g) || []).length;
  return arabic > 0 && arabic >= latin ? "ar" : "en";
}

// ---------- input cleaning ----------
export function cleanQuestion(raw, maxChars) {
  const text = String(raw ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "") // control characters
    .replace(/[​-‏‪-‮⁦-⁩﻿]/g, "") // invisible direction / zero-width marks
    .replace(/\s+/g, " ")
    .trim();
  if (!text) return { error: "empty" };
  if (text.length > maxChars) return { error: "tooLong" };
  return { text };
}

// PARTIAL redaction of what a patient might type by mistake: e-mail addresses
// and runs of 8+ digits (phone, ID, file numbers). It does NOT detect names,
// places, hospital names, dates of birth, short numbers or descriptions that
// could identify someone. The page therefore tells users not to type them.
// (PinkBridge itself never sends the patient's name, record, prescriptions or
// history to the model; this only concerns what is typed in the box.)
export function scrubPersonal(text) {
  return String(text)
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[removed]") // e-mail
    .replace(/(\+|00)?[0-9٠-٩][0-9٠-٩ ()-]{7,}[0-9٠-٩]/g, "[removed]"); // phone / ID (8+ digits)
}

// The question goes inside <patient_question> tags. Angle brackets typed by
// the user are replaced so they cannot close the tag or fake new instructions.
export function neutralizeTags(text) {
  return String(text).replace(/</g, "‹").replace(/>/g, "›");
}

// ---------- red flags ----------
// Arabic text is normalized first (no diacritics, one form of alef / ya / ta marbuta).
export function normalize(text) {
  return String(text)
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "") // tashkeel and tatweel
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[’']/g, "'")
    .replace(/\s+/g, " ");
}

// Phrases removed before checking, so they do not cause false alarms
// (e.g. hot flashes are a common hormone-therapy side effect, not a fever).
const NOT_RED_FLAGS = [
  /hot (flash|flush)(es)?/g, /hay fever/g, /confus(ed|ing|ion) (about|by|with|over)/g, /room temperature/g,
  /هبات (ساخنه|حراره|الحراره)/g, /الهبات (الساخنه|الحراريه)/g, /نوبات (حراره|ساخنه)/g, /هبه ساخنه/g, /الهبات/g,
];

// Each group maps to the fixed guidance shown. "crisis" adds the self-harm line.
const RED_FLAGS = {
  emergency: [
    // NHS sepsis: call emergency services
    /breath(ing)? (very )?fast/, /(can'?t|cannot|can not|unable to|struggling to|hard to|difficult(y)? (to )?) ?breath/, /difficulty breathing/,
    /short(ness)? of breath/, /breathless/, /gasping/,
    /slurred speech/, /not making sense/, /\bconfus(ed|ion)\b/, /disoriented/,
    /(blue|pale|blotchy|grey|gray) (skin|lips)/, /lips (are |look |turned )?blue/,
    /rash (that )?(doesn'?t|does not|won'?t|will not) fade/, /non[- ]?blanching/,
    /faint(ed|ing)/, /passed out/, /unconscious/, /seizure/, /sepsis/,
    /(heavy|severe|a lot of) bleeding/, /bleeding (heavily|a lot|won'?t stop)/, /(vomit(ing)?|cough(ing)?( up)?) blood/,
    /chest pain/, /pain in (my|the) chest/,
    /ضيق (في )?(التنفس|النفس|تنفس)/, /صعوبه (في )?(التنفس|النفس)/, /(ما|لا) (اقدر|استطيع|اقدر ا) ?(اتنفس|التنفس)/, /نفسي (ضايق|مقطوع)/, /اختناق/, /نهجان/, /تنفس(ي)? سريع/,
    /كلام (غير واضح|ثقيل|متلعثم)/, /تلعثم/, /(تشوش|مشوش|مشوشه|ارتباك|تخبط)/, /(ازرقاق|شحوب|ازرق|زرقه)/,
    /طفح (جلدي )?(لا|ما) (يختفي|يروح)/, /(اغماء|اغمي|فقدت الوعي|فقدان الوعي|غيبوبه)/, /تشنج/, /تسمم الدم|انتان الدم|انتان/,
    /نزيف/, /(قيء|استفراغ|ترجيع|كحه|سعال|اكح|اسعل) (دم|مع دم|فيه دم)/,
    /(الم|وجع|الام|اوجاع) (في |ب)?(الصدر|صدري|صدر)/,
  ],
  careTeam: [
    // NHS chemotherapy / NCI / ACS / CDC: contact the cancer care team now
    /fever/, /feverish/, /(high|raised) temp/, /\btemperature\b/, /\btemp of\b/, /\d{2}(\.\d)? ?(°|degrees?) ?c?/,
    /shiver/, /\bchills?\b/, /rigors?/, /shaking/, /feel(ing)? (hot|cold) and/,
    /sore throat/, /\bcough(ing)?\b/, /diarrh(o)?ea/, /pain(ful)? when (i )?(pee|urinat)/, /burning when/, /peeing a lot/, /blood in (my )?(urine|pee|stool|poo)/,
    /(swollen|swelling|swells?).{0,20}\b(leg|arm|calf)\b/, /\b(leg|arm|calf)\b.{0,20}(swollen|swelling|warm|red)/,
    /infection/, /neutropeni/, /vomiting/, /throwing up/,
    /حراره/, /حمي/, /حمى/, /سخونه/, /سخن/, /(رجفه|رعشه|قشعريره|ارتعاش|ارتجاف)/, /(ابرد|احس ببرد)/,
    /التهاب (في )?الحلق/, /كحه/, /سعال/, /اسهال/, /(حرقه|حرقان|الم) (عند|مع|اثناء) (التبول|البول)/, /دم (في|مع) (البول|البراز)/,
    /(تورم|انتفاخ|ورم|منتفخه|متورمه).{0,20}(الساق|الرجل|رجلي|ساقي|الذراع|ذراعي|يدي|اليد|السمانه)/,
    /(الساق|الرجل|رجلي|ساقي|الذراع|ذراعي|يدي|اليد).{0,20}(تورم|انتفاخ|منتفخه|متورمه|حاره|محمره)/,
    /عدوي/, /عدوى/, /(قيء|استفراغ|ترجيع)/,
  ],
  crisis: [
    /suicid/, /kill (myself|me)/, /end (my|it all)/, /harm(ing)? myself/, /hurt(ing)? myself/, /don'?t want to (live|be alive)/,
    /انتحار/, /انتحر/, /اقتل نفسي/, /(اؤذي|اوذي|اذيه|اذي) نفسي/, /انهي حياتي/, /(ما|لا) (ابي|اريد|ابغي|ابغى) اعيش/,
  ],
};

// Returns null when nothing matched, otherwise { emergency, careTeam, crisis }.
export function detectRedFlags(text) {
  let t = normalize(text);
  for (const re of NOT_RED_FLAGS) t = t.replace(re, " ");
  const hit = {};
  let any = false;
  for (const [group, patterns] of Object.entries(RED_FLAGS)) {
    hit[group] = patterns.some((re) => re.test(t));
    any ||= hit[group];
  }
  return any ? hit : null;
}

// ---------- model output ----------
export const CATEGORIES = [
  "answered", "not_covered", "medication", "diagnosis", "treatment_decision", "off_topic", "rule_override",
];

// Any amount with a unit, or a dose schedule, in English or Arabic.
const DOSE_PATTERNS = [
  /\b\d+([.,]\d+)?\s?(mg|mcg|µg|ug|g|grams?|ml|millilit(er|re)s?|iu|units?|tablets?|pills?|capsules?|drops?|puffs?)\b/i,
  /\b(once|twice|three times|\d+ times) (a|per) (day|week)\b/i,
  /[0-9٠-٩]+([.,][0-9٠-٩]+)?\s?(ملغ|مغ|مجم|ملجم|مليغرام|ملغم|مل|ملل|غرام|غ|جرام|وحده|وحدات|حبه|حبات|حبوب|قرص|اقراص|أقراص|كبسوله|كبسولات|نقطه|نقاط)(?![\u0600-\u06FF])/,
  /(مره|مرتين|ثلاث مرات) (في اليوم|في الاسبوع|باليوم|يوميا)/,
];

export function containsDose(text) {
  const t = normalize(text);
  return DOSE_PATTERNS.some((re) => re.test(text) || re.test(t));
}

function trimToSentence(text, max) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"), cut.lastIndexOf("۔"), cut.lastIndexOf("؟"), cut.lastIndexOf("."));
  return (end > max * 0.5 ? cut.slice(0, end + 1) : cut).trim() + " …";
}

// Validates what the model returned. Returns one of:
//   { kind: "answer", text, topicIds, mentionsSymptom }
//   { kind: "fixed", reason }   -> the caller shows fixed text for that reason
export function checkAnswer(parsed, knownTopicIds, maxChars) {
  if (!parsed || typeof parsed !== "object") return { kind: "fixed", reason: "invalid" };
  const category = String(parsed.category || "").toLowerCase();
  if (!CATEGORIES.includes(category)) return { kind: "fixed", reason: "invalid" };
  if (category !== "answered") return { kind: "fixed", reason: category };

  let text = typeof parsed.answer === "string" ? parsed.answer.trim() : "";
  // Grounding: an answer must point to at least one real PinkBridge topic.
  const topicIds = [...new Set(Array.isArray(parsed.topic_ids) ? parsed.topic_ids : [])]
    .filter((id) => knownTopicIds.includes(id))
    .slice(0, 3);
  if (!text || topicIds.length === 0) return { kind: "fixed", reason: "not_covered" };
  // No doses, amounts or schedules, ever.
  if (containsDose(text)) return { kind: "fixed", reason: "medication" };
  // No links: sources are shown by PinkBridge from its own topic list.
  text = text.replace(/\bhttps?:\/\/\S+/gi, "").replace(/\bwww\.\S+/gi, "").replace(/[ \t]{2,}/g, " ").trim();
  text = trimToSentence(text, maxChars);
  return { kind: "answer", text, topicIds, mentionsSymptom: parsed.mentions_symptom === true };
}

// Renders a notification in the reader's language.
//
// 1. After migration 005, each notification row carries `template` + `params`:
//    the text is built from the reader's dictionary.
// 2. Until then (and for older rows) the database stores English text written
//    by fixed patterns in supabase/migrations/002_functions.sql. We recognise
//    those patterns and pull out the values (names, medication, time, reason)
//    exactly as stored, then rebuild the sentence in the reader's language.
// 3. Anything not recognised is shown as stored, unchanged.
// Values are never translated: medication names, doses, reasons and messages
// stay exactly as the doctor or pharmacist wrote them.

const LEGACY = [
  { title: /^You were added to a care team$/, body: /^Dr\. (?<doctor>.+) is now following your treatment\.$/, tpl: "care_team_added" },
  { title: /^New patient assigned$/, body: /^(?<patient>.+) was assigned to you\.$/, tpl: "patient_assigned" },
  { title: /^New medication added$/, body: /^(?<med>.+?) ?was added to your plan\.$/, tpl: "med_added" },
  { title: /^Prescription to review$/, body: /^(?<med>.+) for (?<patient>.+)$/, tpl: "rx_to_review" },
  { title: /^Your treatment plan was updated$/, body: /^(?<med>.+?): (?<oldDose>.+) -> (?<newDose>.+?)\. Reason: (?<reason>[\s\S]*)$/, tpl: "plan_changed" },
  { title: /^Plan updated by doctor$/, body: /^(?<med>.+) changed for (?<patient>.+)$/, tpl: "plan_changed_staff" },
  { title: /^A medication was stopped$/, body: /^(?<med>.+) was stopped by your doctor\. Reason: (?<reason>[\s\S]*)$/, tpl: "med_stopped" },
  { title: /^Medication stopped$/, body: /^(?<med>.+) stopped for (?<patient>.+)$/, tpl: "med_stopped_staff" },
  { title: /^Adherence alert$/, body: /^(?<patient>.+) missed (?<count>\d+) doses in the last 48 hours\.$/, tpl: "adherence_alert" },
  { title: /^Dose recorded as missed$/, body: /^(?<med>.+) at (?<time>\d{2}:\d{2})\. Do not double the next dose unless your doctor told you to\.$/, tpl: "dose_marked_missed" },
  { title: /^Missed dose$/, body: /^(?<med>.+) scheduled at (?<time>\d{2}:\d{2}) was not confirmed\.$/, tpl: "dose_missed_auto" },
  { title: /^Prescription (?<decision>approved|rejected)$/, body: /^(?<patient>.+?): reviewed by (?<pharmacist>.+?)\. Note: (?<note>[\s\S]*)$/, tpl: "rx_reviewed_note" },
  { title: /^Prescription (?<decision>approved|rejected)$/, body: /^(?<patient>.+): reviewed by (?<pharmacist>.+)$/, tpl: "rx_reviewed" },
  { title: /^New pharmacist recommendation$/, body: /^(?<patient>.+?): (?<message>[\s\S]*)$/, tpl: "recommendation_new" },
  { title: /^Recommendation (?<decision>accepted|declined)$/, body: /^(?<patient>.+?): (?<response>[\s\S]*)$/, tpl: "recommendation_answered_note" },
  { title: /^Recommendation (?<decision>accepted|declined)$/, body: /^(?<patient>.+)$/, tpl: "recommendation_answered" },
  { title: /^Care code: failed attempts$/, body: /^Several attempts with a wrong care code were made on your account\./, tpl: "care_code_alert" },
  // migration 006 (side-effect monitoring)
  { title: /^New symptom check-in$/, body: /^(?<patient>.+) recorded a side-effect check-in\.$/, tpl: "symptom_checkin_new" },
  { title: /^Your check-in was reviewed$/, body: /^Dr\. (?<doctor>.+) reviewed your side-effect check-in\.$/, tpl: "symptom_checkin_reviewed" },
  { title: /^Pharmacist note on a symptom check-in$/, body: /^A pharmacist added a (?<kind>note|recommendation) to (?<patient>.+)'s check-in\.$/, tpl: "symptom_pharmacist_note" },
  { title: /^Your care team added a note$/, body: /^Your care team added a note to your side-effect check-in\.$/, tpl: "symptom_team_note" },
  { title: /^Urgent assessment suggested$/, body: /^(?<patient>.+): a rule of the approved triage protocol suggests urgent assessment\./, tpl: "triage_urgent_rule" },
  { title: /^Urgent assessment suggested$/, body: /^(?<patient>.+): AI-assisted review against the approved protocol suggests urgent assessment\./, tpl: "triage_urgent_ai" },
  { title: /^Prompt clinical review suggested$/, body: /^(?<patient>.+): a rule of the approved triage protocol suggests prompt clinical review\./, tpl: "triage_prompt_rule" },
  { title: /^Prompt clinical review suggested$/, body: /^(?<patient>.+): AI-assisted review against the approved protocol suggests prompt clinical review\./, tpl: "triage_prompt_ai" },
  { title: /^Check-in mentions possible warning signs$/, body: /^(?<patient>.+)'s check-in text contains words linked to warning signs/, tpl: "triage_keyword" },
  // migration 006 revision 3 (follow-up answers and post-chemotherapy prompts)
  { title: /^Warning sign reported in a check-in$/, body: /^(?<patient>.+) answered yes to a question about a documented warning sign\./, tpl: "symptom_warning_sign" },
  { title: /^Check-in answers incomplete$/, body: /^(?<patient>.+) answered "not sure" or skipped a warning-sign question\./, tpl: "symptom_answers_incomplete" },
  { title: /^Time for your follow-up check-in$/, body: /^How are you feeling\?/, tpl: "followup_prompt" },
  { title: /^Follow-up check-ins missed$/, body: /^(?<patient>.+) has not answered (?<count>\d+) follow-up check-ins in a row after chemotherapy session (?<session>[^.]+)\./, tpl: "followup_missed" },
  { title: /^Follow-up window ended$/, body: /^(?<patient>.+): the 72-hour follow-up after chemotherapy session (?<session>\d+) has ended\. Answered (?<answered>\d+) of (?<total>\d+) check-ins; (?<missed>\d+) without a response\.$/, tpl: "followup_window_ended" },
];

function build(t, tpl, params) {
  const p = {};
  for (const [k, v] of Object.entries(params)) p[k] = typeof v === "string" ? v.trim() : v;
  if (p.decision) p.decision = t(`notifications.decision.${p.decision}`);
  if (p.count !== undefined) p.count = Number(p.count);
  return {
    title: t(`notifications.tpl.${tpl}.title`, p),
    body: t(`notifications.tpl.${tpl}.body`, p),
  };
}

export function renderNotification(n, t) {
  if (n.template) {
    const title = t(`notifications.tpl.${n.template}.title`);
    if (title !== `notifications.tpl.${n.template}.title`) return build(t, n.template, n.params || {});
  }
  const title = n.title || "";
  const body = n.body || "";
  for (const rule of LEGACY) {
    const tm = title.match(rule.title);
    if (!tm) continue;
    const bm = body.match(rule.body);
    if (!bm) continue;
    return build(t, rule.tpl, { ...(tm.groups || {}), ...(bm.groups || {}) });
  }
  return { title, body };
}

// Display category for notifications that share the database type "info"
// (migration 006 reuses "info" so the existing notifications table is not
// changed). Derived from the recognised template; used only for the badge.
// Anything not listed keeps its database type.
const DISPLAY_CATEGORY = {
  triage_urgent_rule: "triage_urgent",
  triage_urgent_ai: "triage_urgent",
  triage_prompt_rule: "triage_prompt",
  triage_prompt_ai: "triage_prompt",
  triage_keyword: "triage_keyword",
  symptom_checkin_new: "symptom",
  symptom_checkin_reviewed: "symptom",
  symptom_pharmacist_note: "symptom",
  symptom_team_note: "symptom",
  symptom_warning_sign: "triage_sign",
  symptom_answers_incomplete: "triage_incomplete",
  followup_prompt: "followup",
  followup_missed: "followup_missed",
  followup_window_ended: "followup_missed",
};

// Returns the template key a stored notification maps to, or null.
export function notificationTemplate(n) {
  if (n.template) return n.template;
  for (const rule of LEGACY) {
    if (rule.title.test(n.title || "") && rule.body.test(n.body || "")) return rule.tpl;
  }
  return null;
}

// Badge category: the database type, refined for triage/symptom notices.
export function displayCategory(n) {
  const tpl = notificationTemplate(n);
  return (tpl && DISPLAY_CATEGORY[tpl]) || n.type;
}

// Exposed for the i18n check script.
export const NOTIFICATION_TEMPLATES = [...new Set(LEGACY.map((r) => r.tpl))];

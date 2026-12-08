// "Layer B": DOCUMENTED warning signs reported in the follow-up answers.
//
// A warning sign here is a "yes" (see questions.js `sign`) to a question that
// matches a sign listed on a cited public guidance page. It is NOT a clinical
// risk classification and assigns no level: the triage level stays whatever
// the clinician-approved protocol says ("clinical review required" while no
// protocol is approved). It makes PinkBridge (1) show the fixed, sourced
// guidance to the patient at once, without AI, and (2) notify the actively
// assigned doctor and pharmacist.
//
// Each sign is tied to the page(s) it comes from. Pages were opened and
// checked on 6 December 2026. The patient text for each sign (dictionary key
// sideEffects.signs.<id>) restates what the page says, with 997 (Saudi Red
// Crescent ambulance) in place of the UK number. Clinician review is pending.
//
// Not covered by the cited pages, so recorded for clinicians only (no card):
// "can't keep fluids down", fainting on its own, sudden pain elsewhere,
// too weak to get out of bed, swollen belly with constipation.
// See docs/LIMITATIONS_symptom_monitoring.md.
import { question } from "./questions.js";

export const SIGN_SOURCES = {
  nhs_chemo: { org: "NHS", title: "Chemotherapy: Urgent advice, call your care team now", url: "https://www.nhs.uk/conditions/chemotherapy/" },
  nhs_sepsis: { org: "NHS", title: "Sepsis: Immediate action required", url: "https://www.nhs.uk/conditions/sepsis/" },
  nhs_vomit_blood: { org: "NHS", title: "Vomiting blood", url: "https://www.nhs.uk/conditions/vomiting-blood/" },
  nhs_rectal_bleeding: { org: "NHS", title: "Bleeding from the bottom (rectal bleeding)", url: "https://www.nhs.uk/conditions/bleeding-from-the-bottom-rectal-bleeding/" },
  nci_mouth: { org: "NCI", title: "Mouth and Throat Problems and Cancer Treatment", url: "https://www.cancer.gov/about-cancer/treatment/side-effects/mouth-throat" },
  srca: { org: "Saudi Red Crescent Authority", title: "Contact us (ambulance 997)", url: "https://www.srca.gov.sa/en/contact-us/" },
};

// sign id = question id. `basis` says what on the page the sign matches.
export const SIGNS = {
  breathing: { sources: ["nhs_chemo", "nhs_sepsis"], basis: "NHS chemotherapy: sudden breathlessness (call care team now); NHS sepsis: breathing very fast (call 999)." },
  fever: { sources: ["nhs_chemo", "nhs_sepsis"], basis: "NHS chemotherapy: high temperature, feeling hot, cold, sweaty or shivery (call care team now); NHS sepsis: feels hot or cold, or is shivery (call 999)." },
  faint_confused: { sources: ["nhs_sepsis"], basis: "NHS sepsis: confused, slurred speech or not making sense (call 999). Fainting on its own is not on the cited page; the question covers both, so a yes shows the card." },
  vomit_blood: { sources: ["nhs_vomit_blood"], basis: "NHS vomiting blood: get medical help right away; 999 if also faint, dizzy, confused, fast breathing, cold clammy pale skin, stomach pain or black stools." },
  stool_blood: { sources: ["nhs_rectal_bleeding"], basis: "NHS rectal bleeding: black or dark red poo or bloody diarrhoea (urgent GP / 111); bleeding that won't stop or large clots (999)." },
  chest_pain: { sources: ["nhs_chemo"], basis: "NHS chemotherapy: sudden breathlessness, sharp chest pain and a cough or coughing up blood (call care team now)." },
  limb_swelling: { sources: ["nhs_chemo"], basis: "NHS chemotherapy: throbbing or cramping pain, swelling and warmth in a leg or arm (call care team now)." },
  mouth_eat_drink: { sources: ["nci_mouth"], basis: "NCI: call your doctor or nurse if pain in your mouth, lips or throat makes it hard to eat or drink." },
};

// answers: { questionId: "yes"|"no"|"not_sure"|"unanswered" }
// Returns the ids of documented warning signs reported, in question order.
export function reportedSigns(answers) {
  return Object.entries(answers || {})
    .filter(([id, v]) => SIGNS[id] && question(id)?.sign === v)
    .map(([id]) => id);
}

// Sources to list under the guidance for these signs (always includes 997).
export function sourcesFor(signIds) {
  const keys = new Set(["srca"]);
  for (const id of signIds || []) for (const k of SIGNS[id]?.sources || []) keys.add(k);
  return [...keys].map((k) => SIGN_SOURCES[k]);
}

// Breast cancer awareness section: topic order, icons and the sources each
// topic was written from. The text itself lives in the dictionaries
// (lib/i18n/dictionaries/learn/en.js and ar.js), under learn.topics.<id>.
//
// Rule: every medical statement in a topic must come from the sources listed
// for that topic. Source titles are the publishers' own titles (shown as-is).
// All sources were opened and checked on 5 December 2026.
import {
  Ribbon, Sprout, Search, ShieldCheck, CircleHelp, Microscope,
  CalendarCheck, HeartPulse, ClipboardList, Lightbulb,
} from "lucide-react";

const S = {
  whoFact: { org: "who", title: "Breast cancer (fact sheet, 3 July 2026)", url: "https://www.who.int/news-room/fact-sheets/detail/breast-cancer" },
  nciWhatIs: { org: "nci", title: "What Is Breast Cancer?", url: "https://www.cancer.gov/types/breast/what-is-breast-cancer" },
  nciMetastatic: { org: "nci", title: "Metastatic Cancer: When Cancer Spreads", url: "https://www.cancer.gov/types/metastatic-cancer" },
  acsWhatIs: { org: "acs", title: "What Is Breast Cancer?", url: "https://www.cancer.org/cancer/types/breast-cancer/about/what-is-breast-cancer.html" },
  nhsSymptoms: { org: "nhs", title: "Symptoms of breast cancer in women", url: "https://www.nhs.uk/conditions/breast-cancer-in-women/symptoms-of-breast-cancer-in-women/" },
  nhsWales: { org: "nhs", title: "NHS 111 Wales: Cancer of the breast, female", url: "https://111.wales.nhs.uk/cancerofthebreast,female/" },
  acsSigns: { org: "acs", title: "Breast Cancer Signs and Symptoms", url: "https://www.cancer.org/cancer/types/breast-cancer/screening-tests-and-early-detection/breast-cancer-signs-and-symptoms.html" },
  acsRiskFixed: { org: "acs", title: "Breast Cancer Risk Factors You Cannot Change", url: "https://www.cancer.org/cancer/types/breast-cancer/risk-and-prevention/breast-cancer-risk-factors-you-cannot-change.html" },
  acsRiskLifestyle: { org: "acs", title: "Lifestyle-related Breast Cancer Risk Factors", url: "https://www.cancer.org/cancer/types/breast-cancer/risk-and-prevention/lifestyle-related-breast-cancer-risk-factors.html" },
  acsBenign: { org: "acs", title: "Non-cancerous Breast Conditions", url: "https://www.cancer.org/cancer/types/breast-cancer/non-cancerous-breast-conditions.html" },
  nciDiagnosis: { org: "nci", title: "Breast Cancer Diagnosis", url: "https://www.cancer.gov/types/breast/diagnosis" },
  nciScreening: { org: "nci", title: "Breast Cancer Screening (PDQ®), Patient Version", url: "https://www.cancer.gov/types/breast/patient/breast-screening-pdq" },
  nciTreatment: { org: "nci", title: "Breast Cancer Treatment (PDQ®), Patient Version", url: "https://www.cancer.gov/types/breast/patient/breast-treatment-pdq" },
  nciTalk: { org: "nci", title: "Talking with Your Health Care Team", url: "https://www.cancer.gov/about-cancer/coping/adjusting-to-cancer/talk-with-doctors" },
  nciQDiagnosis: { org: "nci", title: "Questions to Ask Your Doctor about Your Diagnosis", url: "https://www.cancer.gov/about-cancer/diagnosis-staging/questions" },
  nciQTreatment: { org: "nci", title: "Questions to Ask Your Doctor about Treatment", url: "https://www.cancer.gov/about-cancer/treatment/questions" },
  nciLovedOne: { org: "nci", title: "When Someone You Love Is Being Treated for Cancer", url: "https://www.cancer.gov/publications/patient-education/when-someone-you-love-is-treated.pdf" },
  nciMyths: { org: "nci", title: "Common Cancer Myths and Misconceptions", url: "https://www.cancer.gov/about-cancer/causes-prevention/risk/myths" },
};

export const TOPICS = [
  { id: "whatIs", slug: "what-is-breast-cancer", icon: Ribbon, sources: [S.whoFact, S.nciWhatIs] },
  { id: "develop", slug: "how-it-develops", icon: Sprout, sources: [S.nciWhatIs, S.acsWhatIs, S.whoFact, S.nciMetastatic] },
  { id: "signs", slug: "signs-and-symptoms", icon: Search, sources: [S.nhsSymptoms, S.nhsWales, S.acsSigns, S.whoFact] },
  { id: "risk", slug: "risk-factors", icon: ShieldCheck, sources: [S.whoFact, S.acsRiskFixed, S.acsRiskLifestyle] },
  { id: "lump", slug: "breast-lumps", icon: CircleHelp, sources: [S.acsBenign, S.acsSigns, S.whoFact] },
  { id: "diagnosis", slug: "diagnosis-tests", icon: Microscope, sources: [S.nciDiagnosis] },
  { id: "early", slug: "early-detection", icon: CalendarCheck, sources: [S.whoFact, S.nciScreening] },
  { id: "treatment", slug: "treatment-options", icon: HeartPulse, sources: [S.nciTreatment, S.whoFact] },
  { id: "appointment", slug: "doctor-appointment", icon: ClipboardList, sources: [S.nciTalk, S.nciQDiagnosis, S.nciQTreatment, S.nciLovedOne] },
  { id: "myths", slug: "myths-and-facts", icon: Lightbulb, sources: [S.nciMyths, S.whoFact, S.acsBenign, S.acsSigns] },
];

export function topicBySlug(slug) {
  return TOPICS.find((x) => x.slug === slug) || null;
}

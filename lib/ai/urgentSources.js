import "server-only";
// Sources for the fixed "may need urgent care" guidance shown by the
// deterministic safety check (lib/ai/safety.js). The guidance text itself is in
// the dictionaries under assistant.urgent. Every line there comes from these
// pages, opened and checked on 5 December 2026 (except the SRCA page: see below).
// Clinician review is pending.
export const URGENT_SOURCES = [
  { org: "NHS", title: "Sepsis (Immediate action required: call 999 or go to A&E)", url: "https://www.nhs.uk/conditions/sepsis/" },
  { org: "NHS", title: "Chemotherapy (Urgent advice: call your care team now)", url: "https://www.nhs.uk/conditions/chemotherapy/" },
  { org: "NCI", title: "Infection and Neutropenia during Cancer Treatment", url: "https://www.cancer.gov/about-cancer/treatment/side-effects/infection" },
  { org: "ACS", title: "Neutropenic Fever", url: "https://www.cancer.org/cancer/managing-cancer/side-effects/infections/fever.html" },
  { org: "CDC", title: "Watch Out for Fever", url: "https://www.cdc.gov/cancer-preventing-infections/patients/fever.html" },
  // 997 = Saudi Red Crescent Authority ambulance number. Official source requested by the
  // project owner. Automated fetch of this page was blocked on 5 Dec 2026, so the number
  // on this page must be confirmed manually before the demo.
  { org: "Saudi Red Crescent Authority", title: "Contact us (ambulance 997)", url: "https://www.srca.gov.sa/en/contact-us/" },
];

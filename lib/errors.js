// Turns database and auth errors into a message in the user's language.
// The database raises a fixed set of English messages (supabase/migrations/002);
// each one maps to a dictionary key. Anything unexpected shows a translated
// generic message, and the original is logged on the server for debugging.
const DB_MESSAGES = [
  [/^Not authorized for this patient$/, "notAuthorized"],
  [/^This medication is already stopped$/, "alreadyStopped"],
  [/^Medication schedule not found$/, "scheduleNotFound"],
  [/^Dose is required$/, "doseRequired"],
  [/^At least one time is required$/, "timeRequired"],
  [/^A reason is required for every change$/, "reasonRequired"],
  [/^You can only record a dose up to 2 hours before its time$/, "tooEarly"],
  [/^This e-mail belongs to a non-patient account$/, "notPatientEmail"],
  [/^This dose was already recorded as (\w+)$/, "alreadyRecorded"],
  [/^Status must be (taken or missed|accepted or declined)$/, "invalidStatus"],
  [/^Recommendation not found$/, "recNotFound"],
  [/^Prescription was already reviewed$/, "rxAlreadyReviewed"],
  [/^Prescription not found$/, "rxNotFound"],
  [/^Please write the reason for rejecting$/, "rejectReasonRequired"],
  [/^Pharmacist not found$/, "pharmacistNotFound"],
  [/^Only doctors can add patients$/, "onlyDoctors"],
  [/^Message is required$/, "messageRequired"],
  [/^Medication not found$/, "medNotFound"],
  [/^End date is before start date$/, "endBeforeStart"],
  [/^Dose not found$/, "doseNotFound"],
  [/^Decision must be approved or rejected$/, "invalidDecision"],
  [/^Already answered$/, "alreadyAnswered"],
  // added by migration 005
  [/^Only patients have a care code$/, "onlyPatientsCode"],
  [/^Not authorized$/, "notAuthorizedGeneric"],
  [/^Role and e-mail can only be changed by an administrator$/, "identityLocked"],
  // added by migration 006 (side-effect monitoring)
  [/^Only patients can record their own sessions$/, "seOnlyPatients"],
  [/^Only patients can submit their own check-in$/, "seOnlyPatients"],
  [/^Session number must be between 1 and 100$/, "seSessionNumber"],
  [/^Session date is out of range$/, "seSessionDateRange"],
  [/^This session number is already recorded$/, "seSessionDuplicate"],
  [/^Session not found$/, "seSessionNotFound"],
  [/^This session has check-ins and cannot be removed$/, "seSessionInUse"],
  [/^Check-in date must be today or within the last 14 days$/, "seCheckinDate"],
  [/^The check-in date is before the session date$/, "seSessionAfterCheckin"],
  [/^Invalid symptom list$/, "seInvalidList"],
  [/^Unknown symptom$/, "seInvalidList"],
  [/^Each symptom can be listed once$/, "seInvalidList"],
  [/^Severity must be a whole number from 0 to 10$/, "seSeverity"],
  [/^Please name the other symptom \(up to 80 characters\)$/, "seOtherLabel"],
  [/^Onset date is required for each symptom you have$/, "seOnsetRequired"],
  [/^Onset date must be on or before the check-in date$/, "seOnsetRange"],
  [/^Choose improving, stable or worsening for each symptom you have$/, "seTrendRequired"],
  [/^Check-in not found$/, "seCheckinNotFound"],
  [/^This check-in was already reviewed$/, "seAlreadyReviewed"],
  [/^Invalid review type$/, "seReviewKind"],
  [/^Review text must be 1 to 1000 characters$/, "seReviewLength"],
];

const AUTH_MESSAGES = [
  [/already (been )?registered|already exists/i, "errors.emailTaken"],
];

export function friendlyError(error, t) {
  if (!error) return null;
  const raw = String(error.message || error || "").replace(/^.*?ERROR:\s*/, "").trim();

  for (const [pattern, key] of DB_MESSAGES) {
    const match = raw.match(pattern);
    if (match) {
      if (key === "alreadyRecorded") {
        return t("errors.db.alreadyRecorded", { status: t(`common.doseStatus.${match[1]}`) });
      }
      return t(`errors.db.${key}`);
    }
  }
  for (const [pattern, key] of AUTH_MESSAGES) {
    if (pattern.test(raw)) return t(key);
  }
  console.error("[PinkBridge] unmapped error:", raw);
  return t("errors.generic");
}

// Exposed for the i18n check script.
export const DB_ERROR_KEYS = DB_MESSAGES.map(([, key]) => key);

// Pharmacist: side-effect monitoring for ONE assigned patient (shared view).
// Access: only an actively assigned pharmacist (checked in the view and by RLS).
// The pharmacist can add notes or recommendations; nothing here changes treatment.
import StaffSymptomsView from "@/components/sideEffects/StaffSymptomsView";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("sideEffects.doctor.metaTitle") };
}

export default async function PharmacistSymptomsPage({ params }) {
  const { id } = await params;
  return <StaffSymptomsView role="pharmacist" id={id} />;
}

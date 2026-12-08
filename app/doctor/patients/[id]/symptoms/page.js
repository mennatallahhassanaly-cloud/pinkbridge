// Doctor: side-effect monitoring for ONE assigned patient (shared view).
// Access: only an actively assigned doctor (checked in the view and by RLS).
import StaffSymptomsView from "@/components/sideEffects/StaffSymptomsView";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("sideEffects.doctor.metaTitle") };
}

export default async function DoctorSymptomsPage({ params }) {
  const { id } = await params;
  return <StaffSymptomsView role="doctor" id={id} />;
}

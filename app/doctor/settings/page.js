import { requireRole } from "@/lib/auth";
import SettingsPage from "@/components/SettingsPage";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("settings.metaTitle") };
}

export default async function DoctorSettings() {
  const { profile } = await requireRole("doctor");
  return <SettingsPage profile={profile} />;
}

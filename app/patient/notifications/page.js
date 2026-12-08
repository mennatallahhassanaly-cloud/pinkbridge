import { requireRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import NotificationsList from "@/components/NotificationsList";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("patient.notifications.metaTitle") };
}

export default async function PatientNotifications() {
  const { supabase, profile } = await requireRole("patient");
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("patient.notifications.title")} subtitle={t("patient.notifications.subtitle")} />
      <NotificationsList supabase={supabase} userId={profile.id} />
    </>
  );
}

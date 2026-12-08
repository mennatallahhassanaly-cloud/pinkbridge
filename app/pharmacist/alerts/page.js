import { requireRole } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import NotificationsList from "@/components/NotificationsList";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("pharmacist.alerts.metaTitle") };
}

export default async function PharmacistAlerts() {
  const { supabase, profile } = await requireRole("pharmacist");
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("pharmacist.alerts.title")} subtitle={t("pharmacist.alerts.subtitle")} />
      <NotificationsList supabase={supabase} userId={profile.id} />
    </>
  );
}

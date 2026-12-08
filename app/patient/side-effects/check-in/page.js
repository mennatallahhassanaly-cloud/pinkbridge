// Patient: short follow-up check-in, opened from a post-chemotherapy reminder
// (notification link /patient/side-effects/check-in). Same saving path,
// validation and safety guidance as the daily check-in; asks "how are you
// feeling" first and only the symptoms she taps.
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { Card, PageHeader } from "@/components/ui";
import CheckinForm from "@/components/sideEffects/CheckinForm";
import { NotSetUp } from "@/components/sideEffects/Notices";
import { todayISODate } from "@/lib/format";
import { isMissingTable } from "@/lib/sideEffects";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("sideEffects.quick.metaTitle") };
}

export default async function FollowupCheckinPage() {
  const { supabase, profile } = await requireRole("patient");
  const { t } = await getI18n();
  const today = todayISODate();
  const { data, error } = await supabase.from("chemo_sessions").select("id, session_number, session_date")
    .eq("patient_id", profile.id).lte("session_date", today).order("session_date", { ascending: false }).limit(1);

  const header = <PageHeader title={t("sideEffects.quick.title")} subtitle={t("sideEffects.quick.intro")} />;
  if (isMissingTable(error)) return (<>{header}<NotSetUp t={t} /></>);
  if (error) throw new Error("follow-up check-in load failed");

  return (
    <>
      {header}
      <div className="mx-auto max-w-2xl space-y-4">
        <Card>
          <CheckinForm sessions={data || []} today={today} mode="short" />
        </Card>
        <div className="flex flex-wrap gap-4 text-sm">
          <Link href="/patient/side-effects" className="font-medium text-brand-700 hover:underline">{t("sideEffects.quick.full")}</Link>
        </div>
      </div>
    </>
  );
}

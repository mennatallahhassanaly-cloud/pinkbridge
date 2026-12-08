import AppShell from "@/components/AppShell";
import SafetyBanner from "@/components/sideEffects/SafetyBanner";
import { requireRole } from "@/lib/auth";
import { unreadCount } from "@/lib/queries";
import { getI18n } from "@/lib/i18n/server";

export default async function PatientLayout({ children }) {
  const { supabase, profile } = await requireRole("patient");
  const [unread, { t }] = await Promise.all([unreadCount(supabase, profile.id), getI18n()]);
  return (
    <AppShell profile={profile} unread={unread}>
      {/* Persistent, not dismissible: shown whatever the app does or does not detect. */}
      <SafetyBanner t={t} />
      {children}
    </AppShell>
  );
}

import AppShell from "@/components/AppShell";
import { requireRole } from "@/lib/auth";
import { unreadCount } from "@/lib/queries";

export default async function PharmacistLayout({ children }) {
  const { supabase, profile } = await requireRole("pharmacist");
  const unread = await unreadCount(supabase, profile.id);
  return (
    <AppShell profile={profile} unread={unread}>
      {children}
    </AppShell>
  );
}

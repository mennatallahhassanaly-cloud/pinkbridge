// Layout used by all three roles: sidebar on desktop, bottom bar on phones.
// The sidebar sits on the start side (right in Arabic, left in English).
import Link from "next/link";
import Logo from "@/components/Logo";
import { SideNav, BottomNav } from "@/components/NavLinks";
import NotificationBell from "@/components/NotificationBell";
import EnableNotifications from "@/components/EnableNotifications";
import { Auto } from "@/components/Bidi";
import { LogOut, Settings } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";

const ALERTS_HREF = { doctor: "/doctor/alerts", pharmacist: "/pharmacist/alerts", patient: "/patient/notifications" };
export const SETTINGS_HREF = { doctor: "/doctor/settings", pharmacist: "/pharmacist/settings", patient: "/patient/profile" };

export default async function AppShell({ profile, unread, children }) {
  const { t } = await getI18n();
  const role = profile.role;
  const roleLabel = t(`common.roles.${role}`);
  return (
    <div className="min-h-dvh lg:flex">
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-e border-ink-200 bg-white p-4 lg:flex">
        <Logo className="px-2 py-1" />
        <div className="mt-6 flex-1">
          <SideNav role={role} />
        </div>
        <div className="rounded-xl bg-ink-50 p-3">
          <Auto as="p" className="block truncate text-sm font-medium text-ink-900">{profile.full_name}</Auto>
          <p className="text-xs text-ink-500">{roleLabel}</p>
          <div className="mt-2 flex items-center gap-3">
            <Link href={SETTINGS_HREF[role]} className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-600 hover:text-brand-700">
              <Settings size={14} /> {t("nav.settings")}
            </Link>
            <form action="/auth/signout" method="post">
              <button className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-600 hover:text-red-600">
                <LogOut size={14} className="rtl:-scale-x-100" /> {t("common.signOut")}
              </button>
            </form>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-ink-200 bg-white/90 px-4 py-2.5 backdrop-blur sm:px-6">
          <div className="lg:hidden">
            <Logo />
          </div>
          <p className="hidden text-sm text-ink-500 lg:block">
            {t("common.signedInAs", { name: profile.full_name, role: roleLabel })}
          </p>
          <div className="flex items-center gap-1">
            <EnableNotifications />
            <NotificationBell userId={profile.id} initialUnread={unread} href={ALERTS_HREF[role]} />
            <Link href={SETTINGS_HREF[role]} className="rounded-xl p-2 text-ink-600 hover:bg-ink-100 lg:hidden" aria-label={t("nav.settings")}>
              <Settings size={20} />
            </Link>
            <form action="/auth/signout" method="post" className="lg:hidden">
              <button className="rounded-xl p-2 text-ink-600 hover:bg-ink-100" aria-label={t("common.signOut")}>
                <LogOut size={20} className="rtl:-scale-x-100" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 sm:px-6 lg:pb-10">{children}</main>
      </div>
      <BottomNav role={role} />
    </div>
  );
}

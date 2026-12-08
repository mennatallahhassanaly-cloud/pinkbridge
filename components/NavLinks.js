"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Bell, Pill, CalendarClock, History, UserRound,
  ClipboardCheck, MessageSquareText, Ribbon, Sparkles,
} from "lucide-react";
import { useI18n } from "@/components/I18nProvider";

// Navigation for each role. Every item points to a screen that exists.
// `label` is a dictionary key (see lib/i18n/dictionaries).
export const NAV = {
  doctor: [
    { href: "/doctor", label: "nav.dashboard", icon: LayoutDashboard },
    { href: "/doctor/patients", label: "nav.myPatients", icon: Users },
    { href: "/doctor/alerts", label: "nav.alerts", icon: Bell },
  ],
  pharmacist: [
    { href: "/pharmacist", label: "nav.dashboard", icon: LayoutDashboard },
    { href: "/pharmacist/patients", label: "nav.patients", icon: Users },
    { href: "/pharmacist/prescriptions", label: "nav.prescriptions", icon: ClipboardCheck },
    { href: "/pharmacist/recommendations", label: "nav.recommendations", icon: MessageSquareText },
    { href: "/pharmacist/alerts", label: "nav.alerts", icon: Bell },
  ],
  patient: [
    { href: "/patient", label: "nav.today", icon: CalendarClock },
    { href: "/patient/medications", label: "nav.medications", icon: Pill },
    { href: "/patient/learn", label: "nav.learn", icon: Ribbon },
    { href: "/patient/assistant", label: "nav.assistant", icon: Sparkles },
    { href: "/patient/history", label: "nav.history", icon: History },
    { href: "/patient/notifications", label: "nav.alerts", icon: Bell },
    { href: "/patient/profile", label: "nav.profile", icon: UserRound },
  ],
};

function isActive(pathname, href, root) {
  if (href === root) return pathname === root;
  return pathname === href || pathname.startsWith(href + "/");
}

export function SideNav({ role }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const root = "/" + role;
  return (
    <nav className="flex flex-col gap-1">
      {NAV[role].map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href, root);
        return (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium ${
              active ? "bg-brand-50 text-brand-700" : "text-ink-600 hover:bg-ink-50"
            }`}
          >
            <Icon size={18} />
            {t(label)}
          </Link>
        );
      })}
    </nav>
  );
}

export function BottomNav({ role }) {
  const pathname = usePathname();
  const { t } = useI18n();
  const root = "/" + role;
  const items = NAV[role];
  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-ink-200 bg-white/95 backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-lg" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href, root);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
                active ? "text-brand-600" : "text-ink-500"
              }`}
            >
              <Icon size={20} />
              <span className="max-w-full truncate px-0.5">{t(label)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}


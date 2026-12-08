"use client";
// Live notification bell: listens to Supabase Realtime for new rows in
// "notifications" for this user, updates the counter, refreshes the page
// data, and shows a browser notification when permission was granted.
// The text is rendered in the reader's language (lib/notifications.js).
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useI18n } from "@/components/I18nProvider";
import { renderNotification } from "@/lib/notifications";

export default function NotificationBell({ userId, initialUnread, href }) {
  // The unread count comes from the server; router.refresh() below
  // re-renders the layout so the count includes the new notification.
  const unread = initialUnread;
  const [toast, setToast] = useState(null);
  const router = useRouter();
  const { t } = useI18n();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`notifications-${userId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `recipient_id=eq.${userId}` },
        (payload) => {
          const n = payload.new;
          const text = renderNotification(n, t);
          setToast({ ...n, ...text });
          router.refresh();
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            try {
              new Notification(text.title, { body: text.body || "", icon: "/icons/icon-192.png" });
            } catch {
              /* some mobile browsers only allow notifications from the service worker */
            }
          }
          setTimeout(() => setToast(null), 6000);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, router, t]);

  return (
    <>
      <Link href={href} className="relative rounded-xl p-2 text-ink-600 hover:bg-ink-100" aria-label={t("nav.notificationsAria", { count: unread })}>
        <Bell size={20} />
        {unread > 0 && (
          <span className="absolute -end-0.5 -top-0.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-[11px] font-semibold leading-5 text-white">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Link>
      {toast && (
        <Link
          href={toast.link || href}
          onClick={() => setToast(null)}
          className="fixed end-4 top-16 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-brand-200 bg-white p-4 shadow-lg"
        >
          <p className="text-sm font-semibold text-ink-900">{toast.title}</p>
          {toast.body && <p className="mt-1 text-sm text-ink-600">{toast.body}</p>}
        </Link>
      )}
    </>
  );
}

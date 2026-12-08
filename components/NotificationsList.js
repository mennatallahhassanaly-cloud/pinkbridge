import Link from "next/link";
import { Card, Badge, EmptyState, btn } from "@/components/ui";
import { markAllRead } from "@/app/actions/shared";
import { getI18n } from "@/lib/i18n/server";
import { renderNotification, displayCategory } from "@/lib/notifications";

const TONE = {
  dose_missed: "amber",
  adherence_alert: "red",
  plan_updated: "blue",
  prescription_review: "teal",
  recommendation: "teal",
  recommendation_response: "teal",
  assigned: "slate",
  info: "slate",
  // display-only categories for notices stored with type "info" (migration 006)
  triage_urgent: "red",
  triage_prompt: "amber",
  triage_keyword: "amber",
  symptom: "blue",
  triage_sign: "red",
  triage_incomplete: "amber",
  followup: "blue",
  followup_missed: "amber",
};

export default async function NotificationsList({ supabase, userId, title, limit = 50 }) {
  const { t, f } = await getI18n();
  const { data: items } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, is_read, created_at")
    .eq("recipient_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);

  const unread = (items || []).filter((n) => !n.is_read).length;

  return (
    <Card
      title={title || t("notifications.title")}
      action={
        unread > 0 && (
          <form action={markAllRead}>
            <button className={`${btn.secondary} px-3 py-1.5 text-xs`}>{t("notifications.markAllRead", { count: unread })}</button>
          </form>
        )
      }
    >
      {!items?.length ? (
        <EmptyState title={t("notifications.empty")} text={t("notifications.emptyText")} />
      ) : (
        <ul className="divide-y divide-ink-100">
          {items.map((n) => {
            const category = displayCategory(n);
            const type = TONE[category] ? category : "info";
            const text = renderNotification(n, t);
            const inner = (
              <div className="flex gap-3 py-3">
                <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.is_read ? "bg-transparent" : "bg-brand-500"}`} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={TONE[type]}>{t(`notifications.type.${type}`)}</Badge>
                    <span className="text-xs text-ink-500">{f.dateTime(n.created_at)}</span>
                  </div>
                  <p className={`mt-1 text-sm ${n.is_read ? "text-ink-700" : "font-semibold text-ink-900"}`}>{text.title}</p>
                  {text.body && <p className="mt-0.5 text-sm text-ink-600">{text.body}</p>}
                </div>
              </div>
            );
            return <li key={n.id}>{n.link ? <Link href={n.link} className="block hover:bg-ink-50">{inner}</Link> : inner}</li>;
          })}
        </ul>
      )}
    </Card>
  );
}

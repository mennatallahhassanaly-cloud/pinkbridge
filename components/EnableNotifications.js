"use client";
// Button that asks the browser for permission to show notifications.
// Hidden when not supported or when permission was already given/denied.
import { useSyncExternalStore } from "react";
import { BellRing } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";

const listeners = new Set();
const subscribe = (cb) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const getSnapshot = () => ("Notification" in window ? Notification.permission : "unsupported");
const getServerSnapshot = () => "unknown";

export default function EnableNotifications() {
  const permission = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { t } = useI18n();
  if (permission !== "default") return null;
  return (
    <button
      onClick={async () => {
        await Notification.requestPermission();
        listeners.forEach((cb) => cb());
      }}
      className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-medium text-brand-700 hover:bg-brand-50"
    >
      <BellRing size={16} />
      <span className="hidden sm:inline">{t("nav.enableAlerts")}</span>
    </button>
  );
}

// Breast cancer awareness: list of the 10 topics as short cards.
// General education only (see components/learn/LearnNotices.js). Patients only
// (enforced by app/patient/layout.js). Reads no patient data and writes nothing.
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { SeekCareNotice, DisclaimerNotice, ReviewNote } from "@/components/learn/LearnNotices";
import { TOPICS } from "@/lib/education/topics";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("learn.ui.metaTitle") };
}

export default async function LearnPage() {
  const { t, dict } = await getI18n();
  const content = dict.learn.topics;
  return (
    <>
      <PageHeader title={t("learn.ui.title")} subtitle={t("learn.ui.subtitle")} />
      <div className="space-y-5">
        <SeekCareNotice />

        <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map(({ id, slug, icon: Icon }, i) => (
            <li key={id}>
              <Link
                href={`/patient/learn/${slug}`}
                className="group flex h-full flex-col rounded-2xl border border-ink-200 bg-white p-4 shadow-sm transition hover:border-brand-200 hover:shadow focus-visible:outline-2 focus-visible:outline-brand-500 sm:p-5"
              >
                <div className="flex items-center gap-3">
                  <span className="rounded-xl bg-brand-50 p-2 text-brand-600">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="text-xs font-medium text-ink-500">{t("learn.ui.topicLabel", { number: i + 1 })}</span>
                </div>
                <h2 className="mt-3 text-base font-semibold text-ink-900">{content[id].title}</h2>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-ink-600">{content[id].summary}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-brand-600 group-hover:underline">
                  {t("learn.ui.read")}
                  <ArrowRight size={16} className="rtl:-scale-x-100" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ol>

        <DisclaimerNotice />
        <ReviewNote />
      </div>
    </>
  );
}

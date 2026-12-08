// Breast cancer awareness: one topic. Key points first, then expandable
// sections (native <details>, works without JavaScript), then the sources the
// topic was written from, with links to the original pages.
// General education only. Patients only (app/patient/layout.js). Reads no patient data.
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronDown, CheckCircle2, ExternalLink } from "lucide-react";
import { Card } from "@/components/ui";
import { Ltr } from "@/components/Bidi";
import { SeekCareNotice, DisclaimerNotice, ReviewNote } from "@/components/learn/LearnNotices";
import { TOPICS, topicBySlug } from "@/lib/education/topics";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata({ params }) {
  const { topic: slug } = await params;
  const { t, dict } = await getI18n();
  const topic = topicBySlug(slug);
  return { title: topic ? dict.learn.topics[topic.id].title : t("learn.ui.metaTitle") };
}

export default async function LearnTopicPage({ params }) {
  const { topic: slug } = await params;
  const topic = topicBySlug(slug);
  if (!topic) notFound();

  const { t, dict } = await getI18n();
  const content = dict.learn.topics[topic.id];
  const index = TOPICS.indexOf(topic);
  const prev = TOPICS[index - 1];
  const next = TOPICS[index + 1];
  const Icon = topic.icon;

  return (
    <article className="mx-auto max-w-3xl space-y-5">
      <Link href="/patient/learn" className="inline-flex items-center gap-1 text-sm font-medium text-ink-600 hover:text-brand-700">
        <ArrowLeft size={16} className="rtl:-scale-x-100" aria-hidden="true" />
        {t("learn.ui.back")}
      </Link>

      <header className="flex items-start gap-3">
        <span className="rounded-xl bg-brand-50 p-2.5 text-brand-600">
          <Icon size={24} aria-hidden="true" />
        </span>
        <div>
          <p className="text-xs font-medium text-ink-500">{t("learn.ui.topicLabel", { number: index + 1 })}</p>
          <h1 className="text-xl font-semibold text-ink-900 sm:text-2xl">{content.title}</h1>
          <p className="mt-1 text-sm leading-relaxed text-ink-600">{content.summary}</p>
        </div>
      </header>

      <Card title={t("learn.ui.keyPoints")}>
        <ul className="space-y-2">
          {content.keyPoints.map((point, i) => (
            <li key={i} className="flex gap-2 text-sm leading-relaxed text-ink-700">
              <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-accent-600" aria-hidden="true" />
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </Card>

      <section aria-label={t("learn.ui.moreDetails")} className="space-y-3">
        {content.sections.map((section, i) => (
          <details key={i} open={i === 0} className="group rounded-2xl border border-ink-200 bg-white shadow-sm">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 text-base font-semibold text-ink-900 sm:px-5 [&::-webkit-details-marker]:hidden">
              <span>{section.heading}</span>
              <ChevronDown size={18} className="shrink-0 text-ink-500 transition group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="space-y-3 border-t border-ink-100 px-4 pb-4 pt-3 sm:px-5">
              {section.body.map((paragraph, j) => (
                <p key={j} className="text-sm leading-relaxed text-ink-700">{paragraph}</p>
              ))}
              {section.list.length > 0 && (
                <ul className="list-disc space-y-2 ps-5 text-sm leading-relaxed text-ink-700 marker:text-brand-500">
                  {section.list.map((item, j) => (
                    <li key={j}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </details>
        ))}
      </section>

      <SeekCareNotice />

      <Card title={t("learn.ui.sources")}>
        <p className="text-sm text-ink-600">{t("learn.ui.sourcesIntro")}</p>
        <ul className="mt-3 space-y-2">
          {topic.sources.map((source) => (
            <li key={source.url} className="text-sm">
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-start gap-1.5 font-medium text-brand-600 hover:underline"
              >
                <ExternalLink size={14} className="mt-1 shrink-0" aria-hidden="true" />
                <Ltr>{source.title}</Ltr>
                <span className="sr-only">{t("learn.ui.opensInNewTab")}</span>
              </a>
              <p className="ps-5 text-xs text-ink-500">{t(`learn.orgs.${source.org}`)}</p>
            </li>
          ))}
        </ul>
      </Card>

      <DisclaimerNotice />

      <nav className="flex flex-wrap items-stretch justify-between gap-3">
        {prev ? (
          <Link href={`/patient/learn/${prev.slug}`} className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-ink-200 bg-white p-3 text-sm hover:border-brand-200">
            <ArrowLeft size={16} className="shrink-0 text-ink-500 rtl:-scale-x-100" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-xs text-ink-500">{t("learn.ui.previous")}</span>
              <span className="block truncate font-medium text-ink-800">{dict.learn.topics[prev.id].title}</span>
            </span>
          </Link>
        ) : <span className="flex-1" />}
        {next ? (
          <Link href={`/patient/learn/${next.slug}`} className="flex min-w-0 flex-1 items-center justify-end gap-2 rounded-xl border border-ink-200 bg-white p-3 text-end text-sm hover:border-brand-200">
            <span className="min-w-0">
              <span className="block text-xs text-ink-500">{t("learn.ui.next")}</span>
              <span className="block truncate font-medium text-ink-800">{dict.learn.topics[next.id].title}</span>
            </span>
            <ArrowRight size={16} className="shrink-0 text-ink-500 rtl:-scale-x-100" aria-hidden="true" />
          </Link>
        ) : <span className="flex-1" />}
      </nav>

      <ReviewNote />
    </article>
  );
}

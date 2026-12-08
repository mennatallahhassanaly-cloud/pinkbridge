"use client";
// Chat screen for the AI Care Assistant. Holds questions and answers only in
// this page's memory (nothing is saved). Calls the server action; never sees
// the API key or the model directly.
import { useState, useTransition } from "react";
import Link from "next/link";
import { Sparkles, Send, Siren, ShieldCheck, Info, ExternalLink, Trash2, BookOpen, Loader2 } from "lucide-react";
import { useI18n } from "@/components/I18nProvider";
import { askQuestion } from "@/app/patient/assistant/actions";

const EXAMPLE_KEYS = ["assistant.ui.examples.0", "assistant.ui.examples.1", "assistant.ui.examples.2", "assistant.ui.examples.3"];

function TopicLinks({ topics, t }) {
  if (!topics?.length) return null;
  return (
    <div className="mt-3 border-t border-ink-100 pt-3">
      <p className="text-xs font-semibold text-ink-500">{t("assistant.ui.sourcesTitle")}</p>
      <ul className="mt-1 flex flex-wrap gap-2">
        {topics.map((tp) => (
          <li key={tp.id}>
            <Link href={tp.href} className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 ring-1 ring-inset ring-brand-200 hover:underline">
              <BookOpen size={12} aria-hidden="true" />
              {tp.title}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function UrgentCard({ u, t }) {
  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <Siren size={20} className="mt-0.5 shrink-0 text-red-600" aria-hidden="true" />
        <div>
          <h3 className="font-semibold text-red-800">{u.title}</h3>
          <p className="text-sm text-red-900">{u.intro}</p>
        </div>
      </div>
      {u.crisis && <p className="rounded-xl bg-red-100 p-3 text-sm font-medium text-red-900">{u.crisis}</p>}
      <div className="rounded-xl bg-red-50 p-3 ring-1 ring-inset ring-red-200">
        <p className="text-sm font-semibold text-red-900">{u.emergencyHeading}</p>
        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm text-red-900">
          {u.emergency.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </div>
      <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-inset ring-amber-200">
        <p className="text-sm font-semibold text-amber-900">{u.careTeamHeading}</p>
        <ul className="mt-1 list-disc space-y-0.5 ps-5 text-sm text-amber-900">
          {u.careTeam.map((line) => <li key={line}>{line}</li>)}
        </ul>
      </div>
      <ul className="list-disc space-y-0.5 ps-5 text-sm text-slate-700">
        {u.notes.map((line) => <li key={line}>{line}</li>)}
      </ul>
      <p className="text-xs text-slate-500">{u.footer}</p>
      <div>
        <p className="text-xs font-semibold text-slate-500">{u.sourcesTitle}</p>
        <ul className="mt-1 space-y-0.5 text-xs">
          {u.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline">
                <ExternalLink size={12} aria-hidden="true" />
                <span dir="ltr">{s.org}: {s.title}</span>
                <span className="sr-only">{t("assistant.ui.opensInNewTab")}</span>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Reply({ item, t, maxChars }) {
  const r = item.reply;
  const dir = r.lang === "ar" ? "rtl" : "ltr";
  if (r.kind === "error") {
    return (
      <p role="alert" className="rounded-xl bg-slate-100 p-3 text-sm text-slate-700">
        {t(`assistant.ui.errors.${r.error}`, { max: maxChars })}
      </p>
    );
  }
  if (r.kind === "urgent") {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-4" lang={r.lang} dir={dir}>
        <p className="mb-3 inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
          <ShieldCheck size={12} aria-hidden="true" />
          {t("assistant.ui.urgentLabel")}
        </p>
        <UrgentCard u={r.urgent} t={t} />
      </div>
    );
  }
  const isAi = r.kind === "ai";
  return (
    <div className="rounded-2xl border border-ink-200 bg-white p-4 shadow-sm">
      <p className={`mb-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${isAi ? "bg-brand-50 text-brand-700" : "bg-ink-100 text-ink-600"}`}>
        {isAi ? <Sparkles size={12} aria-hidden="true" /> : <ShieldCheck size={12} aria-hidden="true" />}
        {isAi ? t("assistant.ui.aiAnswerLabel") : t("assistant.ui.fixedLabel")}
      </p>
      <div lang={r.lang} dir={dir} className="whitespace-pre-line text-sm leading-relaxed text-ink-800">{r.text}</div>
      {r.symptomReminder && (
        <p lang={r.lang} dir={dir} className="mt-3 rounded-xl bg-accent-50 p-3 text-sm text-accent-700 ring-1 ring-inset ring-accent-200">{r.symptomReminder}</p>
      )}
      <TopicLinks topics={r.topics} t={t} />
      {r.model && <p className="mt-2 text-[11px] text-ink-400">{t("assistant.ui.modelLabel", { model: r.model })}</p>}
    </div>
  );
}

export default function AssistantChat({ maxChars, configured }) {
  const { t } = useI18n();
  const [question, setQuestion] = useState("");
  const [items, setItems] = useState([]);
  const [pending, startTransition] = useTransition();

  function ask(text) {
    const q = text.trim();
    if (!q || pending) return;
    startTransition(async () => {
      let reply;
      try {
        reply = await askQuestion(q);
      } catch {
        reply = { kind: "error", error: "unavailable" };
      }
      setItems((prev) => [{ id: Date.now(), question: q, reply }, ...prev]);
      setQuestion("");
    });
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-ink-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 ring-1 ring-inset ring-brand-200">
            <Sparkles size={14} aria-hidden="true" />
            {t("assistant.ui.aiBadge")}
          </span>
        </div>
        {!configured && (
          <p role="status" className="mb-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
            {t("assistant.ui.errors.notConfigured")}
          </p>
        )}
        <div className="mb-3 rounded-xl bg-ink-50 p-3 ring-1 ring-inset ring-ink-200">
          <p className="text-sm font-semibold text-ink-800">{t("assistant.ui.privacyTitle")}</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">{t("assistant.ui.privacyText")}</p>
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
        >
          <label htmlFor="assistant-question" className="text-sm font-medium text-ink-700">
            {t("assistant.ui.questionLabel")}
          </label>
          <textarea
            id="assistant-question"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={maxChars}
            rows={3}
            dir="auto"
            placeholder={t("assistant.ui.placeholder")}
            className="mt-1 w-full rounded-xl border border-ink-300 p-3 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-200"
          />
          <div className="mt-1 flex items-center justify-between gap-3 text-xs text-ink-500">
            <span>{t("assistant.ui.privacyHint")}</span>
            <span dir="ltr" className="shrink-0">{t("assistant.ui.charCount", { count: question.length, max: maxChars })}</span>
          </div>
          <button
            type="submit"
            disabled={pending || !question.trim()}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {pending ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : <Send size={16} className="rtl:-scale-x-100" aria-hidden="true" />}
            {pending ? t("assistant.ui.sending") : t("assistant.ui.send")}
          </button>
        </form>

        <div className="mt-4">
          <p className="text-xs font-semibold text-ink-500">{t("assistant.ui.examplesTitle")}</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {EXAMPLE_KEYS.map((k) => (
              <li key={k}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => ask(t(k))}
                  className="rounded-full border border-ink-200 bg-ink-50 px-3 py-1 text-start text-xs text-ink-700 hover:border-brand-200 hover:bg-brand-50 disabled:opacity-50"
                >
                  {t(k)}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section aria-live="polite" className="space-y-4">
        {items.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink-300 p-6 text-center text-sm text-ink-500">{t("assistant.ui.empty")}</p>
        ) : (
          <>
            <div className="flex justify-end">
              <button type="button" onClick={() => setItems([])} className="inline-flex items-center gap-1 text-xs font-medium text-ink-500 hover:text-ink-700">
                <Trash2 size={14} aria-hidden="true" />
                {t("assistant.ui.clear")}
              </button>
            </div>
            {items.map((item) => (
              <article key={item.id} className="space-y-2">
                <div className="ms-auto max-w-[85%] rounded-2xl bg-ink-100 px-4 py-2 text-sm text-ink-800">
                  <p className="text-[11px] font-medium text-ink-500">{t("assistant.ui.youAsked")}</p>
                  <p dir="auto">{item.question}</p>
                </div>
                <Reply item={item} t={t} maxChars={maxChars} />
              </article>
            ))}
          </>
        )}
      </section>

      <section className="flex gap-3 rounded-2xl bg-amber-50 p-4 ring-1 ring-inset ring-amber-200">
        <Info size={20} className="mt-0.5 shrink-0 text-amber-700" aria-hidden="true" />
        <div>
          <h2 className="text-sm font-semibold text-amber-900">{t("assistant.ui.disclaimerTitle")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-amber-900">{t("assistant.ui.disclaimer")}</p>
          <p className="mt-2 text-sm leading-relaxed text-amber-900">{t("assistant.ui.emergencyNote")}</p>
          <p className="mt-2 text-xs text-amber-800">{t("assistant.ui.notSaved")}</p>
        </div>
      </section>
    </div>
  );
}

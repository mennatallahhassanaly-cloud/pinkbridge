// PinkBridge AI Care Assistant: patient asks a breast cancer question and gets
// an AI-generated answer grounded in the Awareness topics, or fixed guidance.
// Patients only (app/patient/layout.js). Reads no patient data; stores nothing.
import { PageHeader } from "@/components/ui";
import AssistantChat from "@/components/assistant/AssistantChat";
import { MAX_QUESTION_CHARS } from "@/lib/ai/config";
import { isConfigured } from "@/lib/ai/anthropic";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata() {
  const { t } = await getI18n();
  return { title: t("assistant.ui.metaTitle") };
}

export default async function AssistantPage() {
  const { t } = await getI18n();
  return (
    <>
      <PageHeader title={t("assistant.ui.title")} subtitle={t("assistant.ui.subtitle")} />
      <AssistantChat maxChars={MAX_QUESTION_CHARS} configured={isConfigured()} />
    </>
  );
}

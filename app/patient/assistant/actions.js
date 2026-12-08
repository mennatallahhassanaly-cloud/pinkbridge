"use server";
// Server action for the AI Care Assistant. Runs only on the server.
// Only a signed-in patient may call it (requireRole). The user ID is used only
// for the in-memory rate limit (hashed); it is never sent to the model.
// Nothing is written to the database.
import { requireRole } from "@/lib/auth";
import { askAssistant } from "@/lib/ai/assistant";

export async function askQuestion(question) {
  const { userId } = await requireRole("patient");
  if (typeof question !== "string") return { kind: "error", error: "empty" };
  return askAssistant(question, userId);
}

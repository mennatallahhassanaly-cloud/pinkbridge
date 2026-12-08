import "server-only";
// The only file that reads ANTHROPIC_API_KEY or talks to the Anthropic API.
// Plain fetch, no extra package. Server only (checked by npm run check:security).
// Never logs the key, the question or the answer.
import { ANTHROPIC_URL, ANTHROPIC_VERSION, MODEL_ID, MAX_OUTPUT_TOKENS, REQUEST_TIMEOUT_MS } from "./config.js";
import { ANSWER_SCHEMA, systemBlocks, userMessage } from "./prompt.js";

export function isConfigured() {
  return typeof process.env.ANTHROPIC_API_KEY === "string" && process.env.ANTHROPIC_API_KEY.trim().length > 20;
}

// Generic structured call used by the assistant and by symptom triage.
// Returns { ok: true, parsed, model, usage, refused } or { ok: false, error }.
// `fetchImpl` lets the offline tests replace the network call.
export async function requestStructured({ system, userContent, schema, logTag = "ai" }, { fetchImpl = fetch } = {}) {
  if (!isConfigured()) return { ok: false, error: "notConfigured" };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res;
  try {
    res = await fetchImpl(ANTHROPIC_URL, {
      method: "POST",
      signal: controller.signal,
      headers: {
        "content-type": "application/json",
        "x-api-key": process.env.ANTHROPIC_API_KEY.trim(),
        "anthropic-version": ANTHROPIC_VERSION,
      },
      body: JSON.stringify({
        model: MODEL_ID,
        max_tokens: MAX_OUTPUT_TOKENS,
        // Haiku 5.5: no temperature/top_p/top_k. Thinking off, low effort: short, fast, cheap.
        thinking: { type: "disabled" },
        output_config: {
          effort: "low",
          format: { type: "json_schema", schema },
        },
        system,
        messages: [{ role: "user", content: userContent }],
      }),
    });
  } catch (e) {
    clearTimeout(timer);
    return { ok: false, error: e?.name === "AbortError" ? "timeout" : "unavailable" };
  }
  clearTimeout(timer);

  if (!res.ok) {
    // Status code only: never the body (it could echo the request).
    console.error(`[${logTag}] model request failed with HTTP ${res.status}`);
    if (res.status === 429 || res.status === 529) return { ok: false, error: "busy" };
    return { ok: false, error: "unavailable" };
  }

  let data;
  try {
    data = await res.json();
  } catch {
    return { ok: false, error: "unavailable" };
  }
  const model = data?.model || MODEL_ID;
  if (data?.stop_reason === "refusal") return { ok: true, parsed: null, refused: true, model, usage: data?.usage };
  const text = (data?.content || []).filter((b) => b?.type === "text").map((b) => b.text).join("");
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = null; // callers validate and fall back
  }
  return { ok: true, parsed, model, usage: data?.usage };
}

// Assistant question. Returns { ok: true, parsed, model, usage } or { ok: false, error }.
export async function callModel(question, lang, { fetchImpl = fetch } = {}) {
  const r = await requestStructured(
    { system: systemBlocks(), userContent: userMessage(question, lang), schema: ANSWER_SCHEMA, logTag: "assistant" },
    { fetchImpl },
  );
  if (!r.ok) return r;
  if (r.refused) return { ok: true, parsed: { category: "off_topic" }, model: r.model, usage: r.usage };
  return { ok: true, parsed: r.parsed, model: r.model, usage: r.usage };
}

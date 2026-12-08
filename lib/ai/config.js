import "server-only";
// PinkBridge AI Care Assistant: fixed settings. Server only.
//
// The model ID is the exact Claude API ID published by Anthropic for
// Claude Haiku 5.5 (https://platform.claude.com/docs/en/models/haiku-5-5/overview).
// The API key is read only in lib/ai/anthropic.js, from the server
// environment. It is never sent to the browser.

export const MODEL_ID = "claude-haiku-5-5";
export const ANTHROPIC_URL = "https://api.anthropic.com/v1/messages";
export const ANTHROPIC_VERSION = "2023-06-01";

// One request = one question. No conversation history is sent or stored.
export const MAX_QUESTION_CHARS = 500;
export const MAX_ANSWER_CHARS = 1500; // longer model answers are cut off at a sentence end
export const MAX_OUTPUT_TOKENS = 1200;
export const REQUEST_TIMEOUT_MS = 25_000;

// Cost and abuse guards (kept in server memory; reset when the app restarts).
export const RATE_LIMIT_PER_USER = 10; // questions
export const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // per 10 minutes
export const DAILY_LIMIT_ALL_USERS = 300; // model calls per server day

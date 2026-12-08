import "server-only";
// Simple in-memory limits (enough for a single local or demo server; they
// reset when the app restarts). Stores only a hashed user key and timestamps,
// never questions.
import { createHash } from "node:crypto";
import { RATE_LIMIT_PER_USER, RATE_LIMIT_WINDOW_MS, DAILY_LIMIT_ALL_USERS } from "./config.js";

const perUser = new Map(); // hashed user id -> [timestamps]
let day = "";
let dayCount = 0;

const keyOf = (userId) => createHash("sha256").update(String(userId)).digest("hex").slice(0, 16);

// Call once per question that will reach the model. Returns true if allowed.
export function allowRequest(userId, now = Date.now()) {
  const today = new Date(now).toISOString().slice(0, 10);
  if (today !== day) {
    day = today;
    dayCount = 0;
  }
  if (dayCount >= DAILY_LIMIT_ALL_USERS) return false;

  const k = keyOf(userId);
  const recent = (perUser.get(k) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_PER_USER) {
    perUser.set(k, recent);
    return false;
  }
  recent.push(now);
  perUser.set(k, recent);
  dayCount++;
  return true;
}

export function _resetForTests() {
  perUser.clear();
  day = "";
  dayCount = 0;
}

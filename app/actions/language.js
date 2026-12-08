"use server";
// Saves the chosen interface language:
//   * on this device (cookie), and
//   * on the signed-in user's profile (restored at sign-in on any device).
// Users can only change their own language (RLS policy profiles_update_own
// + column grant from migration 005; the value is checked: 'ar' or 'en').
import { revalidatePath } from "next/cache";
import { isLocale } from "@/lib/i18n/config";
import { rememberLocale } from "@/lib/i18n/cookie";
import { createClient } from "@/lib/supabase/server";

export async function setLanguage(locale) {
  if (!isLocale(locale)) return { error: "invalid-locale" };
  await rememberLocale(locale);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (userId) {
    await supabase.from("profiles").update({ preferred_language: locale }).eq("id", userId);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

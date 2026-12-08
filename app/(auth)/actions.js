"use server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { friendlyError } from "@/lib/errors";
import { isLocale } from "@/lib/i18n/config";
import { rememberLocale } from "@/lib/i18n/cookie";

const HOME = { doctor: "/doctor", pharmacist: "/pharmacist", patient: "/patient" };

export async function login(prev, formData) {
  const { t, locale } = await getI18n();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");
  if (!email || !password) return { error: t("form.missingLogin") };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: t("form.wrongLogin") };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, preferred_language")
    .eq("id", data.user.id)
    .single();

  // Language: the account's saved choice wins (restored on any device);
  // if none is saved yet, save the language chosen on this device.
  if (isLocale(profile?.preferred_language)) {
    await rememberLocale(profile.preferred_language);
  } else {
    await supabase.from("profiles").update({ preferred_language: locale }).eq("id", data.user.id);
  }
  redirect(HOME[profile?.role] || "/");
}

// Self sign-up creates PATIENT accounts only.
// No role is sent: the database ignores any role in sign-up data anyway
// (migration 005 reads roles only from admin-set app_metadata), so even a
// hand-crafted request to Supabase cannot create a doctor or pharmacist.
export async function register(prev, formData) {
  const { t, locale } = await getI18n();
  const fullName = String(formData.get("full_name") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const password = String(formData.get("password") || "");

  if (fullName.length < 3) return { error: t("form.fullNameRequired") };
  if (!email.includes("@")) return { error: t("form.invalidEmail") };
  if (password.length < 8) return { error: t("form.passwordTooShort") };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        date_of_birth: formData.get("date_of_birth") || null,
        gender: formData.get("gender") || null,
        preferred_language: locale, // saved to the profile by the sign-up trigger
      },
    },
  });
  if (error) return { error: friendlyError(error, t) };

  // If e-mail confirmation is OFF in Supabase, the user is logged in now.
  if (data.session) redirect(HOME.patient);
  return { ok: t("auth.accountCreated") };
}

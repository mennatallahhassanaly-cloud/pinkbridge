import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// Returns { supabase, user, profile } for the logged-in user, or redirects to /login.
export async function getSession() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, role, full_name, email, phone")
    .eq("id", claims.sub)
    .single();
  if (!profile) redirect("/login");

  return { supabase, userId: claims.sub, profile };
}

// Same as getSession, but also checks the role (second safety layer after proxy.js).
export async function requireRole(role) {
  const session = await getSession();
  if (session.profile.role !== role) redirect("/" + session.profile.role);
  return session;
}

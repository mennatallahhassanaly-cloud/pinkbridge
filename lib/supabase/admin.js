import "server-only";
import { createClient } from "@supabase/supabase-js";

// Admin client with the SERVICE ROLE key. It bypasses Row Level Security,
// so it is used ONLY on the server and ONLY for one job in the web app:
// creating a PATIENT account when a doctor adds a new patient
// (app/doctor/actions.js, a "use server" file).
// - `import "server-only"` makes the build fail if any browser code imports it.
// - The key has no NEXT_PUBLIC_ prefix, so Next.js never sends it to the browser.
// - `npm run check:security` verifies both, and scans the built browser
//   bundles for the key name and for any "sb_secret_" value.
// Doctor and pharmacist accounts are NOT created here: only by an
// administrator with scripts/create-staff.mjs.
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set in .env.local");
  }
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, key, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

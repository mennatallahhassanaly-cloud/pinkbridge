import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";

const ROLE_HOME = { doctor: "/doctor", pharmacist: "/pharmacist", patient: "/patient" };
const PROTECTED = ["/doctor", "/pharmacist", "/patient"];

// Runs before every page: refreshes the login session cookie and
// keeps each role inside its own area (/doctor, /pharmacist, /patient).
export async function updateSession(request) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;
  const path = request.nextUrl.pathname;
  const area = PROTECTED.find((p) => path === p || path.startsWith(p + "/"));

  if (!user) {
    if (area) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", path);
      return NextResponse.redirect(url);
    }
    return response;
  }

  // Logged in: send users to their own area
  if (area || path === "/login" || path === "/register") {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.sub)
      .single();
    const home = ROLE_HOME[profile?.role];
    if (home && (path === "/login" || path === "/register" || area !== home)) {
      const url = request.nextUrl.clone();
      url.pathname = home;
      url.search = "";
      return NextResponse.redirect(url);
    }
  }
  return response;
}

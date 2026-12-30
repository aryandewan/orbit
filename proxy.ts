import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieOptions } from "@/lib/supabase/cookies";

/**
 * Keeps the session cookie fresh and sends signed-out people to the login
 * page. This is a convenience, not the security boundary: every page, action
 * and query checks the user again (features/auth/session.ts, and RLS).
 *
 * It also meets the invitations on public pages (`/signup?from=…`): someone
 * who is signed in goes on to their own setup, or to Home when that's done.
 */
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, key, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(items, headers) {
        for (const { name, value } of items) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of items) response.cookies.set(name, value, options);
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  const go = (to: URL) => {
    const redirect = NextResponse.redirect(to);
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    return redirect;
  };
  const { data } = await supabase.auth.getClaims();
  const { pathname, search } = request.nextUrl;
  if (pathname === "/signup") {
    return data?.claims && request.method === "GET" ? go(new URL("/onboarding", request.url)) : response;
  }
  if (data?.claims) return response;

  const login = new URL("/login", request.url);
  login.searchParams.set("next", `${pathname}${search}`);
  return go(login);
}

export const config = {
  matcher: ["/dashboard/:path*", "/onboarding/:path*", { source: "/signup", has: [{ type: "query", key: "from" }] }],
};

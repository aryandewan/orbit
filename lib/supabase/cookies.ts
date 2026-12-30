import type { CookieOptionsWithName } from "@supabase/ssr";

/**
 * Orbit has no Supabase client in the browser, so scripts never need the
 * session cookie and it can stay out of their reach.
 */
export const sessionCookieOptions: CookieOptionsWithName = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production" && !process.env.NEXT_PUBLIC_APP_URL?.startsWith("http://localhost"),
  path: "/",
};

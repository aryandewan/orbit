import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/config/env";
import { appUrl } from "@/config/site";
import { getLiveUser } from "@/features/auth/session";
import { graphFromEnv, isInstagramConfigured } from "@/features/integrations/instagram/credentials";
import { issueState, STATE_COOKIE, STATE_LIFETIME_SECONDS } from "@/features/integrations/instagram/oauth-state";
import { allow } from "@/lib/security/request";
import { sessionCookieOptions } from "@/lib/supabase/cookies";

/** Sends a signed-in creator to Meta's login page. */
export async function GET(request: NextRequest) {
  const user = await getLiveUser();
  if (!user) return NextResponse.redirect(appUrl("/login"));

  const returnTo = request.nextUrl.searchParams.get("from") === "settings" ? "settings" : "onboarding";
  const back = (result: string) => NextResponse.redirect(appUrl(`/onboarding/instagram?from=${returnTo}&result=${result}`));
  if (!isInstagramConfigured()) return back("unconfigured");
  if (!(await allow("connect", user.id))) return back("down");

  const { state, cookie } = issueState(user.id, returnTo, env("encryption").INTEGRATION_ENCRYPTION_KEY);
  (await cookies()).set(STATE_COOKIE, cookie, {
    ...sessionCookieOptions,
    path: "/api/integrations/instagram",
    maxAge: STATE_LIFETIME_SECONDS,
  });
  return NextResponse.redirect(graphFromEnv().loginUrl(state));
}

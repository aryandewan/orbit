import { cookies } from "next/headers";
import { after, NextResponse, type NextRequest } from "next/server";
import { env } from "@/config/env";
import { appUrl } from "@/config/site";
import { getLiveUser } from "@/features/auth/session";
import { completeConnection, type ConnectResult } from "@/features/integrations/instagram/connect";
import { graphFromEnv, isInstagramConfigured } from "@/features/integrations/instagram/credentials";
import { checkState, STATE_COOKIE } from "@/features/integrations/instagram/oauth-state";
import { runAndRefresh } from "@/features/integrations/instagram/run";
import { log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

/** Where Meta sends the creator back. The state cookie works exactly once. */
export async function GET(request: NextRequest) {
  const user = await getLiveUser();
  if (!user) return NextResponse.redirect(appUrl("/login"));
  if (!isInstagramConfigured()) {
    return NextResponse.redirect(appUrl("/onboarding/instagram?result=unconfigured"));
  }

  const store = await cookies();
  const query = request.nextUrl.searchParams;
  const checked = checkState(
    { cookie: store.get(STATE_COOKIE)?.value, state: query.get("state"), userId: user.id },
    env("encryption").INTEGRATION_ENCRYPTION_KEY,
  );
  store.delete({ name: STATE_COOKIE, path: "/api/integrations/instagram" });

  const from = checked.ok ? checked.returnTo : "onboarding";
  const back = (result: ConnectResult) =>
    NextResponse.redirect(appUrl(`/onboarding/instagram?from=${from}&result=${result}`));

  if (!checked.ok) {
    log("warn", "instagram.bad_state", { user: user.id });
    return back("expired");
  }
  if (query.has("error")) return back("cancelled");
  const code = query.get("code");
  if (!code || code.length > 2048) return back("cancelled");

  const outcome = await completeConnection({ admin: createAdminClient(), graph: graphFromEnv() }, user.id, code);
  if (outcome.result === "linked" && outcome.jobId) {
    const { jobId } = outcome;
    after(() => runAndRefresh(jobId));
  }
  return back(outcome.result);
}

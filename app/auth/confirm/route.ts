import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { appUrl } from "@/config/site";
import { allowReset, askedHere } from "@/features/auth/email-links";
import { getUser } from "@/features/auth/session";
import { errorName, log } from "@/lib/log";
import { createPublicClient } from "@/lib/supabase/public";
import { createSessionClient } from "@/lib/supabase/server";

const querySchema = z.object({
  token_hash: z.string().min(10).max(300),
  type: z.enum(["email", "recovery", "email_change"]),
});

const go = (path: string) => NextResponse.redirect(appUrl(path));

/**
 * Where the links in Orbit's emails land. The link is checked without touching
 * this browser's session. Only the browser that asked for it gets signed in;
 * see features/auth/email-links.ts.
 */
export async function GET(request: NextRequest) {
  const query = querySchema.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!query.success) return go("/login?problem=link");
  const { type } = query.data;
  const here = await getUser();

  const visitor = createPublicClient();
  const { data, error } = await visitor.auth.verifyOtp(query.data);
  // Changing an email takes two links, one to each address. The first one
  // succeeds without giving a session.
  if (!error && !data.user && type === "email_change") {
    return go(here ? "/dashboard/settings?email=half" : "/login?done=email-half");
  }
  if (error || !data.user || !data.session) {
    log("info", "auth.confirm_failed", { type, code: errorName(error) });
    return go("/login?problem=link");
  }

  const { user, session } = data;
  const mine = type === "email" ? await askedHere({ signUp: user.id }) : type === "email_change" && here?.id === user.id;
  if (mine) {
    const supabase = await createSessionClient();
    const { error: failed } = await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
    if (!failed) return go(type === "email" ? "/onboarding" : "/dashboard/settings?email=changed");
    log("warn", "auth.confirm_session", { type, code: errorName(failed) });
  }

  await visitor.auth.signOut({ scope: "local" });
  if (type === "recovery") {
    await allowReset(user.id, user.email ?? "");
    return go("/reset-password");
  }
  return go(type === "email" ? "/login?done=confirmed" : "/login?done=email");
}

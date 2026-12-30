import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/config/site";
import { rememberSource } from "@/features/growth/attribution";
import { readSource } from "@/features/growth/source";
import { errorName, log } from "@/lib/log";
import { safeNextPath } from "@/lib/security/redirects";
import { createSessionClient } from "@/lib/supabase/server";

/** Finishes Google sign-in. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSessionClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Counts only when this just made a new account.
      await rememberSource(data.user.id, readSource(request.nextUrl.searchParams));
      return NextResponse.redirect(appUrl(safeNextPath(request.nextUrl.searchParams.get("next"))));
    }
    log("info", "auth.google_callback", { code: errorName(error) });
  }
  return NextResponse.redirect(appUrl("/login?problem=google"));
}

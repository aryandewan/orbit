import { NextResponse, type NextRequest } from "next/server";
import { appUrl } from "@/config/site";
import { errorName, log } from "@/lib/log";
import { safeNextPath } from "@/lib/security/redirects";
import { createSessionClient } from "@/lib/supabase/server";

/** Finishes Google sign-in. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await createSessionClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(appUrl(safeNextPath(request.nextUrl.searchParams.get("next"))));
    }
    log("info", "auth.google_callback", { code: errorName(error) });
  }
  return NextResponse.redirect(appUrl("/login?problem=google"));
}

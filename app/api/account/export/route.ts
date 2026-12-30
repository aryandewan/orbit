import { collectData } from "@/features/account/export";
import { getLiveUser } from "@/features/auth/session";
import { errorName, log } from "@/lib/log";
import { allow, TOO_MANY } from "@/lib/security/request";
import { createSessionClient } from "@/lib/supabase/server";

const headers = { "Cache-Control": "private, no-store" };

/** "Download your data": one JSON file with the signed-in creator's own rows. */
export async function GET() {
  const user = await getLiveUser();
  if (!user) return new Response("Sign in first.", { status: 401, headers });
  if (!(await allow("export", user.id))) return new Response(TOO_MANY, { status: 429, headers });
  try {
    const data = await collectData(await createSessionClient(), { userId: user.id, email: user.email });
    return new Response(JSON.stringify(data, null, 2), {
      headers: { ...headers, "Content-Type": "application/json; charset=utf-8", "Content-Disposition": 'attachment; filename="orbit-data.json"' },
    });
  } catch (error) {
    log("error", "account.export_failed", { code: errorName(error) });
    return new Response("Orbit couldn't put the file together. Try again in a moment.", { status: 500, headers });
  }
}

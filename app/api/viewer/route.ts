import { getUser } from "@/features/auth/session";
import { VISITOR, type Viewer } from "@/features/growth/viewer";
import { errorName, log } from "@/lib/log";
import { createSessionClient } from "@/lib/supabase/server";

/**
 * Tells a public page who is signed in here, so Orbit doesn't invite someone
 * who already has a page. The answer is only ever about the person asking, and
 * it's the visitor's answer whenever anything is unclear.
 */
export async function GET() {
  return Response.json(await whoIsHere(), { headers: { "Cache-Control": "private, no-store" } });
}

async function whoIsHere(): Promise<Viewer> {
  const user = await getUser();
  if (!user) return VISITOR;
  const db = await createSessionClient();
  const { data, error } = await db
    .from("profiles")
    .select("username, onboarding_completed_at, published_profiles(is_live), connected_accounts(status)")
    .eq("id", user.id)
    .maybeSingle();
  if (error) log("warn", "growth.viewer_unread", { code: errorName(error) });
  if (!data) return VISITOR;
  const { username } = data;
  if (!username || !data.onboarding_completed_at) return { state: "half", username };
  const connected = data.connected_accounts.some((account) => account.status !== "disconnected");
  return { state: connected ? "page" : "noig", username, live: data.published_profiles?.is_live === true };
}

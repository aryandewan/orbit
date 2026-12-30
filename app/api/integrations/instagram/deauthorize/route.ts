import { deauthorizeMetaUser, readMetaCallback } from "@/features/integrations/instagram/meta-callbacks";
import { errorName, log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

/** Meta calls this when someone removes Orbit from their account. */
export async function POST(request: Request) {
  const callback = await readMetaCallback(request);
  if (!callback) return Response.json({ error: "invalid_request" }, { status: 400 });
  try {
    await deauthorizeMetaUser(createAdminClient(), callback.userId);
    return Response.json({ ok: true });
  } catch (error) {
    log("error", "meta.deauthorize_failed", { code: errorName(error) });
    return Response.json({ error: "try_again" }, { status: 500 });
  }
}

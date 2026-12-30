import { appUrl } from "@/config/site";
import { deleteMetaUserData, readMetaCallback } from "@/features/integrations/instagram/meta-callbacks";
import { refreshPublicPages } from "@/features/integrations/instagram/run";
import { errorName, log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Meta's data deletion callback. Meta requires `url` and `confirmation_code`:
 * https://developers.facebook.com/docs/apps/delete-data
 */
export async function POST(request: Request) {
  const callback = await readMetaCallback(request);
  if (!callback) return Response.json({ error: "invalid_request" }, { status: 400 });
  try {
    const { code, profileIds } = await deleteMetaUserData(createAdminClient(), callback.userId);
    await Promise.all(profileIds.map(refreshPublicPages));
    return Response.json({ url: appUrl(`/data-deletion/${code}`), confirmation_code: code });
  } catch (error) {
    log("error", "meta.deletion_failed", { code: errorName(error) });
    return Response.json({ error: "try_again" }, { status: 500 });
  }
}

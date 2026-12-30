import "server-only";
import { errorName, log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "page-images";
const DAY = 86_400_000;

/**
 * Deletes pictures that are on neither the draft nor the live page. Anything
 * from the last day stays, because an open editor may be about to save it.
 */
export async function removeUnusedPictures(userId: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const [files, draft, widgets, published] = await Promise.all([
      admin.storage.from(BUCKET).list(userId, { limit: 1000 }),
      admin.from("profile_drafts").select("avatar_path, appearance").eq("profile_id", userId).single(),
      admin.from("widgets").select("config").eq("profile_id", userId),
      admin.from("published_profiles").select("document").eq("profile_id", userId).maybeSingle(),
    ]);
    const error = files.error ?? draft.error ?? widgets.error ?? published.error;
    if (error) throw error;

    // Searching the stored JSON for the name can only keep too much, never
    // delete something that is still in use.
    const inUse = JSON.stringify([draft.data, widgets.data, published.data]);
    const unused = (files.data ?? [])
      .filter((file) => file.created_at && Date.now() - Date.parse(file.created_at) > DAY && !inUse.includes(file.name))
      .map((file) => `${userId}/${file.name}`);
    if (unused.length > 0) await admin.storage.from(BUCKET).remove(unused);
  } catch (error) {
    log("warn", "picture.cleanup_failed", { code: errorName(error) });
  }
}

/** More than a full page needs, twice: once for the draft, once for the live page. */
const MOST_PICTURES = 250;

/** Keeps one account from filling the storage. Tidies up before saying no. */
export async function hasRoomForPicture(userId: string): Promise<boolean> {
  const count = async () => {
    const { data, error } = await createAdminClient().storage.from(BUCKET).list(userId, { limit: MOST_PICTURES });
    if (error) log("warn", "picture.count_failed", { code: errorName(error) });
    return data?.length ?? 0;
  };
  if ((await count()) < MOST_PICTURES) return true;
  await removeUnusedPictures(userId);
  return (await count()) < MOST_PICTURES;
}

/** For account deletion. The database cascade doesn't reach stored files. */
export async function removeAllPictures(userId: string): Promise<void> {
  const bucket = createAdminClient().storage.from(BUCKET);
  for (;;) {
    const { data, error } = await bucket.list(userId, { limit: 1000 });
    if (error) throw error;
    if (!data || data.length === 0) return;
    const removed = await bucket.remove(data.map((file) => `${userId}/${file.name}`));
    if (removed.error) throw removed.error;
  }
}

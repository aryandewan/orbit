import "server-only";
import { loadOwnSource } from "@/features/growth/attribution";
import { fetchAll } from "@/lib/supabase/fetch-all";
import type { createSessionClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

/**
 * Everything Orbit holds about one creator, in words they can read. It runs
 * as them, so it can only contain their own rows. The Instagram token isn't
 * readable this way and isn't included.
 */
export async function collectData(db: Db, account: { userId: string; email: string }) {
  const [profile, settings, draft, live, widgets, instagram, journeys, reels, cameFrom] = await Promise.all([
    db.from("profiles").select("username, created_at").eq("id", account.userId).maybeSingle(),
    db.from("profile_settings").select("search_indexing").maybeSingle(),
    db.from("profile_drafts").select("display_name, bio, avatar_path, appearance, updated_at").maybeSingle(),
    db.from("published_profiles").select("document, is_live, published_at").maybeSingle(),
    db.from("widgets").select("id, type, position, config, layout, is_visible, journey_id").order("position"),
    db.from("connected_accounts").select("username, status, connected_at, last_synced_at, sync_enabled, auto_add_episodes, suggest_journeys"),
    db.from("journeys").select("id, title, slug, visibility, auto_add, created_at"),
    fetchAll((from, to) =>
      db
        .from("media_items")
        .select("id, caption, permalink, published_at, is_hidden, journey_media(journey_id, status, episode_number, episode_label, decided_by)")
        .order("published_at")
        .order("id")
        .range(from, to),
    ),
    loadOwnSource(db),
  ]);
  const error = [profile, settings, draft, live, widgets, instagram, journeys].find((part) => part.error)?.error;
  if (error) throw new Error("Could not collect the data", { cause: error });
  return {
    about: "Everything Orbit keeps about your account. Pictures are listed by path and can be opened from your page.",
    account: { email: account.email, address: profile.data?.username, joined: profile.data?.created_at, cameFrom, ...settings.data },
    draft: { ...draft.data, widgets: widgets.data },
    livePage: live.data,
    instagram: instagram.data,
    journeys: journeys.data,
    reels,
  };
}

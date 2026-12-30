import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";
import { toShowcase } from "@/features/journeys/showcase";
import type { JourneyShowcase } from "@/features/widgets/journey-preview";
import { readWidgets } from "@/features/widgets/schemas";
import { createPublicClient } from "@/lib/supabase/public";
import type { createSessionClient } from "@/lib/supabase/server";
import { pageTag } from "./cache-tags";
import { appearanceSchema, readPublished, type Appearance, type PageContent } from "./document";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

export type PageState = {
  revision: number;
  content: PageContent;
  published: { isLive: boolean; revision: number; publishedAt: string } | null;
};

/** The creator's working copy. Row level security limits it to their own. */
export async function loadPage(db: Db, userId: string): Promise<PageState> {
  const [draft, widgets, published] = await Promise.all([
    db.from("profile_drafts").select("*").eq("profile_id", userId).single(),
    db.from("widgets").select("id, type, layout, is_visible, config, journey_id").eq("profile_id", userId).order("position"),
    db.from("published_profiles").select("is_live, draft_revision, published_at").eq("profile_id", userId).maybeSingle(),
  ]);
  const error = draft.error ?? widgets.error ?? published.error;
  if (error || !draft.data) throw new Error("Could not load the page", { cause: error });

  return {
    revision: draft.data.revision,
    content: {
      displayName: draft.data.display_name,
      bio: draft.data.bio,
      avatarPath: draft.data.avatar_path,
      appearance: appearanceSchema.catch({ look: "plain", picture: null }).parse(draft.data.appearance),
      widgets: readWidgets(
        (widgets.data ?? []).map((row) => ({
          id: row.id,
          type: row.type,
          layout: row.layout,
          isVisible: row.is_visible,
          config: row.config,
          journeyId: row.journey_id,
        })),
      ),
    },
    published: published.data && {
      isLive: published.data.is_live,
      revision: published.data.draft_revision,
      publishedAt: published.data.published_at,
    },
  };
}

const rawEpisode = z.object({
  id: z.string(),
  sourceId: z.string(),
  label: z.string().nullable(),
  number: z.number().nullable(),
  caption: z.string().nullable(),
  permalink: z.string(),
  coverUrl: z.string().nullable(),
  publishedAt: z.string(),
});
const rawJourney = z.object({ id: z.string(), title: z.string(), slug: z.string(), episodes: z.array(rawEpisode) });

const publicProfile = z.object({
  username: z.string(),
  document: z.unknown(),
  publishedAt: z.string(),
  searchIndexing: z.boolean(),
  journeys: z.array(rawJourney),
});

export type PublicProfile = {
  username: string;
  content: PageContent;
  journeys: Record<string, JourneyShowcase>;
  publishedAt: string;
  searchIndexing: boolean;
};

/**
 * A page as visitors see it. Kept for a minute and thrown away early whenever
 * the creator publishes, changes a journey, or a sync finds something new.
 */
export async function getPublicProfile(username: string): Promise<PublicProfile | null> {
  "use cache";
  cacheTag(pageTag(username));
  cacheLife({ stale: 30, revalidate: 60, expire: 600 });

  const { data, error } = await createPublicClient().rpc("get_public_profile", { p_username: username });
  if (error) throw new Error("Could not load the page", { cause: error });
  if (!data) return null;
  const parsed = publicProfile.parse(data);
  const content = readPublished(parsed.document);
  if (!content) return null;
  return {
    username: parsed.username,
    content,
    journeys: Object.fromEntries(parsed.journeys.map((journey) => [journey.id, toShowcase(journey)])),
    publishedAt: parsed.publishedAt,
    searchIndexing: parsed.searchIndexing,
  };
}

const publicJourney = rawJourney.extend({
  visibility: z.enum(["public", "link"]),
  username: z.string(),
  displayName: z.string().nullable(),
  avatarPath: z.string().nullable(),
  appearance: z.unknown(),
  searchIndexing: z.boolean(),
  instagramUsername: z.string(),
});

export type PublicJourney = JourneyShowcase & {
  visibility: "public" | "link";
  username: string;
  displayName: string;
  avatarPath: string | null;
  appearance: Appearance;
  searchIndexing: boolean;
  instagramUsername: string;
};

/** Null means "no such journey" and "not yours to see" alike. */
export async function getPublicJourney(username: string, slug: string): Promise<PublicJourney | null> {
  "use cache";
  cacheTag(pageTag(username));
  cacheLife({ stale: 30, revalidate: 60, expire: 600 });

  const { data, error } = await createPublicClient().rpc("get_public_journey", { p_username: username, p_slug: slug });
  if (error) throw new Error("Could not load the journey", { cause: error });
  if (!data) return null;
  const parsed = publicJourney.parse(data);
  return {
    ...toShowcase(parsed),
    visibility: parsed.visibility,
    username: parsed.username,
    displayName: parsed.displayName ?? parsed.username,
    avatarPath: parsed.avatarPath,
    appearance: appearanceSchema.catch({ look: "plain", picture: null }).parse(parsed.appearance),
    searchIndexing: parsed.searchIndexing,
    instagramUsername: parsed.instagramUsername,
  };
}

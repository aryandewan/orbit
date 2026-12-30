import "server-only";
import type { JourneyShowcase } from "@/features/widgets/journey-preview";
import { fetchAll } from "@/lib/supabase/fetch-all";
import type { createSessionClient } from "@/lib/supabase/server";
import { signatureSchema } from "./detection/signature";
import { captionLine } from "./episode-title";
import { explainReel, explainSeries, readReasons } from "./reasons";
import { toEpisodes, toShowcase, type RawEpisode } from "./showcase";

type Db = Awaited<ReturnType<typeof createSessionClient>>;
export type Visibility = "private" | "link" | "public";

export type OwnJourney = JourneyShowcase & {
  visibility: Visibility;
  autoAdd: boolean;
  /** Reels waiting for a yes or no. */
  waiting: number;
  updatedAt: string;
};

/**
 * The creator's journeys with the episodes visitors would get. Reads run as
 * the creator, so row level security keeps other people's out.
 */
export async function loadJourneys(db: Db): Promise<OwnJourney[]> {
  const [journeys, links] = await Promise.all([
    db.from("journeys").select("id, title, slug, visibility, auto_add, updated_at").order("created_at", { ascending: false }),
    fetchAll((from, to) =>
      db
        .from("journey_media")
        .select(
          "journey_id, media_id, status, episode_label, episode_number, media_items!inner(id, provider_media_id, caption, permalink, thumbnail_url, published_at, is_hidden, import_status)",
        )
        .in("status", ["included", "suggested"])
        .order("journey_id")
        .order("media_id")
        .range(from, to),
    ),
  ]);
  if (journeys.error) throw new Error("Could not load journeys", { cause: journeys.error });

  const episodes = new Map<string, RawEpisode[]>();
  const waiting = new Map<string, number>();
  for (const link of links) {
    const media = link.media_items;
    if (media.is_hidden || media.import_status !== "imported") continue;
    if (link.status === "suggested") {
      waiting.set(link.journey_id, (waiting.get(link.journey_id) ?? 0) + 1);
      continue;
    }
    const list = episodes.get(link.journey_id) ?? [];
    list.push({
      id: media.id,
      sourceId: media.provider_media_id,
      label: link.episode_label,
      number: link.episode_number,
      caption: media.caption,
      permalink: media.permalink,
      coverUrl: media.thumbnail_url,
      publishedAt: media.published_at,
    });
    episodes.set(link.journey_id, list);
  }
  return journeys.data.map((row) => ({
    ...toShowcase({ id: row.id, title: row.title, slug: row.slug, episodes: episodes.get(row.id) ?? [] }),
    visibility: row.visibility as Visibility,
    autoAdd: row.auto_add,
    waiting: waiting.get(row.id) ?? 0,
    updatedAt: row.updated_at,
  }));
}


export type SuggestedReel = {
  id: string;
  name: string | null;
  line: string;
  coverUrl: string | null;
  publishedAt: string;
  sure: boolean;
  why: string;
};
export type Suggestion = { id: string; title: string; reasons: string[]; reels: SuggestedReel[] };

/** Series Orbit noticed and the creator hasn't answered yet. */
export async function loadSuggestions(db: Db, only?: string): Promise<Suggestion[]> {
  let query = db.from("journey_candidates").select("id, title, reasons, confidence").eq("status", "open");
  if (only) query = query.eq("id", only);
  const candidates = await query.order("confidence", { ascending: false }).order("created_at");
  if (candidates.error) throw new Error("Could not load suggestions", { cause: candidates.error });
  if (candidates.data.length === 0) return [];

  const rows = await fetchAll((from, to) =>
    db
      .from("journey_candidate_media")
      .select(
        "candidate_id, media_id, bucket, reasons, episode_label, episode_number, media_items!inner(id, provider_media_id, caption, permalink, thumbnail_url, published_at, is_hidden, import_status)",
      )
      .in("candidate_id", candidates.data.map((candidate) => candidate.id))
      .order("candidate_id")
      .order("media_id")
      .range(from, to),
  );
  return candidates.data.flatMap((candidate) => {
    const own = rows.filter(
      (row) => row.candidate_id === candidate.id && !row.media_items.is_hidden && row.media_items.import_status === "imported",
    );
    if (own.length === 0) return [];
    const extras = new Map(own.map((row) => [row.media_id, { sure: row.bucket === "strong", why: explainReel(readReasons(row.reasons)) }]));
    const reels = toEpisodes(
      own.map((row) => ({
        id: row.media_id,
        sourceId: row.media_items.provider_media_id,
        label: row.episode_label,
        number: row.episode_number,
        caption: row.media_items.caption,
        permalink: row.media_items.permalink,
        coverUrl: row.media_items.thumbnail_url,
        publishedAt: row.media_items.published_at,
      })),
    ).map(({ id, name, line, coverUrl, publishedAt }) => ({ id, name, line, coverUrl, publishedAt, ...(extras.get(id) as { sure: boolean; why: string }) }));
    return { id: candidate.id, title: candidate.title, reasons: explainSeries(readReasons(candidate.reasons)), reels };
  });
}

export type DetailReel = {
  id: string;
  name: string | null;
  number: number | null;
  line: string;
  coverUrl: string | null;
  permalink: string;
  publishedAt: string;
  hidden: boolean;
  why: string;
};
export type JourneyDetail = OwnJourney & { signals: string[]; reels: DetailReel[]; asking: DetailReel[] };

/** One journey with everything its creator can change, hidden Reels included. */
export async function loadJourney(db: Db, id: string): Promise<JourneyDetail | null> {
  const [journey, links] = await Promise.all([
    db.from("journeys").select("id, title, slug, visibility, auto_add, updated_at, signature").eq("id", id).maybeSingle(),
    fetchAll((from, to) =>
      db
        .from("journey_media")
        .select(
          "media_id, status, reasons, episode_label, episode_number, media_items!inner(id, provider_media_id, caption, permalink, thumbnail_url, published_at, is_hidden, import_status)",
        )
        .eq("journey_id", id)
        .in("status", ["included", "suggested"])
        .order("media_id")
        .range(from, to),
    ),
  ]);
  if (journey.error) throw new Error("Could not load the journey", { cause: journey.error });
  if (!journey.data) return null;
  const { title, slug } = journey.data;

  const present = links.filter((link) => link.media_items.import_status === "imported");
  const extras = new Map(present.map((link) => [link.media_id, { hidden: link.media_items.is_hidden, why: explainReel(readReasons(link.reasons)) }]));
  const pick = (status: "included" | "suggested") =>
    toEpisodes(
      present
        .filter((link) => link.status === status && (status === "included" || !link.media_items.is_hidden))
        .map((link) => ({
          id: link.media_id,
          sourceId: link.media_items.provider_media_id,
          label: link.episode_label,
          number: link.episode_number,
          caption: link.media_items.caption,
          permalink: link.media_items.permalink,
          coverUrl: link.media_items.thumbnail_url,
          publishedAt: link.media_items.published_at,
        })),
      title,
    );
  const detail = (episode: ReturnType<typeof pick>[number]): DetailReel => ({ ...episode, ...(extras.get(episode.id) ?? { hidden: false, why: "" }) });
  const episodes = pick("included");
  const asking = pick("suggested").map(detail);

  const signature = signatureSchema.safeParse(journey.data.signature);
  const signals = signature.success
    ? [
        ...(signature.data.label ? [`${signature.data.label} and a number`] : []),
        ...(signature.data.words.length > 0 ? [`“${signature.data.words.join(" ")}”`] : []),
        // Other hashtags only support a match, so naming them would mislead.
        ...(signature.data.words.length === 0 ? signature.data.tags.map((tag) => `#${tag}`) : []),
      ]
    : [];
  return {
    id,
    title,
    slug,
    visibility: journey.data.visibility as Visibility,
    autoAdd: journey.data.auto_add,
    updatedAt: journey.data.updated_at,
    waiting: asking.length,
    episodes: episodes.filter((episode) => !extras.get(episode.id)?.hidden),
    signals,
    reels: episodes.map(detail),
    asking,
  };
}

export type LibraryReel = {
  id: string;
  line: string;
  coverUrl: string | null;
  publishedAt: string;
  hidden: boolean;
  journey: { id: string; title: string } | null;
};

/** Every imported Reel, newest first. */
export async function loadLibrary(db: Db, limit?: number): Promise<LibraryReel[]> {
  const page = (from: number, to: number) =>
    db
      .from("media_items")
      .select("id, caption, thumbnail_url, published_at, is_hidden, journey_media(status, journeys(id, title))")
      .eq("import_status", "imported")
      .order("published_at", { ascending: false })
      .order("id")
      .range(from, to);
  let rows;
  if (limit) {
    const { data, error } = await page(0, limit - 1);
    if (error) throw new Error("Could not load Reels", { cause: error });
    rows = data;
  } else rows = await fetchAll(page);
  return rows.map((row) => ({
    id: row.id,
    line: captionLine(row.caption, 60),
    coverUrl: row.thumbnail_url,
    publishedAt: row.published_at,
    hidden: row.is_hidden,
    journey: row.journey_media.find((link) => link.status === "included")?.journeys ?? null,
  }));
}

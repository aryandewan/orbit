import { findMarkers } from "./detection/text";
import { captionLine, episodeName, withoutHeading } from "./episode-title";
import { orderEpisodes } from "./ordering";
import type { Episode, JourneyShowcase } from "@/features/widgets/journey-preview";

/** One Reel in a journey, as the database hands it over. */
export type RawEpisode = {
  id: string;
  sourceId: string;
  label: string | null;
  number: number | null;
  caption: string | null;
  permalink: string;
  coverUrl: string | null;
  publishedAt: string;
};

const isLast = ({ caption, number }: RawEpisode) =>
  number !== null && findMarkers(caption ?? "").some((marker) => marker.number === number && marker.total === number);

export function toEpisodes(rows: readonly RawEpisode[], title = ""): Episode[] {
  return orderEpisodes(rows).map((row) => ({
    id: row.id,
    name: episodeName(row.label, row.number),
    number: row.number,
    line: withoutHeading(captionLine(row.caption), title, row.label, row.number),
    coverUrl: row.coverUrl,
    permalink: row.permalink,
    publishedAt: row.publishedAt,
    ...(isLast(row) ? { ends: true } : {}),
  }));
}

export function toShowcase(journey: { id: string; title: string; slug: string; episodes: readonly RawEpisode[] }): JourneyShowcase {
  return { id: journey.id, title: journey.title, slug: journey.slug, episodes: toEpisodes(journey.episodes, journey.title) };
}

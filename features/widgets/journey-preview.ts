import type { JourneyStyle } from "./schemas";

export type Episode = {
  id: string;
  /** "Day 14", or null when the caption has no number. */
  name: string | null;
  number: number | null;
  /** The caption, cut down to one line. */
  line: string;
  coverUrl: string | null;
  permalink: string;
  publishedAt: string;
  /** The caption says so itself: "Day 30 of 30". */
  ends?: boolean;
};

export type JourneyShowcase = { id: string; title: string; slug: string; episodes: Episode[] };

/** Which episodes a widget shows, in the order they are read. */
export function pickEpisodes(
  episodes: readonly Episode[],
  { style, count, fromStart }: { style: JourneyStyle; count: number; fromStart: boolean },
): Episode[] {
  const wanted = style === "latest" ? 1 : style === "fan" ? 4 : style === "strip" ? Math.min(count, 4) : count;
  if (fromStart) return episodes.slice(0, wanted);
  const latest = episodes.slice(-wanted);
  // A list reads top to bottom, so the newest comes first. The rest read left
  // to right, so the newest comes last.
  return style === "list" ? latest.reverse() : latest;
}

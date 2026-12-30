import { matchReel, risingAnchors } from "./match";
import type { Anchor, DetectableReel, ReelMatch, SeriesSignature } from "./types";

export type JourneyForMatching = {
  id: string;
  signature: SeriesSignature;
  autoAdd: boolean;
  anchors: Anchor[];
  /** Reels the creator already ruled on, or that are already waiting here. */
  settled: ReadonlySet<string>;
};

export type Assignment = {
  journeyId: string;
  mediaId: string;
  status: "included" | "suggested";
  match: ReelMatch;
};

/** Two journeys this close together is a question for the creator. */
const CLEAR_LEAD = 0.1;

/**
 * Places new Reels into journeys the creator has confirmed. `reels` must not
 * contain anything that is already an episode somewhere.
 */
export function assignToJourneys(reels: DetectableReel[], journeys: JourneyForMatching[]): Assignment[] {
  const added = new Map<string, Anchor[]>();
  const known = new Map(journeys.map((journey) => [journey.id, risingAnchors(journey.anchors)]));
  const ordered = [...reels].sort(
    (a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt) || a.sourceId.localeCompare(b.sourceId),
  );

  return ordered.flatMap((reel): Assignment[] => {
    const ranked = journeys
      .filter((journey) => !journey.settled.has(reel.id))
      .map((journey) => ({
        journey,
        match: matchReel(reel, journey.signature, [...(known.get(journey.id) ?? []), ...(added.get(journey.id) ?? [])]),
      }))
      .filter(({ match }) => match.verdict !== "unrelated")
      .sort((a, b) => b.match.confidence - a.match.confidence || a.journey.id.localeCompare(b.journey.id));

    const [first, second] = ranked;
    if (!first) return [];
    const clear = !second || first.match.confidence - second.match.confidence >= CLEAR_LEAD;
    const certain = first.match.verdict === "strong" && clear && first.journey.autoAdd;
    if (certain) {
      const anchors = added.get(first.journey.id) ?? [];
      anchors.push({ publishedAt: reel.publishedAt, number: first.match.marker?.number ?? null });
      added.set(first.journey.id, anchors);
    }
    return [
      {
        journeyId: first.journey.id,
        mediaId: reel.id,
        status: certain ? "included" : "suggested",
        match: first.match,
      },
    ];
  });
}

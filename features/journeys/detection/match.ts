import { extractHashtags, findMarkers, findName } from "./text";
import type { Anchor, DetectableReel, Marker, Reason, ReelMatch, SeriesSignature, Verdict } from "./types";

/**
 * How sure Orbit is that one Reel belongs to one series.
 *
 * Each signal adds a fixed amount, and the thresholds are set so that no
 * single signal is enough on its own: not a hashtag, not "Day 1", not the
 * name mentioned in passing. Being strong takes two that agree, or a series
 * without numbers whose captions open with the same words.
 */
export const STRONG = 0.75;
export const UNSURE = 0.3;

const WEIGHT = {
  nameOpens: 0.55,
  nameInTitle: 0.55,
  nameInBody: 0.35,
  nameAlmost: 0.4,
  nameTag: 0.4,
  /** Extra for a series that has no numbers and always opens the same way. */
  opensUnnumbered: 0.25,
  label: 0.2,
  numberFits: 0.2,
  numberOutOfPlace: -0.15,
  total: 0.1,
  sharedTag: 0.15,
} as const;

const DAY = 86_400_000;

/** The marker that belongs to this series. A series without numbers has none. */
export function markerFor(caption: string | null, label: SeriesSignature["label"]): Marker | null {
  const match = label ? findMarkers(caption ?? "").find((marker) => marker.label === label) : undefined;
  return match ? { label: match.label, number: match.number, total: match.total } : null;
}

/** Does this number sit where its date says it should? */
export function numberFits(number: number, publishedAt: string, anchors: Anchor[]): boolean | null {
  const time = Date.parse(publishedAt);
  let before: { time: number; number: number } | null = null;
  let after: { time: number; number: number } | null = null;
  for (const anchor of anchors) {
    if (anchor.number === null) continue;
    const at = Date.parse(anchor.publishedAt);
    if (at <= time && (!before || at > before.time)) before = { time: at, number: anchor.number };
    if (at > time && (!after || at < after.time)) after = { time: at, number: anchor.number };
  }
  if (!before && !after) return null;
  if (before && number < before.number) return false;
  if (after && number > after.number) return false;
  // Past the newest episode, allow gaps but not wild jumps.
  if (before && !after) {
    const room = Math.max(30, ((time - before.time) / DAY) * 4);
    return number - before.number <= room ? true : null;
  }
  return true;
}

/**
 * The longest run of episodes whose numbers rise with time. One throwback or
 * typo then stands out by itself instead of casting doubt on its neighbours.
 */
export function risingAnchors<T extends Anchor>(anchors: readonly T[]): T[] {
  const numbered = anchors
    .filter((anchor) => anchor.number !== null)
    .sort((a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt));
  const tails: number[] = [];
  const previous: number[] = [];
  numbered.forEach((anchor, index) => {
    let low = 0;
    let high = tails.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if ((numbered[tails[middle]].number as number) <= (anchor.number as number)) low = middle + 1;
      else high = middle;
    }
    previous[index] = low > 0 ? tails[low - 1] : -1;
    tails[low] = index;
  });
  const rising: T[] = [];
  for (let at = tails[tails.length - 1] ?? -1; at >= 0; at = previous[at]) rising.push(numbered[at]);
  return rising.reverse();
}

export function verdictFor(confidence: number): Verdict {
  if (confidence >= STRONG) return "strong";
  return confidence >= UNSURE ? "unsure" : "unrelated";
}

/** `anchors` are the other known episodes of the series, never this Reel. */
export function matchReel(reel: DetectableReel, series: SeriesSignature, anchors: Anchor[]): ReelMatch {
  const caption = reel.caption ?? "";
  const reasons: Reason[] = [];
  let score = 0;
  let related = false;

  const place = findName(caption, series);
  const tags = extractHashtags(caption);
  const nameTagged = series.key !== "" && tags.includes(series.key);
  if (place === "opening" || place === "title") {
    score += place === "opening" ? WEIGHT.nameOpens : WEIGHT.nameInTitle;
    reasons.push({ code: place === "opening" ? "name_opens_caption" : "name_in_caption" });
  } else if (place === "body") {
    score += Math.max(WEIGHT.nameInBody, nameTagged ? WEIGHT.nameTag : 0);
    reasons.push({ code: "name_in_caption" });
  } else if (place === "almost") {
    score += WEIGHT.nameAlmost;
    reasons.push({ code: "name_almost" });
  } else if (nameTagged) {
    score += WEIGHT.nameTag;
    reasons.push({ code: "name_in_hashtag" });
  }
  related = reasons.length > 0;

  const marker = markerFor(caption, series.label);
  if (series.label) {
    if (marker) {
      score += WEIGHT.label;
      related = true;
      const fits = numberFits(marker.number, reel.publishedAt, anchors);
      if (fits === true) {
        score += WEIGHT.numberFits;
        reasons.push({ code: "number_fits", label: marker.label, number: marker.number });
      } else if (fits === false) {
        score += WEIGHT.numberOutOfPlace;
        reasons.push({ code: "number_out_of_place", label: marker.label, number: marker.number });
      }
      if (series.total !== null && marker.total === series.total) {
        score += WEIGHT.total;
        reasons.push({ code: "same_total", total: series.total });
      }
    } else if (related) {
      reasons.push({ code: "no_number" });
    }
  } else if (place === "opening") {
    score += WEIGHT.opensUnnumbered;
  }

  const shared = series.tags.find((tag) => tag !== series.key && tags.includes(tag));
  if (shared) {
    score += WEIGHT.sharedTag;
    reasons.push({ code: "shared_hashtag", tag: shared });
  }

  const confidence = Math.round(Math.min(1, Math.max(0, score)) * 1000) / 1000;
  return { confidence, verdict: verdictFor(confidence), reasons, marker };
}

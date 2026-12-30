import { matchReel, markerFor, risingAnchors } from "./match";
import {
  extractHashtags,
  findMarkers,
  isReachTag,
  pickTitle,
  rawHashtags,
  splitTag,
  squash,
  titlePhrases,
  type FoundMarker,
} from "./text";
import type { DetectableReel, DetectedSeries, EpisodeLabel, Reason, SeriesSignature } from "./types";

/** The fewest Reels Orbit will call a series. */
export const MIN_SERIES = 3;
/** Numbers with no name need more proof. */
const MIN_NUMBERS_ONLY = 4;
const MIN_ORDER = 0.7;
const MIN_FOCUS = 0.6;
const DAY = 86_400_000;

type Prepared = DetectableReel & {
  time: number;
  tags: string[];
  markers: FoundMarker[];
  phrases: Map<string, { words: string[]; raw: string; opens: boolean }>;
};

type Name = { key: string; words: string[]; reels: Prepared[]; opens: number; titled: number };

type Candidate = {
  name: Name;
  label: EpisodeLabel | null;
  members: Prepared[];
  order: number;
  score: number;
};

const byDate = (a: Prepared, b: Prepared) => a.time - b.time || a.sourceId.localeCompare(b.sourceId);

function prepare(reel: DetectableReel): Prepared {
  const caption = reel.caption ?? "";
  return {
    ...reel,
    time: Date.parse(reel.publishedAt),
    tags: extractHashtags(caption),
    markers: findMarkers(caption),
    phrases: new Map(titlePhrases(caption).map(({ key, ...rest }) => [key, rest])),
  };
}

/** Every name that at least three Reels share, from title lines and hashtags. */
function collectNames(reels: Prepared[]): Name[] {
  const names = new Map<string, Name>();
  for (const reel of reels) {
    const keys = new Set([...reel.phrases.keys(), ...reel.tags.filter((tag) => tag.length >= 5 && !isReachTag(tag))]);
    for (const key of keys) {
      // "#day12" is an episode marker, not a name.
      if (/^(?:day|week|ep|episode|part|pt)\d+/.test(key)) continue;
      const phrase = reel.phrases.get(key);
      const name = names.get(key) ?? { key, words: [], reels: [], opens: 0, titled: 0 };
      if (phrase) {
        name.words = phrase.words;
        name.titled += 1;
        if (phrase.opens) name.opens += 1;
      }
      name.reels.push(reel);
      names.set(key, name);
    }
  }
  return [...names.values()].filter((name) => name.reels.length >= MIN_SERIES);
}

function commonLabel(reels: Prepared[], includeWeak: boolean): EpisodeLabel | null {
  const counts = new Map<EpisodeLabel, number>();
  for (const reel of reels) {
    const labels = new Set(reel.markers.filter((m) => includeWeak || !m.weak).map((m) => m.label));
    for (const label of labels) counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const best = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best && best[1] >= MIN_SERIES ? best[0] : null;
}

/** How often numbers go up as time goes on, and how many are repeats. */
export function readNumbers(numbers: number[]): { order: number; repeats: number } {
  if (numbers.length < 2) return { order: 0, repeats: 0 };
  let rising = 0;
  for (let i = 1; i < numbers.length; i += 1) if (numbers[i] >= numbers[i - 1]) rising += 1;
  return {
    order: rising / (numbers.length - 1),
    repeats: 1 - new Set(numbers).size / numbers.length,
  };
}

function numberOf(reel: Prepared, label: EpisodeLabel): number | null {
  return reel.markers.find((marker) => marker.label === label)?.number ?? null;
}

function evaluate(name: Name, available: Set<string>): Candidate | null {
  const reels = name.reels.filter((reel) => available.has(reel.id)).sort(byDate);
  if (reels.length < MIN_SERIES) return null;
  // Longer names say more, so they win when they cover the same Reels.
  const detail = 1 + 0.15 * (Math.min(5, Math.max(1, name.words.length)) - 1);

  const label = commonLabel(reels, true);
  if (label) {
    const members = reels.filter((reel) => numberOf(reel, label) !== null);
    const { order, repeats } = readNumbers(members.map((reel) => numberOf(reel, label) as number));
    // A name also used on lots of unrelated Reels is a topic, not a series.
    const focus = members.length / reels.length;
    if (members.length >= MIN_SERIES && order >= MIN_ORDER && focus >= MIN_FOCUS) {
      return { name, label, members, order, score: members.length * detail * (1 - repeats) ** 2 };
    }
  }

  // Without numbers, only captions that open with the same words count.
  const opening = reels.filter((reel) => reel.phrases.get(name.key)?.opens);
  const contentWords = name.words.filter((word) => word.length > 2).length;
  if (opening.length >= MIN_SERIES && contentWords >= 2) {
    return { name, label: null, members: opening, order: 0, score: opening.length * detail * 0.8 };
  }
  return null;
}

function distinctiveTags(members: Prepared[], everyone: Prepared[], key: string): string[] {
  const count = (reels: Prepared[]) => {
    const totals = new Map<string, number>();
    for (const reel of reels) for (const tag of reel.tags) totals.set(tag, (totals.get(tag) ?? 0) + 1);
    return totals;
  };
  const inside = count(members);
  const overall = count(everyone);
  return [...inside]
    .filter(([tag, n]) => tag !== key && !isReachTag(tag) && !/^(?:day|week|ep|episode|part)\d*/.test(tag)
      && n / members.length >= 0.6 && n / (overall.get(tag) ?? n) >= MIN_FOCUS)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5)
    .map(([tag]) => tag);
}

function commonTotal(members: Prepared[], label: EpisodeLabel | null): number | null {
  if (!label) return null;
  const counts = new Map<number, number>();
  for (const reel of members) {
    const total = reel.markers.find((marker) => marker.label === label)?.total;
    if (total) counts.set(total, (counts.get(total) ?? 0) + 1);
  }
  const best = [...counts].sort((a, b) => b[1] - a[1])[0];
  return best && best[1] / members.length >= 0.5 ? best[0] : null;
}

function rhythm(members: Prepared[]): number | null {
  if (members.length < 4) return null;
  const gaps = members.slice(1).map((reel, i) => (reel.time - members[i].time) / DAY).sort((a, b) => a - b);
  const median = gaps[Math.floor(gaps.length / 2)];
  const close = gaps.filter((gap) => Math.abs(gap - median) <= Math.max(1, median * 0.35)).length;
  return median >= 0.5 && close / gaps.length >= 0.7 ? Math.max(1, Math.round(median)) : null;
}

function titleOf(candidate: Candidate): string {
  const { key } = candidate.name;
  const written = candidate.members.flatMap((reel) => reel.phrases.get(key)?.raw ?? []);
  if (written.length > 0) return pickTitle(written);
  const tags = candidate.members.flatMap((reel) =>
    rawHashtags(reel.caption ?? "").filter((tag) => squash(tag) === key).map(splitTag),
  );
  return pickTitle(tags);
}

function describe(candidate: Candidate, title: string): Reason[] {
  const reasons: Reason[] = [];
  const { label, members, name } = candidate;
  if (label) {
    const numbers = members.map((reel) => numberOf(reel, label) as number);
    reasons.push({
      code: "numbers_in_order",
      label,
      from: Math.min(...numbers),
      to: Math.max(...numbers),
      count: members.length,
    });
  }
  reasons.push({
    code: !label && name.opens >= MIN_SERIES ? "same_opening" : "same_name",
    name: title,
    count: members.length,
  });
  const days = rhythm(members);
  if (days !== null) reasons.push({ code: "steady_rhythm", days });
  return reasons;
}

/** Sorts every Reel into the series, using the core members as fixed points. */
function gather(
  signature: SeriesSignature,
  core: Prepared[],
  pool: Prepared[],
): DetectedSeries["reels"] {
  const anchors = risingAnchors(
    core.map((reel) => ({
      id: reel.id,
      publishedAt: reel.publishedAt,
      number: signature.label ? numberOf(reel, signature.label) : null,
    })),
  );
  return pool.flatMap((reel) => {
    const match = matchReel(reel, signature, anchors.filter((anchor) => anchor.id !== reel.id));
    return match.verdict === "unrelated" ? [] : [{ ...match, verdict: match.verdict, id: reel.id }];
  });
}

/**
 * Finds series in a set of Reels. Pass only Reels that aren't already in a
 * journey. The result doesn't depend on the order they are passed in.
 */
export function detectSeries(input: DetectableReel[]): DetectedSeries[] {
  const reels = input.map(prepare).filter((reel) => !Number.isNaN(reel.time)).sort(byDate);
  const names = collectNames(reels);
  const available = new Set(reels.map((reel) => reel.id));
  const found: Array<{ candidate: Candidate; signature: SeriesSignature; title: string }> = [];

  for (;;) {
    let best: Candidate | null = null;
    for (const name of names) {
      const candidate = evaluate(name, available);
      if (!candidate) continue;
      if (
        !best ||
        candidate.score > best.score ||
        (candidate.score === best.score && candidate.name.key < best.name.key)
      ) {
        best = candidate;
      }
    }
    if (!best) break;
    for (const reel of best.members) available.delete(reel.id);
    found.push({
      candidate: best,
      title: titleOf(best),
      signature: {
        version: 1,
        key: best.name.key,
        words: best.name.words.length > 0 ? best.name.words : [best.name.key],
        label: best.label,
        total: commonTotal(best.members, best.label),
        tags: distinctiveTags(best.members, reels, best.name.key),
      },
    });
  }

  // Each leftover Reel goes to the one series it fits best.
  const claimed = new Map<string, { series: number; confidence: number }>();
  const gathered = found.map(({ signature, candidate }, index) => {
    const own = new Set(candidate.members.map((reel) => reel.id));
    const pool = reels.filter((reel) => own.has(reel.id) || available.has(reel.id));
    const matches = gather(signature, candidate.members, pool);
    for (const match of matches) {
      const holder = claimed.get(match.id);
      if (!holder || match.confidence > holder.confidence) {
        claimed.set(match.id, { series: index, confidence: match.confidence });
      }
    }
    return matches;
  });

  const series = found.map(({ candidate, signature, title }, index): DetectedSeries => {
    const matches = gathered[index].filter((match) => claimed.get(match.id)?.series === index);
    const strong = matches.filter((match) => match.verdict === "strong");
    const mean = strong.reduce((sum, match) => sum + match.confidence, 0) / Math.max(1, strong.length);
    return {
      signature,
      title,
      confidence: Math.round(mean * 1000) / 1000,
      reasons: describe(candidate, title),
      reels: matches,
    };
  });

  const settled = series.filter(
    (item) => item.reels.filter((reel) => reel.verdict === "strong").length >= MIN_SERIES && item.title,
  );
  const used = new Set(settled.flatMap((item) => item.reels.map((reel) => reel.id)));
  const numbersOnly = detectNumbersOnly(reels.filter((reel) => !used.has(reel.id)));
  return numbersOnly ? [...settled, numbersOnly] : settled;
}

/**
 * "Day 1, Day 2, Day 3, Day 4" with no name in common. It could be a series,
 * so Orbit asks, but it never treats any of these Reels as certain.
 */
function detectNumbersOnly(reels: Prepared[]): DetectedSeries | null {
  const label = commonLabel(reels, false);
  if (!label) return null;
  const members = reels.filter((reel) => reel.markers.some((marker) => !marker.weak && marker.label === label));
  const numbers = members.map((reel) => numberOf(reel, label) as number);
  const { order, repeats } = readNumbers(numbers);
  if (members.length < MIN_NUMBERS_ONLY || order < 0.9 || repeats > 0) return null;

  const signature: SeriesSignature = {
    version: 1,
    key: "",
    words: [],
    label,
    total: commonTotal(members, label),
    tags: distinctiveTags(members, reels, ""),
  };
  return {
    signature: { ...signature, key: `numbers:${label.toLowerCase()}` },
    title: `${label === "No." ? "Number" : label} by ${label === "No." ? "number" : label.toLowerCase()}`,
    confidence: 0.4,
    reasons: [
      { code: "only_numbers", label },
      { code: "numbers_in_order", label, from: Math.min(...numbers), to: Math.max(...numbers), count: members.length },
    ],
    reels: members.map((reel) => ({
      id: reel.id,
      confidence: 0.4,
      verdict: "unsure" as const,
      reasons: [{ code: "number_fits", label, number: numberOf(reel, label) as number }],
      marker: markerFor(reel.caption, label),
    })),
  };
}

import type { EpisodeLabel, Marker } from "./types";

/**
 * Reading captions. Everything here is plain string work: no models, no
 * network, and the same input always gives the same output.
 */

const HASHTAG = /[#＃]([\p{L}\p{M}\p{N}_]{1,100})/gu;
const URL_OR_MENTION = /(?:https?:\/\/\S+|www\.\S+|@[\w.]+)/giu;

/** Lower case, one form per letter, Latin accents removed. Other scripts keep their marks. */
export function fold(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC")
    .toLowerCase();
}

/** Letters and digits only, so "Road to Radiant" and "#RoadToRadiant" compare equal. */
export function squash(text: string): string {
  return fold(text).replace(/[^\p{L}\p{M}\p{N}]/gu, "");
}

/** Hashtags in the order they appear, folded, without "#" and without repeats. */
export function extractHashtags(caption: string): string[] {
  const tags = new Set<string>();
  for (const match of caption.normalize("NFKC").matchAll(HASHTAG)) {
    const tag = squash(match[1]);
    if (tag) tags.add(tag);
  }
  return [...tags];
}

/** Hashtags as written, for turning "#RoadToRadiant" into a title. */
export function rawHashtags(caption: string): string[] {
  return [...caption.normalize("NFKC").matchAll(HASHTAG)].map((match) => match[1]);
}

const NUMBER_WORDS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20,
};

const LABELS: Record<string, EpisodeLabel> = {
  day: "Day",
  week: "Week", wk: "Week",
  month: "Month",
  episode: "Episode", ep: "Episode", eps: "Episode",
  part: "Part", pt: "Part",
  chapter: "Chapter", ch: "Chapter",
  volume: "Volume", vol: "Volume",
  lesson: "Lesson",
  session: "Session",
  attempt: "Attempt",
};

const LABEL_WORDS = Object.keys(LABELS).sort((a, b) => b.length - a.length).join("|");
const NUMBER = `\\d{1,5}|${Object.keys(NUMBER_WORDS).join("|")}`;
const UNITS = "days?|weeks?|months?|episodes?|parts?|hours?|hrs?|minutes?|mins?|k\\b|km|kg|lbs?|reps?";

/**
 * "Day 14", "DAY-14/100", "ep. 3", "Part two", "#Day14", "week 5 of 12".
 * In "Day 5 of 100 days of code" the 100 belongs to the name, not the total.
 */
const MARKER = new RegExp(
  `(?<![\\p{L}\\p{N}])(${LABEL_WORDS})[\\s.:#_\\-–—]*(?:no\\.?\\s*)?(${NUMBER})(?![\\d]|[.,]\\d)` +
    `(?:\\s*(?:/|of|out\\s+of)\\s*(\\d{1,5})(?!\\d)(?!\\s*(?:${UNITS})))?(?![\\p{L}])`,
  "gu",
);
/** "14/100" or "No. 14" on its own. Weak, because it could be a date or a price. */
const BARE_FRACTION = /(?<![\p{L}\p{N}/.])(\d{1,4})\s*\/\s*(\d{2,4})(?![\p{L}\p{N}/])/gu;
const BARE_NUMBER = /(?<![\p{L}\p{N}])(?:no\.|#)\s*(\d{1,4})(?![\p{L}\p{N}_])/gu;

export type FoundMarker = Marker & { weak: boolean };

function toNumber(value: string): number {
  return NUMBER_WORDS[value] ?? Number.parseInt(value, 10);
}

/** Every episode marker in a caption, strongest first, then by position. */
export function findMarkers(caption: string): FoundMarker[] {
  const text = fold(caption.normalize("NFKC"));
  const strong = [...text.matchAll(MARKER)].map(
    (match): FoundMarker => ({
      label: LABELS[match[1]],
      number: toNumber(match[2]),
      total: match[3] ? Number.parseInt(match[3], 10) : null,
      weak: false,
    }),
  );
  if (strong.length > 0) return strong;
  const fractions = [...text.matchAll(BARE_FRACTION)]
    .map((match) => ({ number: Number(match[1]), total: Number(match[2]) }))
    .filter(({ number, total }) => number <= total)
    .map(({ number, total }): FoundMarker => ({ label: "No.", number, total, weak: true }));
  if (fractions.length > 0) return fractions;
  return [...text.matchAll(BARE_NUMBER)].map(
    (match): FoundMarker => ({ label: "No.", number: Number(match[1]), total: null, weak: true }),
  );
}

/** Words that can sit inside a name but never start or end one. */
const FUNCTION_WORDS = new Set(
  ("a an and are as at be but by for from had has have he her him his how i if im in into is it its ive me my " +
    "of on or our she so that the their them then there these they this those to was we were what when where " +
    "which who why will with you your youre dont do does did not no just like got get can vs via per").split(" "),
);
/** The only words allowed in front of a name that "opens" a caption. */
const ARTICLES = new Set(["a", "an", "the", "my", "our"]);
/** Phrases everyone uses. Repeating them doesn't make a series. */
const EVERYDAY_PHRASES = new Set(
  ("linkinbio waitforit followformore watchtillend watchtilltheend watchuntiltheend turnonnotifications " +
    "commentbelow savethis savethisforlater sharethis tagafriend tagsomeone doubletap newvideo newreel " +
    "newpost fullvideo outnow goodmorning goodnight happynewyear merrychristmas happybirthday letmeknow " +
    "whatdoyouthink thankyou staytuned moresoon povyoure tellmewhy nobodytalksabout thingsnobodytells").split(" "),
);
/** Hashtags used for reach. They say nothing about which series a Reel is in. */
const REACH_TAGS = new Set(
  ("reels reel reelsinstagram instareels instagramreels reelitfeelit reelsvideo reelsindia fyp foryou foryoupage " +
    "fypage explore explorepage exploremore viral viralreels viralvideo viralvideos viralpost trending " +
    "trendingreels trendingnow trend instagram insta instagood instadaily instamood love like likeforlike " +
    "likes follow followme follow4follow comment share funny comedy memes meme lol humor humour relatable " +
    "motivation inspiration mindset life lifestyle vlog dailyvlog minivlog vlogger creator contentcreator " +
    "video videos photography photooftheday picoftheday music dance art food foodie travel fitness gym " +
    "workout fashion style beauty tech coding programming gaming gamer games day days challenge new").split(" "),
);

export const isReachTag = (tag: string) => REACH_TAGS.has(tag);

type Word = { folded: string; raw: string };

function toWords(text: string): Word[] {
  return text
    .replace(/(\p{L})['’](\p{L})/gu, "$1$2")
    .split(/[^\p{L}\p{M}\p{N}]+/u)
    .filter(Boolean)
    .map((raw) => ({ raw, folded: fold(raw) }));
}

export type Phrase = { key: string; words: string[]; raw: string; opens: boolean };

const TITLE_WORDS = 18;
const MAX_PHRASE = 6;

/**
 * The first line that has words in it. Creators name a series there, so
 * names are learned from this line and nowhere else.
 */
export function titleLine(caption: string): string {
  const lines = caption.normalize("NFKC").replace(URL_OR_MENTION, " ").split(/\r?\n/);
  return lines.find((line) => /\p{L}/u.test(line.replace(HASHTAG, " "))) ?? "";
}

function isContent(word: string): boolean {
  return word.length > 1 && !FUNCTION_WORDS.has(word) && !/^\d+$/.test(word);
}

/** Candidate names: runs of one to six words from the title line. */
export function titlePhrases(caption: string): Phrase[] {
  const line = titleLine(caption).replace(HASHTAG, " | ");
  // Markers become breaks, so "Day 3 Road to Radiant" offers "Road to Radiant".
  const withBreaks = fold(line).length === line.length
    ? cutMarkers(line)
    : cutMarkers(fold(line));
  const segments = withBreaks.split(/[|:–—•·!?,;\n]|\.(?=\s|$)|\s-\s/u);

  const phrases = new Map<string, Phrase>();
  let seen = 0;
  let opening = true;
  for (const segment of segments) {
    const words = toWords(segment).slice(0, Math.max(0, TITLE_WORDS - seen));
    if (words.length === 0) continue;
    seen += words.length;
    const openAt = words.findIndex((word) => !ARTICLES.has(word.folded));
    for (let start = 0; start < words.length; start += 1) {
      if (FUNCTION_WORDS.has(words[start].folded)) continue;
      for (let size = 1; size <= MAX_PHRASE && start + size <= words.length; size += 1) {
        const run = words.slice(start, start + size);
        const last = run[run.length - 1].folded;
        if (FUNCTION_WORDS.has(last) || !run.some((word) => isContent(word.folded))) continue;
        const key = run.map((word) => word.folded).join("");
        if (key.length < 4 || EVERYDAY_PHRASES.has(key) || phrases.has(key)) continue;
        phrases.set(key, {
          key,
          words: run.map((word) => word.folded),
          raw: run.map((word) => word.raw).join(" "),
          opens: opening && start === openAt,
        });
      }
    }
    opening = false;
  }
  return [...phrases.values()];
}

function cutMarkers(line: string): string {
  const folded = fold(line);
  let output = "";
  let from = 0;
  for (const match of folded.matchAll(MARKER)) {
    output += `${line.slice(from, match.index)}|`;
    from = match.index + match[0].length;
  }
  return output + line.slice(from);
}

/** Where a known name shows up in a caption, best place first. */
export function findName(
  caption: string,
  name: { key: string; words: string[] },
): "opening" | "title" | "body" | "almost" | null {
  if (!name.key) return null;
  const phrases = titlePhrases(caption);
  const exact = phrases.find((phrase) => phrase.key === name.key);
  if (exact) return exact.opens ? "opening" : "title";
  if (name.words.length > 1) {
    const body = toWords(caption.normalize("NFKC").replace(HASHTAG, " ")).map((word) => word.folded);
    const target = name.words.join(" ");
    if (` ${body.join(" ")} `.includes(` ${target} `)) return "body";
  }
  // Typos and small rewordings, only for names long enough to be distinctive.
  if (name.key.length >= 8 && phrases.some((phrase) => similarity(phrase.key, name.key) >= 0.84)) {
    return "almost";
  }
  return null;
}

/** 1 when equal, 0 when nothing matches. Swapped neighbours count as one edit. */
export function similarity(a: string, b: string): number {
  if (a === b) return 1;
  const longest = Math.max(a.length, b.length);
  if (longest === 0 || Math.abs(a.length - b.length) / longest > 0.2) return 0;
  let beforeLast: number[] = [];
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        current[j] = Math.min(current[j], beforeLast[j - 2] + 1);
      }
    }
    beforeLast = previous;
    previous = current;
  }
  return 1 - previous[b.length] / longest;
}

const SMALL_WORDS = new Set("a an and as at but by for from in into of on or the to vs with".split(" "));

/** "road to radiant" and "ROAD TO RADIANT" both become "Road to Radiant". */
export function titleCase(text: string): string {
  const words = text.trim().split(/\s+/);
  return words
    .map((word, index) => {
      const lower = word.toLowerCase();
      if (index > 0 && index < words.length - 1 && SMALL_WORDS.has(lower)) return lower;
      return lower.charAt(0).toUpperCase() + lower.slice(1);
    })
    .join(" ");
}

/** The most natural way a creator wrote a name, tidied only when it needs it. */
export function pickTitle(variants: string[]): string {
  const counts = new Map<string, number>();
  for (const variant of variants) counts.set(variant, (counts.get(variant) ?? 0) + 1);
  const mixed = [...counts].filter(
    ([text]) => text !== text.toLowerCase() && (text !== text.toUpperCase() || text.length <= 4),
  );
  const pool = mixed.length > 0 ? mixed : [...counts];
  const [best] = pool.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0] ?? [""];
  const words = best.split(" ");
  const titled = words.every((word) => SMALL_WORDS.has(word) || /^[\p{Lu}\p{N}]/u.test(word));
  if (mixed.length === 0 || !titled) return titleCase(best).slice(0, 80);
  // Keep the creator's own capitals ("iOS", "NYC") and only settle the small words.
  return words
    .map((word, i) => (i > 0 && i < words.length - 1 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : word))
    .join(" ")
    .slice(0, 80);
}

/** "RoadToRadiant" becomes "Road To Radiant". */
export function splitTag(tag: string): string {
  return tag
    .replace(/_/g, " ")
    .replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")
    .replace(/(\p{L})(\p{N})/gu, "$1 $2")
    .replace(/(\p{N})(\p{Lu})/gu, "$1 $2")
    .trim();
}

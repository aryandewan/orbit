/** "Day 14", or null when the caption had no number. Never made up. */
export function episodeName(label: string | null, number: number | null): string | null {
  if (number === null) return null;
  return `${label ?? "Episode"} ${number}`;
}

type Named = { name: string | null; number: number | null; ends?: boolean };
const newestNumbered = (episodes: readonly Named[]) => episodes.findLast((episode) => episode.name !== null && episode.number !== null);

/** What a journey counts, in its own word: "day", "week". "episode" when it doesn't count anything. */
export function journeyUnit(episodes: readonly Named[]): string {
  const word = newestNumbered(episodes)?.name?.match(/^(\p{L}+) \d+$/u)?.[1];
  return word?.toLowerCase() ?? "episode";
}

/** What comes after the last episode: "Day 25". Null when nothing is counted, or when the count is complete. */
export function upcomingName(episodes: readonly Named[]): string | null {
  const last = newestNumbered(episodes);
  if (!last?.name || last.number === null || last.ends) return null;
  return last.name.replace(/\d+$/, String(last.number + 1));
}

/** A short line for an episode, from its own caption. */
export function captionLine(caption: string | null, max = 90): string {
  const line = (caption ?? "")
    .replace(/[#＃][\p{L}\p{M}\p{N}_]+/gu, " ")
    .split(/\r?\n/)
    .map((part) => part.replace(/\s+/g, " ").trim())
    .find((part) => /[\p{L}\p{N}]/u.test(part));
  if (!line) return "";
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 20)).trimEnd()}…`;
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Takes "Day 1 of Road to Radiant, we start in Bronze" down to "We start in
 * Bronze", because the number and the name are already on the screen. Leaves
 * the line alone when nothing would be left of it.
 */
export function withoutHeading(line: string, title: string, label: string | null, number: number | null): string {
  const names = escaped(title.trim()).replace(/\s+/g, "\\s+");
  const parts = [
    ...(names ? [`(?:the\\s+)?${names}(?![\\p{L}\\p{N}])`] : []),
    ...(number === null ? [] : [`(?:${label ? `${escaped(label)}\\s*` : ""}#?0*${number}(?:\\s*(?:/|of)\\s*\\d+)?)(?![\\p{L}\\p{N}])`]),
  ];
  if (parts.length === 0) return line;
  const heading = new RegExp(`^[\\s"“”'’(\\[|:.,–—-]*(?:${parts.join("|")})\\s*(?:of\\b)?[\\s"“”'’)\\]|:.,!–—-]*`, "iu");
  let rest = line;
  for (let turn = 0; turn < 3; turn++) rest = rest.replace(heading, "");
  if (!/\p{L}{2}/u.test(rest)) return line;
  return rest === line ? line : rest.charAt(0).toUpperCase() + rest.slice(1);
}

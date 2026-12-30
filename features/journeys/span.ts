const full = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "24 episodes, 7 to 30 December 2026." */
export function journeySpan(episodes: readonly { publishedAt: string }[]): string {
  const count = `${episodes.length} ${episodes.length === 1 ? "episode" : "episodes"}`;
  const times = episodes.map((episode) => Date.parse(episode.publishedAt)).filter(Number.isFinite);
  if (times.length === 0) return `${count}.`;
  const [from, to] = [new Date(Math.min(...times)), new Date(Math.max(...times))];
  const end = full.format(to);
  if (full.format(from) === end) return `${count}, ${end}.`;
  const sameYear = from.getUTCFullYear() === to.getUTCFullYear();
  const sameMonth = sameYear && from.getUTCMonth() === to.getUTCMonth();
  const start = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    ...(sameMonth ? {} : { month: "long" }),
    ...(sameYear ? {} : { year: "numeric" }),
    timeZone: "UTC",
  }).format(from);
  return `${count}, ${start} to ${end}.`;
}

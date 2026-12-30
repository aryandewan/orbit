type Orderable = { sourceId: string; publishedAt: string; number: number | null };

/**
 * The order of a journey: episode number, then date, then Instagram's id.
 *
 * Reels without a number slot in after the episode that was newest when they
 * were posted. Numbers are never changed and gaps are never filled, so
 * 1, 2, 5, 9 stays 1, 2, 5, 9.
 */
export function orderEpisodes<T extends Orderable>(episodes: readonly T[]): T[] {
  const byDate = [...episodes].sort(
    (a, b) => Date.parse(a.publishedAt) - Date.parse(b.publishedAt) || a.sourceId.localeCompare(b.sourceId),
  );
  let reached = Number.NEGATIVE_INFINITY;
  const placed = byDate.map((episode, index) => {
    if (episode.number !== null) reached = Math.max(reached, episode.number);
    return { episode, index, slot: episode.number ?? reached, loose: episode.number === null ? 1 : 0 };
  });
  return placed
    .sort((a, b) => {
      if (a.slot !== b.slot) return a.slot < b.slot ? -1 : 1;
      return a.loose - b.loose || a.index - b.index;
    })
    .map(({ episode }) => episode);
}

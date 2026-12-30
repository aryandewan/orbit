/** The numbers behind the bar chart, kept apart from how it's drawn. */

export const ranges = [
  { value: "7", label: "7 days", days: 7 },
  { value: "30", label: "30 days", days: 30 },
  { value: "90", label: "90 days", days: 90 },
  { value: "365", label: "A year", days: 365 },
] as const;
export type Range = (typeof ranges)[number]["value"];
export const rangeOf = (value: unknown) => ranges.find((range) => range.value === value) ?? ranges[1];

/** The next round number the bars fit under: 1, 2, 5, 10, 20, 50… but even, so the middle line is whole. */
export function niceTop(most: number): number {
  if (most <= 2) return 2;
  const size = 10 ** Math.floor(Math.log10(most));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((step) => step * size).find((top) => top >= most && top % 2 === 0) ?? 10 * size;
}

export type Bar = { from: string; to: string; value: number };

/** One bar a day. Over a long range a bar is seven days, counted back from today. */
export function bars(daily: readonly { day: string; value: number }[]): Bar[] {
  if (daily.length <= 92) return daily.map(({ day, value }) => ({ from: day, to: day, value }));
  const weeks: Bar[] = [];
  for (let end = daily.length; end > 0; end -= 7) {
    const week = daily.slice(Math.max(0, end - 7), end);
    weeks.unshift({ from: week[0].day, to: week[week.length - 1].day, value: week.reduce((sum, item) => sum + item.value, 0) });
  }
  return weeks;
}

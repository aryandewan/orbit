import { describe, expect, it } from "vitest";
import { captionLine, episodeName } from "@/features/journeys/episode-title";
import { orderEpisodes } from "@/features/journeys/ordering";

const ep = (sourceId: string, day: number, number: number | null) => ({
  sourceId, number, publishedAt: new Date(Date.UTC(2026, 0, day)).toISOString(),
});
const order = (list: ReturnType<typeof ep>[]) => orderEpisodes(list).map((e) => e.sourceId);

describe("episode order", () => {
  it("goes by number before date, and keeps the gaps", () => {
    const sorted = orderEpisodes([ep("d", 4, 9), ep("a", 1, 1), ep("c", 3, 5), ep("b", 9, 2)]);
    expect(sorted.map((e) => e.number)).toEqual([1, 2, 5, 9]);
  });
  it("goes by date when a number repeats, then by source id", () => {
    expect(order([ep("z", 2, 3), ep("y", 1, 3), ep("b", 5, 4), ep("a", 5, 4)])).toEqual(["y", "z", "a", "b"]);
  });
  it("slots unnumbered Reels in where they were posted", () => {
    expect(order([ep("one", 1, 1), ep("extra", 2, null), ep("two", 3, 2), ep("before", 0, null)])).toEqual(["before", "one", "extra", "two"]);
  });
  it("falls back to dates when nothing is numbered", () => {
    expect(order([ep("b", 2, null), ep("a", 1, null)])).toEqual(["a", "b"]);
  });
});

describe("episode text", () => {
  it("never invents a number", () => {
    expect(episodeName("Day", 14)).toBe("Day 14");
    expect(episodeName("Day", null)).toBeNull();
  });
  it("makes one short line from a caption", () => {
    expect(captionLine("\n#tag\nDay 3, squats   again #gym\nmore")).toBe("Day 3, squats again");
    expect(captionLine(null)).toBe("");
    expect(captionLine("word ".repeat(60)).length).toBeLessThanOrEqual(91);
  });
});

import { describe, expect, it } from "vitest";
import { assignToJourneys, type JourneyForMatching } from "@/features/journeys/detection/assign";
import { detectSeries } from "@/features/journeys/detection/engine";
import type { DetectedSeries, SeriesSignature } from "@/features/journeys/detection/types";
import { mixedCreator, reel } from "../fixtures/reels";

const ids = (series: DetectedSeries | undefined, verdict: "strong" | "unsure") =>
  (series?.reels ?? []).filter((r) => r.verdict === verdict).map((r) => r.id).sort();

describe("a creator who posts episodes and jokes", () => {
  const { all, episodes, unrelated } = mixedCreator();
  const [series, ...others] = detectSeries(all);

  it("finds the one series and names it", () => {
    expect(others).toEqual([]);
    expect(series.title).toBe("Road to Radiant");
    expect(series.signature).toMatchObject({ key: "roadtoradiant", label: "Day" });
  });
  it("is sure about every episode, however it was written", () => {
    expect(ids(series, "strong")).toEqual(episodes.map((r) => r.id).sort());
  });
  it("asks about a lone hashtag and a lone number", () => {
    expect(ids(series, "unsure")).toEqual(["bare", "setup"]);
  });
  it("leaves the jokes out completely", () => {
    const included = new Set(series.reels.map((r) => r.id));
    expect(unrelated.filter((r) => included.has(r.id))).toEqual([]);
  });
  it("keeps the real numbers, gaps included", () => {
    const numbers = series.reels.filter((r) => r.verdict === "strong").map((r) => r.marker?.number).sort((a, b) => a! - b!);
    expect(numbers).toEqual([1, 2, 5, 9, 10, 11]);
  });
  it("explains itself", () => {
    expect(series.reasons).toContainEqual({ code: "numbers_in_order", label: "Day", from: 1, to: 11, count: 6 });
    expect(series.reels.every((r) => r.reasons.length > 0)).toBe(true);
  });
  it("gives the same answer whatever order the Reels arrive in", () => {
    const sort = (s: DetectedSeries) => ({ ...s, reels: [...s.reels].sort((a, b) => a.id.localeCompare(b.id)) });
    expect(detectSeries([...all].reverse()).map(sort)).toEqual([sort(series)]);
  });
});

describe("what isn't enough", () => {
  it("a shared hashtag alone never makes a series", () => {
    expect(detectSeries(["the ace nobody saw", "my worst whiff yet", "smoke lineups", "she typed ez", "clutch or kick"].map((c, d) => reel(d, `${c} #valorantclips`)))).toEqual([]);
  });
  it("unrelated Reels that all say Day 1 are not a series", () => {
    expect(detectSeries([
      reel(0, "Day 1 at the new job"), reel(9, "day 1 of no sugar"), reel(20, "Day 1 vs day 30"), reel(31, "day 1 in lisbon"),
    ])).toEqual([]);
  });
  it("two episodes are too few", () => {
    expect(detectSeries([reel(0, "Day 1 of learning piano"), reel(1, "Day 2 of learning piano")])).toEqual([]);
  });
  it("everyday phrases and empty captions are ignored", () => {
    expect(detectSeries([0, 1, 2, 3].map((d) => reel(d, d % 2 ? null : "wait for it 😂")))).toEqual([]);
    expect(detectSeries([])).toEqual([]);
  });
  it("numbers in order with no name are only ever a question", () => {
    const [series] = detectSeries([1, 2, 3, 4, 5].map((n) => reel(n, `day ${n} ${["rain", "sun", "wind", "snow", "fog"][n - 1]}`)));
    expect(ids(series, "strong")).toEqual([]);
    expect(ids(series, "unsure")).toHaveLength(5);
  });
});

describe("other shapes of series", () => {
  it("separates two challenges that share a word", () => {
    const found = detectSeries([1, 2, 3, 4].flatMap((n) => [
      reel(n * 2, `Day ${n} of learning piano`, `p${n}`), reel(n * 2 + 1, `Day ${n} of learning guitar`, `g${n}`),
    ]));
    expect(found.map((s) => s.title).sort()).toEqual(["Learning Guitar", "Learning Piano"]);
    expect(ids(found.find((s) => s.title === "Learning Piano"), "strong")).toEqual(["p1", "p2", "p3", "p4"]);
  });
  it("finds a series without numbers by its opening words", () => {
    const [series] = detectSeries([
      reel(0, "Chud to Chad: first gym day", "a"), reel(7, "chud to chad - meal prep", "b"), reel(14, "CHUD TO CHAD, squats", "c"),
      reel(20, "this chud to chad thing is getting out of hand", "d"), reel(21, "leg day humour"),
    ]);
    expect(series.title).toBe("Chud to Chad");
    expect(series.signature.label).toBeNull();
    expect(ids(series, "strong")).toEqual(["a", "b", "c"]);
    expect(ids(series, "unsure")).toEqual(["d"]);
  });
  it("reads the name from a hashtag when that's the only place it is", () => {
    const [series] = detectSeries([1, 2, 3, 4].map((n) => reel(n, `day ${n}/100 ${["loops", "arrays", "bugs", "types"][n - 1]} #100DaysOfCoding`)));
    expect(series.title).toBe("100 Days of Coding");
    expect(series.signature.total).toBe(100);
    expect(ids(series, "strong")).toHaveLength(4);
  });
  it("keeps both Reels when a number was used twice", () => {
    const [series] = detectSeries([1, 2, 2, 3, 4].map((n, i) => reel(i, `Day ${n} of Road to Radiant`)));
    expect(ids(series, "strong")).toHaveLength(5);
  });
  it("asks when a number doesn't fit its date", () => {
    const [series] = detectSeries([...[1, 2, 3, 4, 5].map((n) => reel(n, `Day ${n} of Road to Radiant`)), reel(9, "Day 2 of Road to Radiant, a throwback", "old")]);
    expect(ids(series, "unsure")).toEqual(["old"]);
  });
  it("stays quick on a large account", () => {
    const many = Array.from({ length: 2000 }, (_, i) =>
      reel(i / 3, i % 4 ? `${(i * 7919).toString(36)} ${(i * 104729).toString(36)} was wild today #gaming` : `Day ${i / 4 + 1} of Road to Radiant, ranked again`));
    const start = performance.now();
    expect(detectSeries(many)[0].title).toBe("Road to Radiant");
    expect(performance.now() - start).toBeLessThan(4000);
  });
});

describe("new Reels and confirmed journeys", () => {
  const signature: SeriesSignature = { version: 1, key: "roadtoradiant", words: ["road", "to", "radiant"], label: "Day", total: null, tags: [] };
  const journey = (extra: Partial<JourneyForMatching> = {}): JourneyForMatching => ({
    id: "j1", signature, autoAdd: true, settled: new Set(),
    anchors: [{ publishedAt: "2026-01-10T00:00:00Z", number: 10 }], ...extra,
  });
  const place = (caption: string, j: JourneyForMatching[] = [journey()]) =>
    assignToJourneys([reel(12, caption, "new")], j).map((a) => [a.journeyId, a.status]);

  it("adds a clear match by itself", () => expect(place("Day 12 of Road to Radiant")).toEqual([["j1", "included"]]));
  it("asks about a maybe", () => expect(place("Day 12, tired")).toEqual([["j1", "suggested"]]));
  it("ignores everything else", () => expect(place("my dog learned a trick")).toEqual([]));
  it("only suggests when adding by itself is off", () =>
    expect(place("Day 12 of Road to Radiant", [journey({ autoAdd: false })])).toEqual([["j1", "suggested"]]));
  it("never brings back a Reel the creator took out", () =>
    expect(place("Day 12 of Road to Radiant", [journey({ settled: new Set(["new"]) })])).toEqual([]));
  it("asks when two journeys fit equally well", () =>
    expect(place("Day 12 of Road to Radiant", [journey(), journey({ id: "j2" })])).toEqual([["j1", "suggested"]]));
  it("uses episodes from the same batch to judge the next one", () => {
    const placed = assignToJourneys([reel(12, "Day 40 of Road to Radiant", "a"), reel(13, "Day 11 of Road to Radiant", "b")], [journey()]);
    expect(placed.map((a) => a.status)).toEqual(["included", "suggested"]);
  });
});

import { describe, expect, it } from "vitest";
import { extractHashtags, findMarkers, findName, fold, pickTitle, similarity, splitTag, squash, titlePhrases } from "@/features/journeys/detection/text";

const first = (caption: string) => {
  const [marker] = findMarkers(caption);
  return marker ? [marker.label, marker.number, marker.total] : null;
};

describe("caption normalization", () => {
  it("ignores case, accents, width and spacing", () => {
    expect(fold("CAFÉ Ｄａｙ")).toBe("cafe day");
    expect(squash("Road  to\tRadiant!")).toBe(squash("#RoadToRadiant"));
  });
  it("keeps vowel signs that carry meaning in other scripts", () => {
    expect(squash("दिन पाँच")).toContain("दिन");
  });
});

describe("hashtags", () => {
  it("extracts, folds and removes repeats", () => {
    expect(extractHashtags("Go #RoadToRadiant #roadtoradiant #100DaysOfCode #दिन")).toEqual([
      "roadtoradiant", "100daysofcode", "दिन",
    ]);
  });
  it("copes with tags that touch and captions without any", () => {
    expect(extractHashtags("#one#two")).toEqual(["one", "two"]);
    expect(extractHashtags("no tags # here")).toEqual([]);
  });
});

describe("episode numbers", () => {
  it.each([
    ["Day 14 of Road to Radiant", ["Day", 14, null]],
    ["DAY-14/100 grind", ["Day", 14, 100]],
    ["ep.3 the pilot", ["Episode", 3, null]],
    ["Episode #12: finale", ["Episode", 12, null]],
    ["Part two 😭", ["Part", 2, null]],
    ["#Day7 of cutting", ["Day", 7, null]],
    ["Week 5 of 12", ["Week", 5, 12]],
    ["𝗗𝗮𝘆 𝟵 of the bulk", ["Day", 9, null]],
    ["coding 14/100", ["No.", 14, 100]],
    ["No. 6 in the pan series", ["No.", 6, null]],
  ])("reads %s", (caption, expected) => expect(first(caption)).toEqual(expected));

  it("doesn't mistake the name of a challenge for a total", () => {
    expect(first("Day 5 of 100 days of code")).toEqual(["Day", 5, null]);
  });
  it.each([
    "best day ever", "someday 5 of us will laugh", "3 days left", "monday 7am", "Day 2.5 of rest", "part of me", "20/10 would eat again", "chapter closed",
  ])("finds no number in %s", (caption) => expect(findMarkers(caption)).toEqual([]));
});

describe("names", () => {
  it("offers the name without the number around it", () => {
    const keys = titlePhrases("Day 3 of Chud to Chad: leg day").map((phrase) => phrase.key);
    expect(keys).toContain("chudtochad");
    expect(keys.some((key) => key.startsWith("of"))).toBe(false);
  });
  it("finds a name in a title, a body, a typo, and nowhere", () => {
    const name = { key: "roadtoradiant", words: ["road", "to", "radiant"] };
    expect(findName("Road to Radiant, again", name)).toBe("opening");
    expect(findName("big update\nstill on the road to radiant though", name)).toBe("body");
    expect(findName("Raod to Radiant day 4", name)).toBe("almost");
    expect(findName("radiant skin routine", name)).toBeNull();
  });
  it("writes a readable title", () => {
    expect(pickTitle(["ROAD TO RADIANT", "road to radiant"])).toBe("Road to Radiant");
    expect(pickTitle(["Road to Radiant", "road to radiant"])).toBe("Road to Radiant");
    expect(pickTitle([splitTag("RoadToRadiant")])).toBe("Road to Radiant");
  });
  it("scores similarity between 0 and 1", () => {
    expect(similarity("abc", "abc")).toBe(1);
    expect(similarity("roadtoradiant", "raodtoradiant")).toBeGreaterThan(0.84);
    expect(similarity("roadtoradiant", "chudtochad")).toBeLessThan(0.5);
  });
});

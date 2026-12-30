import { describe, expect, it } from "vitest";
import { captionLine, withoutHeading } from "@/features/journeys/episode-title";

describe("the line under an episode", () => {
  it.each([
    ["Day 1 of Road to Radiant, we start in Bronze", "Road to Radiant", "Day", 1, "We start in Bronze"],
    ["Road to Radiant | Day 7: smokes", "Road to Radiant", "Day", 7, "Smokes"],
    ["Chud to Chad: first gym day", "Chud to Chad", null, null, "First gym day"],
    ["day 04/100 - still going", "100 Days of Coding", "Day", 4, "Still going"],
    ["Day 12 of 30 – found the lake", "Sixty mornings", "Day", 12, "Found the lake"],
  ])("drops what is already on screen: %s", (line, title, label, number, expected) => {
    expect(withoutHeading(line, title, label, number)).toBe(expected);
  });

  it.each([
    ["Day 20", "Road to Radiant", "Day", 20],
    ["Day 200 was better", "Road to Radiant", "Day", 20],
    ["Lost every game on day 3", "Road to Radiant", "Day", 3],
    ["Roads are closed", "Road", null, null],
    ["axb is another thing", "a.b", null, 1],
  ])("leaves the rest alone: %s", (line, title, label, number) => {
    expect(withoutHeading(line, title, label, number)).toBe(line);
  });

  it("takes the first line with words and drops hashtags", () => {
    expect(captionLine("💀\n#fyp\nNobody else was up. #run\nmore")).toBe("Nobody else was up.");
    expect(captionLine(null)).toBe("");
  });
});

import type { DetectableReel } from "@/features/journeys/detection/types";

/** Made-up captions in the shape real ones take. No creator's data is here. */
let next = 0;
export function reel(day: number, caption: string | null, id?: string): DetectableReel {
  next += 1;
  const name = id ?? `r${String(next).padStart(4, "0")}`;
  return {
    id: name,
    sourceId: `1790${name}`,
    caption,
    publishedAt: new Date(Date.UTC(2026, 0, 1 + day, 15)).toISOString(),
  };
}

const jokes = [
  "when your duo says trust me bro 💀 #valorant #gaming",
  "POV: your mom calls you for dinner mid clutch 😭",
  "my last brain cell at 3am",
  "nobody: \nme buying a skin instead of groceries #gaming",
  "the enemy jett has a family you know #valorant",
  null,
  "he said ONE more game",
];

/** Numbered episodes in several spellings, with jokes posted in between. */
export function mixedCreator() {
  const episodes = [
    reel(0, "Day 1 of Road to Radiant 🎯 we start in Bronze #valorant #roadtoradiant", "ep1"),
    reel(1, "Day 2 of Road to Radiant. lost every game #valorant #roadtoradiant", "ep2"),
    reel(3, "ROAD TO RADIANT - DAY 5\nfinally hit silver #valorant #roadtoradiant", "ep5"),
    reel(6, "day 9 road to radiant 😤 #valorant #roadtoradiant", "ep9"),
    reel(8, "Road to Radiant | Day 10: new crosshair #valorant #roadtoradiant", "ep10"),
    reel(9, "Day 11 — aim training only #RoadToRadiant #valorant", "ep11"),
  ];
  const unrelated = jokes.map((caption, index) => reel(index * 1.3 + 0.4, caption, `joke${index}`));
  const ask = [
    reel(5, "my full setup tour, link in bio #roadtoradiant", "setup"),
    reel(7, "Day 10 pain", "bare"),
  ];
  return { episodes, unrelated, ask, all: [...episodes, ...unrelated, ...ask] };
}

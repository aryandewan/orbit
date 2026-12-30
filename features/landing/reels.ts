/**
 * The covers on the phone in "Post a series, get a journey". Most of them are
 * episodes that move out into the journey, the rest stay behind. Positions are
 * percentages of the scene's width.
 */
type Spot = readonly [left: number, top: number];

export type SceneReel = {
  image: string;
  from: Spot;
  phoneFrom: Spot;
  episode?: { label: string; order: number; to: Spot; phoneTo: Spot; joinsLate?: boolean };
};

export const sceneReels: readonly SceneReel[] = [
  { image: "m12.webp", from: [1.3, 9.3], phoneFrom: [3, 25], episode: { label: "Day 24", order: 6, to: [65.7, 26.9], phoneTo: [51.04, 105] } },
  { image: "o3.svg", from: [8.1, 9.3], phoneFrom: [20.7, 25] },
  { image: "m9.webp", from: [14.9, 9.3], phoneFrom: [38.4, 25], episode: { label: "Day 23", order: 5, to: [49.2, 26.9], phoneTo: [27.77, 105] } },
  { image: "t9.svg", from: [1.3, 18.33], phoneFrom: [3, 48.3] },
  { image: "m14.webp", from: [8.1, 18.33], phoneFrom: [20.7, 48.3], episode: { label: "Day 22", order: 4, to: [32.7, 26.9], phoneTo: [4.5, 105] } },
  { image: "m10.webp", from: [14.9, 18.33], phoneFrom: [38.4, 48.3], episode: { label: "Day 21", order: 3, to: [82.2, 9.3], phoneTo: [74.31, 75] } },
  { image: "o5.svg", from: [1.3, 27.36], phoneFrom: [3, 71.6] },
  { image: "m16.webp", from: [8.1, 27.36], phoneFrom: [20.7, 71.6], episode: { label: "Day 20", order: 2, to: [65.7, 9.3], phoneTo: [51.04, 75] } },
  { image: "k7.webp", from: [14.9, 27.36], phoneFrom: [38.4, 71.6] },
  { image: "m4.webp", from: [1.3, 36.39], phoneFrom: [3, 94.9], episode: { label: "Day 19", order: 1, to: [49.2, 9.3], phoneTo: [27.77, 75] } },
  { image: "t8.svg", from: [8.1, 36.39], phoneFrom: [20.7, 94.9] },
  { image: "m6.webp", from: [14.9, 36.39], phoneFrom: [38.4, 94.9], episode: { label: "Day 18", order: 0, to: [32.7, 9.3], phoneTo: [4.5, 75] } },
  { image: "m13.webp", from: [1.3, 9.3], phoneFrom: [3, 25], episode: { label: "Day 25", order: 0, to: [82.2, 26.9], phoneTo: [74.31, 105], joinsLate: true } },
];

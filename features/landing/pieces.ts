/**
 * The loose things that fly together into one page at the top of the landing
 * page. Positions are percentages of the stage's width.
 */
export type Piece = {
  kind: "face" | "project" | "photo" | "video" | "link" | "account" | "reel" | "label";
  image?: string;
  label?: string;
  /** How far into the scroll it sets off, from 0 to 1. */
  delay: number;
  /** Where it lands: left, top, width, height. */
  at: readonly [number, number, number, number];
  /** Where it starts: left, top, turn in degrees, size. */
  from: readonly [number, number, number, number];
  /** The same on a phone, where some pieces are left out. */
  phone: { at: readonly [number, number, number, number]; from: readonly [number, number, number] } | null;
  /** Would sit on top of the heading on smaller screens, so it fades in. */
  late?: boolean;
};

export const pieces: readonly Piece[] = [
  { kind: "face", image: "b0.svg", delay: 0, at: [2.6, 2.6, 11.5, 11.5], from: [91.25, -36.75, 9, 1.05], phone: { at: [4.5, 5, 20, 20], from: [74, 14, 1.05] } },
  { kind: "project", image: "tins-tile.svg", label: "Tea tins for Nilgiri Hill", delay: 0.02, at: [31, 2.6, 33.2, 22.6], from: [-5.1, 2.7, -7, 0.6], phone: { at: [4.5, 74.5, 91, 52], from: [-18.5, -6, 0.52] } },
  { kind: "photo", image: "lake.jpg", delay: 0.05, at: [65.2, 2.6, 15.6, 22.6], from: [-8.8, -26.3, -10, 0.7], phone: { at: [4.5, 130, 44.2, 54], from: [57.9, 35, 0.62] } },
  { kind: "video", image: "dunes.jpg", delay: 0.08, at: [81.8, 2.6, 15.6, 22.6], from: [93.7, -22.3, 8, 0.7], phone: { at: [51.3, 130, 44.2, 54], from: [-4.1, 39, 0.62] } },
  { kind: "link", label: "Order the tins", delay: 0.04, at: [2.6, 32.72, 25.4, 5.5], from: [76.3, 2.25, -6, 0.8], phone: { at: [4.5, 43, 44.5, 13], from: [37.75, 38.5, 0.95] } },
  { kind: "link", label: "Write to me", delay: 0.1, at: [2.6, 38.97, 25.4, 5.5], from: [21.3, 1.75, 5, 0.8], phone: { at: [51, 43, 44.5, 13], from: [4.75, 37.5, 0.95] } },
  { kind: "account", label: "instagram", delay: 0.14, at: [2.6, 45.22, 12.4, 5.5], from: [6.3, -27.75, -8, 0.98], phone: { at: [4.5, 58, 21.25, 13], from: [39.38, 53.5, 0.01] } },
  { kind: "account", label: "youtube", delay: 0.06, at: [15.6, 45.22, 12.4, 5.5], from: [7.8, -15.75, 6, 0.98], phone: { at: [27.75, 58, 21.25, 13], from: [39.38, 53.5, 0.01] }, late: true },
  { kind: "account", label: "x", delay: 0.1, at: [2.6, 51.47, 12.4, 5.5], from: [73.6, -26.55, -6, 0.98], phone: { at: [51, 58, 21.25, 13], from: [39.38, 53.5, 0.01] }, late: true },
  { kind: "account", label: "linkedin", delay: 0.14, at: [15.6, 51.47, 12.4, 5.5], from: [94.6, -24.75, 7, 0.98], phone: { at: [74.25, 58, 21.25, 13], from: [39.38, 53.5, 0.01] } },
  { kind: "reel", image: "m7.webp", label: "Day 17", delay: 0.1, at: [31, 31.6, 7.4, 9.87], from: [-2.2, -38.44, -9, 1.12], phone: null },
  { kind: "reel", image: "m6.webp", label: "Day 18", delay: 0.19, at: [39.43, 31.6, 7.4, 9.87], from: [53.3, 7.57, 8, 1.12], phone: null },
  { kind: "reel", image: "m4.webp", label: "Day 19", delay: 0.28, at: [47.86, 31.6, 7.4, 9.87], from: [45.3, 18.07, 6, 1.12], phone: null },
  { kind: "reel", image: "m16.webp", label: "Day 20", delay: 0.08, at: [56.29, 31.6, 7.4, 9.87], from: [35.3, 8.57, 5, 1.12], phone: null },
  { kind: "reel", image: "m10.webp", label: "Day 21", delay: 0.17, at: [64.72, 31.6, 7.4, 9.87], from: [103.3, -0.93, -12, 1.12], phone: { at: [4.5, 198, 21.2, 28.3], from: [41.4, 1.85, 0.95] } },
  { kind: "reel", image: "m14.webp", label: "Day 22", delay: 0.27, at: [73.15, 31.6, 7.4, 9.87], from: [83.8, -10.93, 10, 1.12], phone: { at: [27.77, 198, 21.2, 28.3], from: [83.4, 30.85, 0.95] } },
  { kind: "reel", image: "m9.webp", label: "Day 23", delay: 0.06, at: [81.58, 31.6, 7.4, 9.87], from: [83.3, 12.07, -7, 1.12], phone: { at: [51.04, 198, 21.2, 28.3], from: [-2.6, 25.85, 0.95] } },
  { kind: "reel", image: "m12.webp", label: "Day 24", delay: 0.15, at: [90.01, 31.6, 7.4, 9.87], from: [7.8, -7.43, 8, 1.12], phone: { at: [74.31, 198, 21.2, 28.3], from: [35.4, 59.85, 0.95] } },
  { kind: "label", image: "t2.svg", label: "Label 2", delay: 0.25, at: [31, 47.1, 7.4, 9.87], from: [63.8, 3.07, -9, 1.12], phone: null },
  { kind: "label", image: "t3.svg", label: "Label 3", delay: 0.34, at: [39.43, 47.1, 7.4, 9.87], from: [-8.7, 23.07, -8, 1.12], phone: null },
  { kind: "label", image: "t4.svg", label: "Label 4", delay: 0.13, at: [47.86, 47.1, 7.4, 9.87], from: [44.3, 3.07, -4, 1.12], phone: null },
  { kind: "label", image: "t5.svg", label: "Label 5", delay: 0.23, at: [56.29, 47.1, 7.4, 9.87], from: [18.3, 20.57, 10, 1.12], phone: null },
  { kind: "label", image: "t6.svg", label: "Label 6", delay: 0.32, at: [64.72, 47.1, 7.4, 9.87], from: [26.3, 11.07, -6, 1.12], phone: { at: [4.5, 240.5, 21.2, 28.3], from: [53.4, 67.85, 0.95] } },
  { kind: "label", image: "t7.svg", label: "Label 7", delay: 0.12, at: [73.15, 47.1, 7.4, 9.87], from: [94.3, 11.07, 9, 1.12], phone: { at: [27.77, 240.5, 21.2, 28.3], from: [79.4, 69.85, 0.95] } },
  { kind: "label", image: "t8.svg", label: "Label 8", delay: 0.21, at: [81.58, 47.1, 7.4, 9.87], from: [85.8, -23.93, -8, 1.12], phone: { at: [51.04, 240.5, 21.2, 28.3], from: [23.4, 75.85, 0.95] } },
  { kind: "label", image: "t9.svg", label: "Label 9", delay: 0.3, at: [90.01, 47.1, 7.4, 9.87], from: [72.3, 10.57, 4, 1.12], phone: { at: [74.31, 240.5, 21.2, 28.3], from: [-2.6, 77.85, 0.95] } },
];

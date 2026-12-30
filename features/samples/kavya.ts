import type { PageContent } from "@/features/profiles/document";
import type { LookId } from "@/features/profiles/looks/looks";
import type { Episode, JourneyShowcase } from "@/features/widgets/journey-preview";
import type { Widget } from "@/features/widgets/schemas";

/**
 * A made-up creator for the landing page and for screens that need something to
 * show before a page has anything on it. Every picture is one of Orbit's own.
 */
const DAY = 86_400_000;

function series(options: {
  id: string;
  title: string;
  slug: string;
  word: string;
  first: string;
  everyDays: number;
  episodes: ReadonlyArray<readonly [picture: string, line: string]>;
  startAt?: number;
}): JourneyShowcase {
  const start = Date.parse(options.first);
  const from = options.startAt ?? 1;
  return {
    id: options.id,
    title: options.title,
    slug: options.slug,
    episodes: options.episodes.map(([picture, line], index): Episode => ({
      id: `${options.slug}-${from + index}`,
      name: `${options.word} ${from + index}`,
      number: from + index,
      line,
      coverUrl: `/samples/${picture}`,
      permalink: "https://www.instagram.com/",
      publishedAt: new Date(start + index * options.everyDays * DAY).toISOString(),
    })),
  };
}

const mornings = series({
  id: "0b7f6a52-1f0e-4d6e-9a53-4c5a4b7f1a01",
  title: "Sixty mornings",
  slug: "sixty-mornings",
  word: "Day",
  first: "2026-11-24T06:10:00Z",
  everyDays: 1,
  episodes: [
    ["m1.webp", "Shoes on, that counts"], ["m2.webp", "Slow lap of the lake"], ["m3.webp", "Pink sky, sore legs"],
    ["m5.webp", "Fog all the way"], ["m7.webp", "First hill"], ["m8.webp", "Rain, went anyway"],
    ["m11.webp", "Rest day, short walk"], ["m13.webp", "Soaked by the second bend"], ["m15.webp", "New route"],
    ["m17.webp", "Before the alarm"], ["m18.webp", "Quiet road"], ["m19.webp", "Reeds and frogs"],
    ["m20.webp", "Four kilometres"], ["m21.webp", "A boat, no wind"], ["m22.webp", "Drizzle"],
    ["m23.webp", "The good palm"], ["m7.webp", "Hill again, faster"], ["m6.webp", "Said hello to the fisherman"],
    ["m4.webp", "Gold water"], ["m16.webp", "Five without stopping"], ["m10.webp", "Two palms"],
    ["m14.webp", "Cold and clear"], ["m9.webp", "Long straight road"], ["m12.webp", "Three herons"],
  ],
});

const labels = series({
  id: "0b7f6a52-1f0e-4d6e-9a53-4c5a4b7f1a02",
  title: "A label a week",
  slug: "a-label-a-week",
  word: "Label",
  first: "2026-10-23T12:00:00Z",
  everyDays: 7,
  episodes: [
    ["t1.svg", "Green tea, first try"], ["t2.svg", "Too many leaves"], ["t3.svg", "One big circle"],
    ["t4.svg", "Stripes"], ["t5.svg", "Almost nothing"], ["t6.svg", "The orange one"],
    ["t7.svg", "Drawn by hand"], ["t8.svg", "Back to basics"], ["t9.svg", "This one goes on the tin"],
  ],
});

const japanese = series({
  id: "0b7f6a52-1f0e-4d6e-9a53-4c5a4b7f1a03",
  title: "Japanese, slowly",
  slug: "japanese-slowly",
  word: "Word",
  first: "2026-12-02T18:00:00Z",
  everyDays: 3,
  episodes: [
    ["k1.webp", "Dog"], ["k2.webp", "Rain"], ["k3.webp", "Station"], ["k4.webp", "Morning"],
    ["k5.webp", "Book"], ["k6.webp", "Telephone"], ["k7.webp", "Moon"],
  ],
});

export const kavyaJourneys: Record<string, JourneyShowcase> = Object.fromEntries(
  [mornings, labels, japanese].map((journey) => [journey.id, journey]),
);

const id = (n: number) => `5f1d6c1e-2f63-4f0b-8f4a-1f6d5e7a9b${String(n).padStart(2, "0")}`;
const shown = { isVisible: true, layout: { width: "full" } } as const;
const half = { isVisible: true, layout: { width: "half" } } as const;

const widgets: Widget[] = [
  {
    ...shown, id: id(1), type: "links", journeyId: null,
    config: {
      display: "tiles",
      items: [
        { id: "tins", url: "https://example.com/tins", title: "Order the tins", note: "Six in a box" },
        { id: "ig", url: "https://www.instagram.com/kavya.makes", title: "Instagram", note: "@kavya.makes" },
        { id: "yt", url: "https://www.youtube.com/@kavyamakes", title: "YouTube", note: "@kavyamakes" },
        { id: "in", url: "https://www.linkedin.com/in/kavyamenon", title: "LinkedIn", note: "kavyamenon" },
      ],
    },
  },
  {
    ...shown, id: id(2), type: "journey", journeyId: mornings.id,
    config: { style: "strip", count: 4, numbers: true, dates: false, fromStart: false },
  },
  {
    ...half, id: id(3), type: "project", journeyId: null,
    config: { title: "Tea tins for Nilgiri Hill", summary: "Three blends, one shelf.", year: "2026", path: "/samples/tins-tile.svg", alt: "Three tea tins", url: "" },
  },
  {
    ...half, id: id(4), type: "image", journeyId: null,
    config: { path: "/samples/lake.jpg", alt: "Sunrise over a lake", caption: "Half past six", url: "" },
  },
  {
    ...shown, id: id(5), type: "journey", journeyId: labels.id,
    config: { style: "fan", count: 4, numbers: true, dates: false, fromStart: false },
  },
  {
    ...shown, id: id(6), type: "text", journeyId: null,
    config: { heading: "Work with me", body: "I take on two packaging projects a season. Tell me what's inside the box and I'll think about the outside." },
  },
  {
    ...shown, id: id(7), type: "journey", journeyId: japanese.id,
    config: { style: "list", count: 3, numbers: true, dates: true, fromStart: false },
  },
];

export function kavya(look: LookId): PageContent {
  return {
    displayName: "Kavya Menon",
    bio: "I design packaging in Kochi. This year I’m also learning to run.",
    avatarPath: "/samples/b0.svg",
    appearance: { look, picture: look === "night" ? "/samples/palm-wide.jpg" : look === "letter" || look === "poster" ? "/samples/lake.jpg" : null },
    widgets,
  };
}

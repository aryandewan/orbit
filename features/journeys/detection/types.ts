/** What the engine reads. `id` is Orbit's id, `sourceId` is Instagram's. */
export type DetectableReel = {
  id: string;
  sourceId: string;
  caption: string | null;
  publishedAt: string;
};

export type EpisodeLabel =
  | "Day"
  | "Week"
  | "Month"
  | "Episode"
  | "Part"
  | "Chapter"
  | "Volume"
  | "Lesson"
  | "Session"
  | "Attempt"
  | "No.";

export type Marker = { label: EpisodeLabel; number: number; total: number | null };

/** Everything Orbit remembers about how a series announces itself. */
export type SeriesSignature = {
  version: 1;
  /** Words with nothing between them: "roadtoradiant". Matches text and hashtags alike. */
  key: string;
  /** The same name as separate words. Empty for a series known only by its numbers. */
  words: string[];
  label: EpisodeLabel | null;
  total: number | null;
  /** Hashtags this series uses and the rest of the account mostly doesn't. */
  tags: string[];
};

export type Reason =
  // About a whole series
  | { code: "numbers_in_order"; label: EpisodeLabel; from: number; to: number; count: number }
  | { code: "same_name"; name: string; count: number }
  | { code: "same_opening"; name: string; count: number }
  | { code: "steady_rhythm"; days: number }
  | { code: "only_numbers"; label: EpisodeLabel }
  // About one Reel
  | { code: "name_in_caption" }
  | { code: "name_opens_caption" }
  | { code: "name_in_hashtag" }
  | { code: "name_almost" }
  | { code: "number_fits"; label: EpisodeLabel; number: number }
  | { code: "number_out_of_place"; label: EpisodeLabel; number: number }
  | { code: "same_total"; total: number }
  | { code: "shared_hashtag"; tag: string }
  | { code: "no_number" };

export type Verdict = "strong" | "unsure" | "unrelated";

export type ReelMatch = {
  confidence: number;
  verdict: Verdict;
  reasons: Reason[];
  marker: Marker | null;
};

export type DetectedSeries = {
  signature: SeriesSignature;
  title: string;
  confidence: number;
  reasons: Reason[];
  reels: Array<ReelMatch & { id: string; verdict: "strong" | "unsure" }>;
};

/** An episode already in a journey. Used to judge whether a number fits. */
export type Anchor = { publishedAt: string; number: number | null };

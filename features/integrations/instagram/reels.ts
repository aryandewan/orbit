import { z } from "zod";
import { extractHashtags } from "@/features/journeys/detection/text";
import { isInstagramCover, isInstagramPermalink } from "@/lib/security/urls";

/** One Reel, checked and ready to store. Field names match upsert_media_batch. */
export type ImportedReel = {
  provider_media_id: string;
  media_type: string;
  media_product_type: "REELS";
  caption: string | null;
  hashtags: string[];
  permalink: string;
  thumbnail_url: string | null;
  published_at: string;
};

const mediaSchema = z.object({
  id: z.string().regex(/^\d{1,40}$/),
  caption: z.string().optional(),
  media_type: z.string().max(40),
  media_product_type: z.string().max(40).optional(),
  thumbnail_url: z.string().optional(),
  permalink: z.string(),
  timestamp: z.string(),
});

/** Meta writes "+0000", which not every date parser accepts. */
export function parseMetaTimestamp(value: string): Date | null {
  const date = new Date(value.replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Postgres refuses null characters, and captions never need them. */
function cleanCaption(caption: string | undefined): string | null {
  const text = caption?.replaceAll("\u0000", "").slice(0, 5000).trim();
  return text || null;
}

export type PageReading = {
  reels: ImportedReel[];
  /** Oldest thing on the page, of any kind. Tells an incremental sync when to stop. */
  oldest: Date | null;
  skipped: number;
  /** True when Meta left out the field Orbit needs to recognise a Reel. */
  missingProductType: boolean;
};

/**
 * Keeps Reels and nothing else. `media_type: VIDEO` isn't enough, because
 * other kinds of post can be videos too.
 */
export function readMediaPage(items: unknown[]): PageReading {
  const reels: ImportedReel[] = [];
  let oldest: Date | null = null;
  let skipped = 0;
  let readable = 0;
  let withProductType = 0;

  for (const item of items) {
    const parsed = mediaSchema.safeParse(item);
    const published = parsed.success ? parseMetaTimestamp(parsed.data.timestamp) : null;
    if (!parsed.success || !published) {
      skipped += 1;
      continue;
    }
    const media = parsed.data;
    readable += 1;
    if (media.media_product_type) withProductType += 1;
    if (!oldest || published < oldest) oldest = published;

    if (media.media_product_type !== "REELS") continue;
    if (!isInstagramPermalink(media.permalink)) {
      skipped += 1;
      continue;
    }
    const caption = cleanCaption(media.caption);
    reels.push({
      provider_media_id: media.id,
      media_type: media.media_type,
      media_product_type: "REELS",
      caption,
      hashtags: extractHashtags(caption ?? ""),
      permalink: media.permalink,
      thumbnail_url: isInstagramCover(media.thumbnail_url) ? media.thumbnail_url : null,
      published_at: published.toISOString(),
    });
  }

  return { reels, oldest, skipped, missingProductType: readable > 0 && withProductType === 0 };
}

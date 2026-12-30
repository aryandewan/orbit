import { z } from "zod";
import type { SeriesSignature } from "./types";

export const signatureSchema: z.ZodType<SeriesSignature> = z.object({
  version: z.literal(1),
  key: z.string().max(200),
  words: z.array(z.string()).max(12),
  label: z
    .enum(["Day", "Week", "Month", "Episode", "Part", "Chapter", "Volume", "Lesson", "Session", "Attempt", "No."])
    .nullable(),
  total: z.number().int().nullable(),
  tags: z.array(z.string()).max(10),
});

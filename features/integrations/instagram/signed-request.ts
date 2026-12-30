import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

const payloadSchema = z.object({
  algorithm: z.string().transform((value) => value.toUpperCase()).pipe(z.literal("HMAC-SHA256")),
  user_id: z.union([z.string(), z.number()]).transform(String),
  issued_at: z.number().optional(),
});

/**
 * Checks a `signed_request` from Meta and returns the user it is about.
 * https://developers.facebook.com/docs/apps/delete-data
 */
export function readSignedRequest(value: unknown, appSecret: string): { userId: string } | null {
  if (typeof value !== "string" || value.length > 8192) return null;
  const [signature, payload, extra] = value.split(".");
  if (!signature || !payload || extra !== undefined) return null;

  const expected = createHmac("sha256", appSecret).update(payload).digest();
  const given = Buffer.from(signature, "base64url");
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  try {
    const parsed = payloadSchema.safeParse(JSON.parse(Buffer.from(payload, "base64url").toString("utf8")));
    return parsed.success ? { userId: parsed.data.user_id } : null;
  } catch {
    return null;
  }
}

import { z } from "zod";
import { decryptSecret, encryptSecret, randomToken, safeEqual } from "@/lib/security/crypto";

/**
 * OAuth state, kept in a sealed cookie. A callback is accepted only in the
 * browser that started it, for the same Orbit user, within ten minutes.
 */
export const STATE_COOKIE = "orbit-ig-state";
export const STATE_LIFETIME_SECONDS = 600;
const CONTEXT = "instagram-oauth-state";

export const returnTargets = ["onboarding", "settings"] as const;
export type ReturnTarget = (typeof returnTargets)[number];

const payloadSchema = z.object({
  state: z.string().min(32),
  userId: z.uuid(),
  returnTo: z.enum(returnTargets),
  expires: z.number(),
});

export function issueState(userId: string, returnTo: ReturnTarget, key: string, now = Date.now()) {
  const state = randomToken();
  const payload = { state, userId, returnTo, expires: now + STATE_LIFETIME_SECONDS * 1000 };
  return { state, cookie: encryptSecret(JSON.stringify(payload), CONTEXT, key) };
}

export function checkState(
  input: { cookie: string | undefined; state: string | null; userId: string },
  key: string,
  now = Date.now(),
): { ok: true; returnTo: ReturnTarget } | { ok: false } {
  if (!input.cookie || !input.state) return { ok: false };
  try {
    const payload = payloadSchema.parse(JSON.parse(decryptSecret(input.cookie, CONTEXT, key)));
    if (payload.expires <= now || payload.userId !== input.userId) return { ok: false };
    if (!safeEqual(payload.state, input.state)) return { ok: false };
    return { ok: true, returnTo: payload.returnTo };
  } catch {
    return { ok: false };
  }
}

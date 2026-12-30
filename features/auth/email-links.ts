import "server-only";
import { cookies } from "next/headers";
import { z } from "zod";
import { env } from "@/config/env";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { sessionCookieOptions } from "@/lib/supabase/cookies";

/**
 * Emailed links can be passed on, so opening one never signs in a browser that
 * didn't ask for it. Otherwise someone could send a creator the link to their
 * own account, and the creator would connect Instagram to a stranger's page.
 *
 * Two sealed cookies keep track:
 *   asked  which sign-up or reset this browser started
 *   reset  whose password may be changed here, after opening a reset link
 */
const ASKED = "orbit-asked";
const RESET = "orbit-reset";
const ASKED_SECONDS = 24 * 60 * 60;
const RESET_SECONDS = 15 * 60;

type Asked = { signUp: string } | { reset: string };
const askedSchema = z.object({ what: z.union([z.object({ signUp: z.string() }), z.object({ reset: z.string() })]), expires: z.number() });
const resetSchema = z.object({ userId: z.uuid(), email: z.string(), expires: z.number() });

async function seal(name: string, value: object, seconds: number): Promise<void> {
  const text = JSON.stringify({ ...value, expires: Date.now() + seconds * 1000 });
  const sealed = encryptSecret(text, name, env("encryption").INTEGRATION_ENCRYPTION_KEY);
  (await cookies()).set(name, sealed, { ...sessionCookieOptions, maxAge: seconds });
}

async function open<T extends { expires: number }>(name: string, schema: z.ZodType<T>): Promise<T | null> {
  const sealed = (await cookies()).get(name)?.value;
  if (!sealed) return null;
  try {
    const value = schema.parse(JSON.parse(decryptSecret(sealed, name, env("encryption").INTEGRATION_ENCRYPTION_KEY)));
    return value.expires > Date.now() ? value : null;
  } catch {
    return null;
  }
}

/** Remembers a new account's id, or the email a reset link was sent to. */
export const rememberAsked = (what: Asked) => seal(ASKED, { what }, ASKED_SECONDS);

export async function askedHere(what: Asked): Promise<boolean> {
  const asked = await open(ASKED, askedSchema);
  return asked !== null && JSON.stringify(asked.what) === JSON.stringify(what);
}

export const allowReset = (userId: string, email: string) => seal(RESET, { userId, email }, RESET_SECONDS);
export const readReset = () => open(RESET, resetSchema);
export async function clearReset(): Promise<void> {
  const store = await cookies();
  store.delete(RESET);
  store.delete(ASKED);
}

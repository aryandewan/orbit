import "server-only";
import { headers } from "next/headers";
import { env } from "@/config/env";
import { hmacHex } from "./crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { log } from "@/lib/log";

/**
 * The caller's address. On Vercel `x-forwarded-for` is set by the platform and
 * can't be spoofed. Behind another proxy, make sure it overwrites the header.
 */
export function clientIp(source: Headers): string {
  return (
    source.get("x-vercel-forwarded-for")?.split(",")[0]?.trim() ||
    source.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    source.get("x-real-ip") ||
    "unknown"
  );
}

/** A keyed hash, so addresses never reach the database. */
export function pseudonym(...parts: string[]): string {
  return hmacHex(parts.join("\u0000"), Buffer.from(env("encryption").INTEGRATION_ENCRYPTION_KEY, "base64"));
}

type Limit = { limit: number; windowSeconds: number };

export const limits = {
  signIn: { limit: 10, windowSeconds: 600 },
  signInFrom: { limit: 60, windowSeconds: 600 },
  signInTo: { limit: 40, windowSeconds: 600 },
  signUp: { limit: 6, windowSeconds: 3600 },
  passwordCheck: { limit: 8, windowSeconds: 900 },
  export: { limit: 10, windowSeconds: 3600 },
  passwordEmail: { limit: 5, windowSeconds: 3600 },
  passwordEmailFrom: { limit: 20, windowSeconds: 3600 },
  emailsTo: { limit: 10, windowSeconds: 3600 },
  usernameCheck: { limit: 60, windowSeconds: 60 },
  upload: { limit: 40, windowSeconds: 3600 },
  connect: { limit: 10, windowSeconds: 600 },
  manualSync: { limit: 4, windowSeconds: 3600 },
  report: { limit: 5, windowSeconds: 3600 },
  deletionLookup: { limit: 30, windowSeconds: 600 },
  events: { limit: 120, windowSeconds: 60 },
} satisfies Record<string, Limit>;

/** Returns true when the call may go ahead. */
export async function allow(rule: keyof typeof limits, subject: string): Promise<boolean> {
  const { limit, windowSeconds } = limits[rule];
  const { data, error } = await createAdminClient().rpc("consume_rate_limit", {
    p_key: `${rule}:${pseudonym(subject)}`,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    // Fail closed: these limits protect passwords, email and Meta's quota.
    log("error", "rate_limit.failed", { rule, code: error.code });
    return false;
  }
  return data === true;
}

export async function allowByIp(rule: keyof typeof limits, extra = ""): Promise<boolean> {
  return allow(rule, `${clientIp(await headers())}|${extra}`);
}

/**
 * Three limits at once: this address trying this email, this address trying
 * any email, and anyone trying this email. The last one is loose, so that a
 * stranger can't easily lock someone out.
 */
export async function allowForEmail(rule: "signIn" | "passwordEmail", email: string): Promise<boolean> {
  const ip = clientIp(await headers());
  const allowed = await Promise.all([
    allow(rule, `${ip}|${email}`),
    allow(`${rule}From`, ip),
    allow(rule === "signIn" ? "signInTo" : "emailsTo", email),
  ]);
  return allowed.every(Boolean);
}

export const TOO_MANY = "That's a lot of tries in a row. Wait a few minutes and try again.";

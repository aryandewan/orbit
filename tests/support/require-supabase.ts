import { loadEnvFile } from "node:process";

/**
 * These tests create and delete users, so they only ever run against the
 * local Supabase stack. Anything else is refused.
 */
export default async function setup() {
  try {
    loadEnvFile(".env.local");
  } catch {
    // Fall through to the check below, which explains what is missing.
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!url || !["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
    throw new Error("Integration tests need the local Supabase stack. Run `npm run db:start` and fill in .env.local.");
  }
  const response = await fetch(`${url}/auth/v1/health`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
  }).catch(() => null);
  if (!response?.ok) throw new Error("Local Supabase isn't answering. Run `npm run db:start`.");
}

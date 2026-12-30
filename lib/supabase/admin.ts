import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "@/config/env";
import type { Database } from "@/types/database";

/**
 * Bypasses row level security. Use it only for work no signed-in user may do
 * directly: syncing, credentials, rate limits, visitor events, deletion. Every
 * caller must have established whose data it is touching first.
 */
export function createAdminClient() {
  return createClient<Database>(
    env("supabase").NEXT_PUBLIC_SUPABASE_URL,
    env("supabaseAdmin").SUPABASE_SECRET_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
}

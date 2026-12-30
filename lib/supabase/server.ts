import "server-only";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { env } from "@/config/env";
import type { Database } from "@/types/database";
import { sessionCookieOptions } from "./cookies";

/** Acts as the signed-in person. Row level security applies to everything. */
export async function createSessionClient() {
  const store = await cookies();
  // The client checks token expiry against the clock, which must happen at
  // request time and never while a page is being prerendered.
  await io();
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY } = env("supabase");
  return createServerClient<Database>(NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(items) {
        try {
          for (const { name, value, options } of items) store.set(name, value, options);
        } catch {
          // Server Components can't write cookies. proxy.ts refreshes the
          // session before they render, so nothing is lost here.
        }
      },
    },
  });
}

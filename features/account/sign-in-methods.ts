import "server-only";
import type { createSessionClient } from "@/lib/supabase/server";

/** False for people who only ever came in with Google. */
export async function hasPassword(supabase: Awaited<ReturnType<typeof createSessionClient>>): Promise<boolean> {
  const { data, error } = await supabase.auth.getUser();
  // When in doubt, ask for the password.
  if (error || !data.user) return true;
  return data.user.identities?.some((identity) => identity.provider === "email") ?? true;
}

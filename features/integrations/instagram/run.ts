import "server-only";
import { revalidatePage } from "@/features/profiles/cache-tags";
import { errorName, log } from "@/lib/log";
import { createAdminClient } from "@/lib/supabase/admin";
import { graphFromEnv, isInstagramConfigured } from "./credentials";
import { runSyncJob, type SyncOutcome } from "./sync";

/** Runs one job (or the next one due) and refreshes the public pages it touched. */
export async function runAndRefresh(jobId?: string): Promise<SyncOutcome | null> {
  if (!isInstagramConfigured()) return null;
  try {
    const admin = createAdminClient();
    const outcome = await runSyncJob({ admin, graph: graphFromEnv() }, jobId);
    if (outcome?.publicChange) await refreshPublicPages(outcome.profileId);
    return outcome;
  } catch (error) {
    log("error", "sync.run_failed", { code: errorName(error) });
    return null;
  }
}

export async function refreshPublicPages(profileId: string): Promise<void> {
  const { data } = await createAdminClient().from("profiles").select("username").eq("id", profileId).maybeSingle();
  revalidatePage(data?.username);
}

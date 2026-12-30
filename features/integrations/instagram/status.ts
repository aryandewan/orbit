import "server-only";
import type { createSessionClient } from "@/lib/supabase/server";

type Db = Awaited<ReturnType<typeof createSessionClient>>;

export type AccountStatus = "active" | "needs_reauth" | "disconnected";
export type SyncStatus = {
  account: {
    id: string;
    username: string;
    status: AccountStatus;
    errorCode: string | null;
    syncEnabled: boolean;
    autoAddEpisodes: boolean;
    suggestJourneys: boolean;
    connectedAt: string;
    lastCheckedAt: string | null;
    lastSyncedAt: string | null;
    nextSyncAt: string | null;
  };
  job: {
    id: string;
    status: "queued" | "running" | "paused" | "succeeded" | "failed" | "cancelled";
    kind: "full" | "incremental";
    trigger: "connect" | "schedule" | "manual";
    itemsSeen: number;
    reelsSeen: number;
    reelsNew: number;
    episodesAdded: number;
    errorCode: string | null;
    runAfter: string;
    finishedAt: string | null;
  } | null;
};

export type PastSync = { id: string; at: string; status: string; reelsNew: number; reelsRemoved: number; episodesAdded: number; errorCode: string | null };

/** The latest checks of one account, newest first. */
export async function loadPastSyncs(db: Db, accountId: string, count = 6): Promise<PastSync[]> {
  const { data, error } = await db
    .from("sync_jobs")
    .select("id, status, reels_new, reels_removed, episodes_added, error_code, created_at, finished_at")
    .eq("connected_account_id", accountId)
    .order("created_at", { ascending: false })
    .limit(count);
  if (error) throw new Error("Could not load past checks", { cause: error });
  return data.map((row) => ({
    id: row.id,
    at: row.finished_at ?? row.created_at,
    status: row.status,
    reelsNew: row.reels_new,
    reelsRemoved: row.reels_removed,
    episodesAdded: row.episodes_added,
    errorCode: row.error_code,
  }));
}

/** Read as the creator, so row level security limits it to their own account. */
export async function getSyncStatus(db: Db): Promise<SyncStatus | null> {
  const { data: accounts, error } = await db
    .from("connected_accounts")
    .select("*")
    .order("connected_at", { ascending: false });
  if (error) throw new Error("Could not load the Instagram connection", { cause: error });
  const account = accounts.find((row) => row.status !== "disconnected") ?? accounts[0];
  if (!account) return null;

  const { data: job } = await db
    .from("sync_jobs")
    .select("*")
    .eq("connected_account_id", account.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  return {
    account: {
      id: account.id,
      username: account.username,
      status: account.status as AccountStatus,
      errorCode: account.last_error_code,
      syncEnabled: account.sync_enabled,
      autoAddEpisodes: account.auto_add_episodes,
      suggestJourneys: account.suggest_journeys,
      connectedAt: account.connected_at,
      lastCheckedAt: account.last_checked_at,
      lastSyncedAt: account.last_synced_at,
      nextSyncAt: account.next_sync_at,
    },
    job: job && {
      id: job.id,
      status: job.status as NonNullable<SyncStatus["job"]>["status"],
      kind: job.kind as "full" | "incremental",
      trigger: job.trigger as "connect" | "schedule" | "manual",
      itemsSeen: job.items_seen,
      reelsSeen: job.reels_seen,
      reelsNew: job.reels_new,
      episodesAdded: job.episodes_added,
      errorCode: job.error_code,
      runAfter: job.run_after,
      finishedAt: job.finished_at,
    },
  };
}

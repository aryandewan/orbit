import "server-only";
import { syncConfig } from "@/config/sync";
import { runDetection } from "@/features/journeys/run-detection";
import { errorName, log } from "@/lib/log";
import type { createAdminClient } from "@/lib/supabase/admin";
import type { Json, Tables, TablesUpdate } from "@/types/database";
import { openToken } from "./credentials";
import { GraphError } from "./errors";
import type { GraphClient } from "./graph";
import { readMediaPage } from "./reels";

type Admin = ReturnType<typeof createAdminClient>;
type Job = Tables<"sync_jobs">;

export type SyncDeps = {
  admin: Admin;
  graph: GraphClient;
  now?: () => number;
  budgetMs?: number;
};

export type SyncOutcome = {
  jobId: string;
  profileId: string;
  status: Job["status"] | "lost";
  /** Whether anything a visitor can see may have changed. */
  publicChange: boolean;
};

class LostLease extends Error {}

const inFuture = (now: number, seconds: number) => new Date(now + seconds * 1000).toISOString();

/**
 * Runs one sync job, or as much of it as fits in the time budget.
 *
 * Progress is saved after every page, so a run that is cut off resumes where
 * it stopped. Every write checks that this worker still holds the job: if the
 * creator disconnects or the lease passes to someone else, it stops quietly.
 */
export async function runSyncJob(deps: SyncDeps, jobId?: string): Promise<SyncOutcome | null> {
  const { admin } = deps;
  const { data: claimed, error } = await admin.rpc("claim_sync_job", {
    p_lease_seconds: syncConfig.leaseSeconds,
    ...(jobId ? { p_job_id: jobId } : {}),
  });
  if (error) throw Object.assign(new Error("Could not claim a sync job"), { code: error.code });
  const job = claimed?.[0];
  if (!job) return null;

  const outcome = (status: SyncOutcome["status"], publicChange = false): SyncOutcome => ({
    jobId: job.id,
    profileId: job.profile_id,
    status,
    publicChange,
  });

  try {
    return await work(deps, job, outcome);
  } catch (cause) {
    if (cause instanceof LostLease) return outcome("lost");
    return outcome(await recover(deps, job, cause));
  }
}

async function saveJob(admin: Admin, job: Job, changes: TablesUpdate<"sync_jobs">): Promise<void> {
  const { data, error } = await admin
    .from("sync_jobs")
    .update(changes)
    .eq("id", job.id)
    .eq("status", "running")
    .eq("attempts", job.attempts)
    .select("id");
  if (error) throw Object.assign(new Error("Could not save sync progress"), { code: error.code });
  if (!data?.length) throw new LostLease();
}

async function saveAccount(admin: Admin, job: Job, changes: TablesUpdate<"connected_accounts">) {
  const { error } = await admin
    .from("connected_accounts")
    .update(changes)
    .eq("id", job.connected_account_id)
    .neq("status", "disconnected");
  if (error) throw Object.assign(new Error("Could not save the account"), { code: error.code });
}

async function work(
  deps: SyncDeps,
  job: Job,
  outcome: (status: SyncOutcome["status"], publicChange?: boolean) => SyncOutcome,
): Promise<SyncOutcome> {
  const { admin, graph } = deps;
  const now = deps.now ?? Date.now;
  const deadline = now() + (deps.budgetMs ?? syncConfig.runBudgetMs);

  const { data: account } = await admin
    .from("connected_accounts")
    .select("id, provider_account_id, status, auto_add_episodes, suggest_journeys, instagram_credentials(token_ciphertext)")
    .eq("id", job.connected_account_id)
    .maybeSingle();
  if (!account || account.status !== "active" || !account.instagram_credentials) {
    await saveJob(admin, job, { status: "cancelled", finished_at: new Date(now()).toISOString() });
    return outcome("cancelled");
  }
  const token = openToken(account.instagram_credentials.token_ciphertext, account.id);

  // An incremental check stops at the newest Reel Orbit already had when the
  // job began. Reels this job has just added don't count.
  let newestKnown = 0;
  if (job.kind === "incremental") {
    const { data: newest } = await admin
      .from("media_items")
      .select("published_at")
      .eq("connected_account_id", account.id)
      .lt("created_at", job.started_at ?? new Date(now()).toISOString())
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    newestKnown = newest ? Date.parse(newest.published_at) : 0;
  }

  const totals = {
    pages_fetched: job.pages_fetched,
    items_seen: job.items_seen,
    reels_seen: job.reels_seen,
    reels_new: job.reels_new,
    reels_updated: job.reels_updated,
  };
  let cursor = job.page_cursor;
  let finished = false;

  while (!finished) {
    if (now() >= deadline) {
      await saveJob(admin, job, { ...totals, page_cursor: cursor, status: "queued", lease_expires_at: null });
      return outcome("queued", totals.reels_new > job.reels_new);
    }

    const page = await graph.mediaPage(token, account.provider_account_id, cursor);
    const reading = readMediaPage(page.items);
    if (reading.missingProductType) {
      // Without this field Reels can't be told apart, and guessing would
      // import photos and stories. Better to stop and say so.
      throw new GraphError("unexpected", "product_type_missing");
    }

    if (reading.reels.length > 0) {
      const { data, error } = await admin
        .rpc("upsert_media_batch", {
          p_account_id: account.id,
          p_profile_id: job.profile_id,
          p_items: reading.reels as unknown as Json,
        })
        .single();
      if (error) throw Object.assign(new Error("Could not save Reels"), { code: error.code });
      totals.reels_new += data.inserted ?? 0;
      totals.reels_updated += data.updated ?? 0;
    }
    totals.pages_fetched += 1;
    totals.items_seen += page.items.length;
    totals.reels_seen += reading.reels.length;
    cursor = page.nextCursor;

    const reachedKnown = job.kind === "incremental" && reading.oldest !== null && reading.oldest.getTime() <= newestKnown;
    finished = cursor === null || reachedKnown || totals.pages_fetched >= syncConfig.maxPages;

    await saveJob(admin, job, {
      ...totals,
      page_cursor: cursor,
      failures: 0,
      error_code: null,
      lease_expires_at: inFuture(now(), syncConfig.leaseSeconds),
    });
    if (!finished && page.usage.percent >= syncConfig.usageCeilingPercent) {
      throw new GraphError("rate_limited", "usage_ceiling", page.usage.retryAfterSeconds);
    }
  }

  // Only a pass that reached the very end proves that a Reel is gone.
  const complete = job.kind === "full" && cursor === null;
  let removed = 0;
  if (complete && job.started_at) {
    const { data, error } = await admin.rpc("finish_full_pass", {
      p_account_id: account.id,
      p_started_at: job.started_at,
    });
    if (error) throw Object.assign(new Error("Could not finish the pass"), { code: error.code });
    removed = data ?? 0;
  }

  const detection = await runDetection(admin, {
    id: account.id,
    profileId: job.profile_id,
    autoAdd: account.auto_add_episodes,
    suggest: account.suggest_journeys,
  });

  const finishedAt = new Date(now()).toISOString();
  await saveJob(admin, job, {
    ...totals,
    page_cursor: null,
    status: "succeeded",
    reels_removed: removed,
    episodes_added: detection.episodesAdded,
    finished_at: finishedAt,
    lease_expires_at: null,
  });
  await saveAccount(admin, job, {
    last_checked_at: finishedAt,
    last_synced_at: finishedAt,
    last_error_code: null,
    next_sync_at: inFuture(now(), syncConfig.intervalMinutes() * 60),
    ...(complete ? { last_full_sync_at: finishedAt } : {}),
  });
  log("info", "sync.succeeded", {
    job: job.id,
    kind: job.kind,
    pages: totals.pages_fetched,
    reels: totals.reels_seen,
    added: totals.reels_new,
    episodes: detection.episodesAdded,
  });

  return outcome(
    "succeeded",
    complete || removed > 0 || totals.reels_updated > 0 || detection.episodesAdded > 0 || detection.numbersChanged > 0,
  );
}

/** Decides what a failure means for the job and the account. */
async function recover(deps: SyncDeps, job: Job, cause: unknown): Promise<SyncOutcome["status"]> {
  const { admin } = deps;
  const now = (deps.now ?? Date.now)();
  const nowIso = new Date(now).toISOString();
  const kind = cause instanceof GraphError ? cause.kind : "internal";
  const code = cause instanceof GraphError ? cause.code : errorName(cause);
  log(kind === "internal" ? "error" : "warn", "sync.stopped", { job: job.id, kind, code });

  try {
    if (kind === "rate_limited") {
      const suggested = cause instanceof GraphError ? cause.retryAfterSeconds : null;
      const wait = Math.min(Math.max(suggested ?? 900, 300), 6 * 3600);
      await saveJob(admin, job, {
        status: "paused",
        error_code: "rate_limited",
        run_after: inFuture(now, wait),
        lease_expires_at: null,
      });
      await saveAccount(admin, job, { last_checked_at: nowIso, last_error_code: "rate_limited" });
      return "paused";
    }

    if (kind === "auth" || kind === "permission") {
      await saveJob(admin, job, { status: "failed", error_code: kind, finished_at: nowIso, lease_expires_at: null });
      await saveAccount(admin, job, {
        status: "needs_reauth",
        last_checked_at: nowIso,
        last_error_code: kind,
        next_sync_at: null,
      });
      // A refused token is no use to anyone. Reconnecting makes a new one.
      await admin.from("instagram_credentials").delete().eq("connected_account_id", job.connected_account_id);
      return "failed";
    }

    const failures = job.failures + 1;
    if (failures >= syncConfig.maxFailures || kind === "unexpected") {
      await saveJob(admin, job, {
        status: "failed",
        failures,
        error_code: code.slice(0, 60),
        finished_at: nowIso,
        lease_expires_at: null,
      });
      await saveAccount(admin, job, {
        last_checked_at: nowIso,
        last_error_code: kind === "transient" ? "unavailable" : "failed",
        next_sync_at: inFuture(now, syncConfig.intervalMinutes() * 60),
      });
      return "failed";
    }

    await saveJob(admin, job, {
      status: "queued",
      failures,
      error_code: code.slice(0, 60),
      // An expired cursor means starting the pass over. Re-reading is harmless.
      ...(kind === "bad_cursor" ? { page_cursor: null } : {}),
      run_after: inFuture(now, Math.min(30 * 2 ** (failures - 1), 900)),
      lease_expires_at: null,
    });
    return "queued";
  } catch (error) {
    if (error instanceof LostLease) return "lost";
    log("error", "sync.recover_failed", { job: job.id, code: errorName(error) });
    return "lost";
  }
}

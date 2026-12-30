import type { NextRequest } from "next/server";
import { env, isConfigured } from "@/config/env";
import { syncConfig } from "@/config/sync";
import { isInstagramConfigured } from "@/features/integrations/instagram/credentials";
import { runAndRefresh } from "@/features/integrations/instagram/run";
import { log } from "@/lib/log";
import { safeEqual } from "@/lib/security/crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 300;
const RUN_FOR_MS = 200_000;
const WORKERS = 4;

function authorized(request: NextRequest): boolean {
  if (!isConfigured("jobs")) return false;
  const given = request.headers.get("authorization") ?? "";
  // Vercel Cron sends CRON_SECRET. Other schedulers use SYNC_JOB_SECRET.
  return [env("jobs").SYNC_JOB_SECRET, process.env.CRON_SECRET]
    .filter((secret): secret is string => Boolean(secret && secret.length >= 32))
    .some((secret) => safeEqual(given, `Bearer ${secret}`));
}

/** The scheduled job: queue what's due, work through it, tidy up. */
export async function GET(request: NextRequest) {
  if (!authorized(request)) return new Response("Not found", { status: 404 });
  const started = Date.now();
  const admin = createAdminClient();

  const { error: tidyError } = await admin.rpc("run_maintenance");
  if (tidyError) log("error", "cron.maintenance", { code: tidyError.code });
  if (!isInstagramConfigured()) return Response.json({ queued: 0, finished: 0 });

  const { data: queued, error } = await admin.rpc("enqueue_due_syncs", {
    p_full_after: `${syncConfig.fullPassHours} hours`,
    p_limit: 500,
  });
  if (error) {
    log("error", "cron.enqueue", { code: error.code });
    return Response.json({ error: "enqueue_failed" }, { status: 500 });
  }

  let finished = 0;
  await Promise.all(
    Array.from({ length: WORKERS }, async () => {
      while (Date.now() - started < RUN_FOR_MS) {
        const outcome = await runAndRefresh();
        if (!outcome) return;
        finished += 1;
      }
    }),
  );
  log("info", "cron.sync", { queued, runs: finished, ms: Date.now() - started });
  return Response.json({ queued, finished });
}

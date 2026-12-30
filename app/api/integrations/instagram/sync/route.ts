import { after, type NextRequest } from "next/server";
import { getUser } from "@/features/auth/session";
import { runAndRefresh } from "@/features/integrations/instagram/run";
import { getSyncStatus } from "@/features/integrations/instagram/status";
import { fail } from "@/lib/result";
import { allow } from "@/lib/security/request";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";

export const maxDuration = 60;
const headers = { "Cache-Control": "private, no-store" };

/** How the sync is going, plus the newest covers to show while it runs. */
export async function GET() {
  const user = await getUser();
  if (!user) return Response.json(fail("signed_out", "Sign in again to carry on."), { status: 401, headers });

  const db = await createSessionClient();
  const status = await getSyncStatus(db);
  // While someone is watching, keep a long import moving instead of leaving
  // the next part to the scheduled job. Only one worker can hold it.
  if (status?.job?.status === "queued" && Date.parse(status.job.runAfter) <= Date.now()) {
    const { id } = status.job;
    after(() => runAndRefresh(id));
  }

  const { data: covers } = status
    ? await db
        .from("media_items")
        .select("id, thumbnail_url")
        .eq("connected_account_id", status.account.id)
        .order("published_at", { ascending: false })
        .limit(24)
    : { data: [] };
  return Response.json(
    { ok: true, data: { status, covers: (covers ?? []).map((row) => ({ id: row.id, url: row.thumbnail_url })) } },
    { headers },
  );
}

/** "Check now". Limited, because it spends the creator's own Meta quota. */
export async function POST(request: NextRequest) {
  // Cookies are SameSite=Lax already. This also stops same-site surprises.
  if (request.headers.get("sec-fetch-site") !== "same-origin") {
    return Response.json(fail("forbidden", "That didn't come from Orbit."), { status: 403, headers });
  }
  const user = await getUser();
  if (!user) return Response.json(fail("signed_out", "Sign in again to carry on."), { status: 401, headers });

  const status = await getSyncStatus(await createSessionClient());
  if (!status || status.account.status !== "active") {
    return Response.json(fail("not_connected", "Connect Instagram first."), { status: 409, headers });
  }
  if (status.job && ["queued", "running", "paused"].includes(status.job.status)) {
    return Response.json({ ok: true, data: { jobId: status.job.id } }, { status: 202, headers });
  }
  if (!(await allow("manualSync", user.id))) {
    return Response.json(
      fail("rate_limited", "You've checked a few times already. Orbit looks again by itself within the hour."),
      { status: 429, headers },
    );
  }

  const { data: jobId, error } = await createAdminClient().rpc("enqueue_sync_job", {
    p_account_id: status.account.id,
    p_kind: status.account.lastSyncedAt ? "incremental" : "full",
    p_trigger: "manual",
  });
  if (error || !jobId) {
    return Response.json(fail("unavailable", "Orbit couldn't start checking. Try again."), { status: 503, headers });
  }
  after(() => runAndRefresh(jobId));
  return Response.json({ ok: true, data: { jobId } }, { status: 202, headers });
}

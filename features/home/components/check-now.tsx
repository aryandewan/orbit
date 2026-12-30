"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { TimeAgo } from "@/components/time-ago";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { isBusy, requestSync, useSyncStatus } from "@/features/integrations/instagram/components/use-sync-status";
import type { SyncStatus } from "@/features/integrations/instagram/status";

/** Starts a check and keeps an eye on it. */
export function useCheckNow(initial: SyncStatus) {
  const router = useRouter();
  const [starting, setStarting] = useState(false);
  const { status, watch } = useSyncStatus({ status: initial, covers: [] }, () => router.refresh());

  async function check() {
    setStarting(true);
    const problem = await requestSync();
    setStarting(false);
    if (problem) toast(problem);
    else watch();
  }
  return { status: status ?? initial, busy: starting || isBusy(status), check };
}

/** When Orbit last looked at Instagram, and a way to look again. */
export function CheckNow({ status: initial }: { status: SyncStatus }) {
  const { status, busy, check } = useCheckNow(initial);
  const { job } = status;
  const last = status.account.lastCheckedAt;

  return (
    <div className="flex min-h-14 items-center justify-between gap-3 rounded-2xl bg-card py-1.5 pr-1.5 pl-[18px] max-nav:w-full">
      <p role="status" className="flex items-center gap-3">
        <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${job?.status === "failed" ? "bg-destructive" : "bg-[#2aa052]"}`} />
        <span>
          {busy ? (
            job?.status === "paused" ? "Taking a break for Instagram’s limits" : "Checking Instagram…"
          ) : job?.status === "failed" ? (
            "Last check didn’t finish"
          ) : last ? (
            <>
              Checked <TimeAgo iso={last} />
            </>
          ) : (
            "Not checked yet"
          )}
        </span>
      </p>
      <Button variant="secondary" size="sm" disabled={busy} onClick={check}>
        Check now
      </Button>
    </div>
  );
}

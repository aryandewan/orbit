"use client";

import { useEffect, useRef, useState } from "react";
import type { ActionResult } from "@/lib/result";
import type { SyncStatus } from "../status";

export type SyncSnapshot = { status: SyncStatus | null; covers: { id: string; url: string | null }[] };

export const isBusy = (status: SyncStatus | null) =>
  status?.job ? ["queued", "running", "paused"].includes(status.job.status) : false;

/** Asks how the sync is going while there is something to wait for. */
export function useSyncStatus(initial: SyncSnapshot, onFinished?: () => void) {
  const [snapshot, setSnapshot] = useState(initial);
  const [lost, setLost] = useState(false);
  const [watching, setWatching] = useState(isBusy(initial.status));
  // The page was rendered again with something newer than the last answer.
  const [given, setGiven] = useState(initial.status);
  if (given !== initial.status) {
    setGiven(initial.status);
    setSnapshot((now) => ({ ...now, status: initial.status }));
    if (isBusy(initial.status)) setWatching(true);
  }
  const finished = useRef(onFinished);
  useEffect(() => {
    finished.current = onFinished;
  });

  useEffect(() => {
    if (!watching) return;
    let timer: ReturnType<typeof setTimeout>;
    let stopped = false;
    const ask = async () => {
      let wait = 2000;
      try {
        const response = await fetch("/api/integrations/instagram/sync", { cache: "no-store" });
        const body: ActionResult<SyncSnapshot> = await response.json();
        if (stopped) return;
        if (body.ok) {
          setLost(false);
          setSnapshot(body.data);
          if (!isBusy(body.data.status)) {
            setWatching(false);
            finished.current?.();
            return;
          }
          if (body.data.status?.job?.status === "paused") wait = 20_000;
        } else {
          setLost(true);
          wait = 8000;
        }
      } catch {
        if (stopped) return;
        setLost(true);
        wait = 8000;
      }
      timer = setTimeout(ask, document.hidden ? wait * 5 : wait);
    };
    timer = setTimeout(ask, 800);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [watching]);

  return { ...snapshot, lost, watch: () => setWatching(true) };
}

/** Starts "Check now" and hands back what to say if it can't. */
export async function requestSync(): Promise<string | null> {
  try {
    const response = await fetch("/api/integrations/instagram/sync", { method: "POST" });
    const body: ActionResult = await response.json();
    return body.ok ? null : body.message;
  } catch {
    return "Orbit couldn't start checking. Look at your connection and try again.";
  }
}

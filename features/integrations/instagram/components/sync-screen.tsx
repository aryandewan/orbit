"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flow, FlowTitle } from "@/components/flow";
import { buttonVariants } from "@/components/ui/button";
import type { From } from "./connect-screen";
import { useSyncStatus, type SyncSnapshot } from "./use-sync-status";
import { Cover } from "@/features/widgets/renderers/cover";

/** Reels arriving, and what it means when they don't. */
export function SyncScreen({ initial, from }: { initial: SyncSnapshot; from: From }) {
  const router = useRouter();
  const { status, covers, lost } = useSyncStatus(initial, () => router.replace(`/onboarding/instagram?from=${from}&view=found`));
  const job = status?.job;
  const onward = (
    <Link href={from === "settings" ? "/dashboard" : "/onboarding?step=identity"} className={buttonVariants()}>
      {from === "settings" ? "Go to Home" : "Carry on setting up"}
    </Link>
  );
  const count = job?.reelsSeen ?? 0;

  return (
    <Flow
      stage={
        <div aria-hidden className="grid w-full grid-cols-4 gap-2 self-start p-5 nav:grid-cols-6 nav:p-8">
          {Array.from({ length: 24 }, (_, index) => covers[index] ?? null).map((cover, index) => (
            <span
              key={cover?.id ?? `empty-${index}`}
              className="aspect-[3/4] overflow-hidden rounded-[10px] bg-[#dcdcdc] [&_.cv]:block [&_.cv]:size-full [&_img]:size-full [&_img]:object-cover"
            >
              {cover ? <Cover url={cover.url} mark="" eager /> : null}
            </span>
          ))}
        </div>
      }
    >
      {job?.status === "paused" ? (
        <FlowTitle
          lead={`Instagram limits how fast apps can read. Orbit has ${count} ${count === 1 ? "Reel" : "Reels"} and picks up again at ${clock(job.runAfter)}, by itself.`}
        >
          Taking a short break
        </FlowTitle>
      ) : (
        <>
          <p className="text-[96px] leading-none font-medium tracking-[-0.07em] nav:text-[150px]" aria-hidden>
            {count}
          </p>
          <FlowTitle lead="You can close this and carry on. Orbit will keep going and show you what it finds on Home.">Bringing in your Reels</FlowTitle>
          <p role="status" className="sr-only">
            {count} Reels so far
          </p>
        </>
      )}
      {lost ? <p className="text-muted-foreground">We lost touch for a moment. Still trying.</p> : null}
      <div className="flex flex-wrap gap-2">{onward}</div>
    </Flow>
  );
}

const clock = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

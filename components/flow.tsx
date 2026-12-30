import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Wordmark } from "@/components/brand/logo";

/** The two-part screen used for signing in and setting up. */
export function Flow({
  aside,
  children,
  stage,
}: {
  aside?: ReactNode;
  children: ReactNode;
  stage: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center justify-between px-5 py-2.5 text-base nav:px-10 nav:py-3.5">
        <Link href="/" aria-label="Orbit, home" className="inline-flex min-h-11 items-center">
          <Wordmark />
        </Link>
        {aside}
      </header>
      <main className="mx-2.5 mb-2.5 grid flex-1 grid-cols-1 rounded-panel bg-card p-2 nav:mx-5 nav:mb-5 nav:rounded-[32px] nav:p-2.5 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
        <div className="flex flex-col justify-center gap-[22px] px-3.5 pt-7 pb-[30px] nav:gap-[26px] nav:px-10 nav:py-11 wide:px-16 wide:py-10 [&>*]:w-full [&>*]:max-w-[500px]">
          {children}
        </div>
        <div className="relative grid min-h-[500px] place-items-start justify-items-center overflow-hidden rounded-[23px] bg-stage pt-9 nav:place-items-center nav:pt-0">
          {stage}
        </div>
      </main>
    </div>
  );
}

export function FlowTitle({ children, lead }: { children: ReactNode; lead?: ReactNode }) {
  return (
    <div>
      <h1 className="text-[42px] leading-[1.02] font-medium tracking-[-0.05em] nav:text-[58px]">{children}</h1>
      {lead ? <p className="mt-4 text-lead">{lead}</p> : null}
    </div>
  );
}

/** A phone, drawn. Its contents are decoration unless told otherwise. */
export function Phone({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("h-[706px] w-[332px] max-w-full shrink-0 rounded-[50px] bg-[#111] p-2.5", className)}>
      <div className="h-[686px] w-full overflow-hidden rounded-[40px] bg-white">{children}</div>
    </div>
  );
}

/** A page before anything is on it. */
export function GhostPage({ address }: { address: string }) {
  return (
    <div className="flex flex-col gap-3.5 px-5 py-4" aria-hidden>
      <p className="mb-2 truncate text-center text-sm text-muted-foreground">{address}</p>
      <div className="size-[84px] rounded-full bg-[#f1f1f1]" />
      <div className="h-8 w-[70%] rounded-[10px] bg-[#f1f1f1]" />
      <div className="h-3.5 w-[92%] rounded-[10px] bg-[#f1f1f1]" />
      <div className="grid gap-1.5">
        <div className="h-[46px] rounded-[10px] bg-[#f1f1f1]" />
        <div className="h-[46px] rounded-[10px] bg-[#f1f1f1]" />
      </div>
      <div className="h-[150px] rounded-[10px] bg-[#f1f1f1]" />
    </div>
  );
}

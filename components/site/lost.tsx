import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand/logo";

/** A page that isn't there, or that something went wrong on. */
export function Lost({ title, lead, children }: { title: string; lead: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col bg-card">
      <header className="px-5 py-2.5 nav:px-11 nav:py-3.5">
        <Link href="/" aria-label="Orbit, home" className="inline-flex min-h-11 items-center">
          <Wordmark />
        </Link>
      </header>
      <main className="flex flex-1 flex-col justify-center gap-4 px-5 pb-24 nav:px-11">
        <h1 className="max-w-[9em] text-[58px] leading-[0.94] font-medium tracking-[-0.06em] nav:text-[96px]">{title}</h1>
        <p className="max-w-[30em] text-lead">{lead}</p>
        {children ? <div className="mt-3 flex flex-wrap gap-2">{children}</div> : null}
      </main>
    </div>
  );
}

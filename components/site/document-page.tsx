import Link from "next/link";
import type { ReactNode } from "react";
import { Wordmark } from "@/components/brand/logo";
import { SiteFooter } from "./footer";

/** Legal pages, reports and other plain reading. */
export function DocumentPage({ title, lead, children }: { title: string; lead?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center px-5 py-2.5 nav:px-10 nav:py-3.5">
        <Link href="/" aria-label="Orbit, home" className="inline-flex min-h-11 items-center">
          <Wordmark />
        </Link>
      </header>
      <main className="mx-2.5 mb-2.5 flex-1 rounded-panel bg-card px-5 py-10 nav:mx-5 nav:mb-5 nav:rounded-[32px] nav:px-16 nav:py-20">
        <div className="mx-auto max-w-[720px]">
          <h1 className="text-[42px] leading-[1.02] font-medium tracking-[-0.05em] nav:text-[58px]">{title}</h1>
          {lead ? <p className="mt-5 text-lead">{lead}</p> : null}
          {children ? <div className="prose-orbit mt-10">{children}</div> : null}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

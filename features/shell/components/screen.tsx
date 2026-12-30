import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The space every dashboard page is laid out in. */
export function Screen({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className={cn(
        "mx-auto grid w-full max-w-[1360px] grid-cols-1 content-start gap-3 px-3.5 pt-[22px] pb-[120px] outline-none nav:gap-5 nav:px-10 nav:pt-11 nav:pb-[90px]",
        className,
      )}
    >
      {children}
    </main>
  );
}

/** What a page looks like while it loads: its shape, and nothing that moves. */
export function ScreenSkeleton({ panels = 2 }: { panels?: number }) {
  return (
    <Screen>
      <p role="status" className="sr-only">
        Loading
      </p>
      <div aria-hidden className="mb-4 grid gap-4">
        <div className="h-[56px] w-[min(420px,70%)] rounded-2xl bg-[#e6e6e6]" />
        <div className="h-5 w-[min(300px,50%)] rounded-lg bg-[#e6e6e6]" />
      </div>
      {Array.from({ length: panels }, (_, index) => (
        <div key={index} aria-hidden className="h-[230px] rounded-3xl bg-card nav:rounded-panel" />
      ))}
    </Screen>
  );
}

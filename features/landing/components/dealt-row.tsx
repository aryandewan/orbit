"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useScrollProgress } from "../scroll";

/** Cards dealt out from the middle. Where they don't all fit, the row scrolls sideways. */
export function DealtRow({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollProgress(ref, { start: "top 98%", end: "clamp(top 42%)" });

  // Only a row that scrolls should be a stop for the Tab key.
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const check = () => {
      row.tabIndex = getComputedStyle(row).overflowX !== "visible" && row.scrollWidth > row.clientWidth + 4 ? 0 : -1;
    };
    check();
    const observer = new ResizeObserver(check);
    observer.observe(row);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} data-p="" className="row" role="region" aria-label={label} tabIndex={0}>
      {children}
    </div>
  );
}

"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Draws something at its real width and scales it to fit. Previews use this,
 * so a phone preview really is laid out for a 390 pixel wide phone.
 */
export function Scaled({
  width,
  height,
  label,
  className,
  children,
}: {
  width: number;
  /** Fixes the shape. Without it the box is as tall as it's told to be. */
  height?: number;
  /** For one that scrolls: names it and lets the arrow keys scroll it. */
  label?: string;
  className?: string;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const fit = () => element.style.setProperty("--fit", String(element.clientWidth / width));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [width]);
  return (
    <div
      ref={box}
      data-scaled=""
      {...(label ? { role: "region", "aria-label": label, tabIndex: 0 } : {})}
      className={cn("relative overflow-hidden", className)}
      style={{ "--fit": 0, ...(height ? { aspectRatio: `${width} / ${height}` } : {}) } as CSSProperties}
    >
      <div
        className="absolute top-0 left-0 origin-top-left scale-(--fit) [&>*]:min-h-full"
        style={{ width, height: height ?? "calc(100% / var(--fit))" }}
      >
        {children}
      </div>
    </div>
  );
}

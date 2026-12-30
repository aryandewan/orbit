"use client";

import { useEffect, useRef, type ElementType, type ReactNode, type RefObject } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollToPlugin } from "gsap/ScrollToPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP, ScrollTrigger, ScrollToPlugin);

/** landing.css uses the same condition. Anywhere else, everything is simply in its finished place. */
const MOVES = "(prefers-reduced-motion: no-preference) and (min-height: 421px)";

type Range = {
  start: string | number;
  end: string | ((trigger: HTMLElement) => number);
};

/**
 * GSAP turns the scroll position into one number per scene, `--p` from 0 to 1,
 * and landing.css works out where each thing belongs at that moment.
 */
export function useScrollProgress(
  ref: RefObject<HTMLElement | null>,
  { start, end }: Range,
  onProgress?: (progress: number) => void,
) {
  const trigger = useRef<ScrollTrigger | null>(null);
  useGSAP(() => {
    const element = ref.current;
    if (!element) return;
    gsap.matchMedia().add(MOVES, () => {
      const tween = gsap.fromTo(
        element,
        { "--p": 0 },
        {
          "--p": 1,
          ease: "none",
          // The first call comes while the tween is still being made.
          onUpdate(this: gsap.core.Tween) {
            onProgress?.(this.progress());
          },
          scrollTrigger: {
            trigger: element,
            start,
            end: typeof end === "string" ? end : () => end(element),
            scrub: 0.3,
          },
        },
      );
      trigger.current = tween.scrollTrigger ?? null;
      return () => {
        trigger.current = null;
        onProgress?.(1);
      };
    });
  });

  /** Scrolls to a moment in the scene. False when nothing moves and there is nowhere to go. */
  return (progress: number): boolean => {
    const scene = trigger.current;
    if (!scene) return false;
    gsap.to(window, {
      duration: 0.7,
      ease: "power2.inOut",
      scrollTo: { y: scene.start + progress * (scene.end - scene.start), autoKill: true },
    });
    return true;
  };
}

/** A part of the page that settles while it scrolls into view. */
export function Settles({
  as: Tag = "div",
  from,
  to,
  className,
  children,
  ...rest
}: {
  as?: ElementType;
  /** Where its top edge is when it begins and when it's done, in percent of the window. */
  from: number;
  to: number;
  className?: string;
  children: ReactNode;
  "aria-hidden"?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  useScrollProgress(ref, { start: `top ${from}%`, end: `clamp(top ${to}%)` });
  return (
    <Tag ref={ref} data-p="" className={className} {...rest}>
      {children}
    </Tag>
  );
}

/** The pieces at the top come together by the time the page they form is in the middle of the window. */
export function Assembles({ label, children }: { label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useScrollProgress(ref, {
    start: 0,
    end: (stage) => {
      const box = stage.getBoundingClientRect();
      return Math.max(160, box.top + window.scrollY + box.height / 2 - window.innerHeight / 2);
    },
  });
  return (
    <div ref={ref} data-p="" className="stage" role="img" aria-label={label}>
      {children}
    </div>
  );
}

/** Measures again when the page changes height: a font arrives, or a question is opened. */
export function KeepsMeasuring({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    let height = element.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (Math.abs(element.offsetHeight - height) < 2) return;
      height = element.offsetHeight;
      ScrollTrigger.refresh(true);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}

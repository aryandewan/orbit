"use client";

import { createContext, use, useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { track } from "@/features/analytics/track";
import type { Source } from "../link";
import { VISITOR, type Viewer } from "../viewer";

type Visit = { viewer: Viewer; ask: () => void };
/** Without a public page around it, as in the editor's preview, everyone is a visitor and nothing is counted. */
const Visit = createContext<Visit | null>(null);

/**
 * Wraps a public page. The page is the same for everyone, so it starts out for
 * a visitor. The question of who is really here waits until something that
 * depends on it is about to be on screen, and no answer means a visitor.
 */
export function Visiting({ children }: { children: ReactNode }) {
  const [viewer, setViewer] = useState<Viewer>(VISITOR);
  const asked = useRef(false);
  // Next.js keeps a page around after you leave it. Coming back asks again.
  useEffect(() => {
    asked.current = false;
  }, []);
  const ask = useCallback(async () => {
    if (asked.current) return;
    asked.current = true;
    try {
      const response = await fetch("/api/viewer");
      if (response.ok) setViewer(await response.json());
    } catch {
      // Offline, or blocked. The page works the same without it.
    }
  }, []);
  const value = useMemo(() => ({ viewer, ask }), [viewer, ask]);
  return <Visit value={value}>{children}</Visit>;
}

export function useVisit(): Visit {
  return use(Visit) ?? { viewer: VISITOR, ask: () => {} };
}

/** Calls back once, when enough of the element has been on screen for long enough. */
function useOnScreen(box: RefObject<HTMLElement | null>, { margin = "0px", share = 0, after = 0 }, onSeen: () => void) {
  const seen = useEffectEvent(onSeen);
  useEffect(() => {
    const element = box.current;
    if (!element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        clearTimeout(timer);
        const now = entries[entries.length - 1];
        if (!now.isIntersecting || now.intersectionRatio < share) return;
        timer = setTimeout(() => {
          observer.disconnect();
          seen();
        }, after);
      },
      { rootMargin: margin, threshold: share },
    );
    observer.observe(element);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  }, [box, margin, share, after]);
}

/** Watches one invitation: asks who's here shortly before it shows, and counts it once it's been seen. */
export function useInvitation(box: RefObject<HTMLElement | null>, { from, via }: Source, journeyId?: string) {
  const visit = use(Visit);
  useOnScreen(box, { margin: "600px" }, () => visit?.ask());
  useOnScreen(box, { share: 0.5, after: 1000 }, () => {
    if (visit?.viewer.state === "visitor") track({ u: from, kind: "invite_seen", v: via, j: journeyId });
  });
}

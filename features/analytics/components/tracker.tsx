"use client";

import { useEffect } from "react";
import type { VisitEvent } from "../events";
import { track } from "../track";

const kinds = new Set<string>(["widget_click", "journey_widget_click", "episode_open", "episode_outbound", "invite_tapped"]);

/**
 * Counts one view, then listens for taps on anything marked with data-ev.
 * One listener for the whole page keeps every widget free of client code.
 */
export function Tracker({ username, journeyId }: { username: string; journeyId?: string }) {
  useEffect(() => {
    const view: VisitEvent = { u: username, kind: journeyId ? "journey_view" : "profile_view" };
    if (journeyId) view.j = journeyId;
    if (document.referrer) view.r = document.referrer.slice(0, 500);
    track(view);
  }, [username, journeyId]);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      // A right click only opens a menu.
      if (event.button === 2) return;
      const source = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-ev]") : null;
      const kind = source?.dataset.ev;
      if (!source || !kind || !kinds.has(kind)) return;
      const { w, t, j, m, v } = source.dataset;
      track({ u: username, kind, w, t, j, m, v } as VisitEvent);
    };
    // Middle clicks open links too, and arrive as "auxclick".
    document.addEventListener("click", onClick, { capture: true });
    document.addEventListener("auxclick", onClick, { capture: true });
    return () => {
      document.removeEventListener("click", onClick, { capture: true });
      document.removeEventListener("auxclick", onClick, { capture: true });
    };
  }, [username]);

  return null;
}

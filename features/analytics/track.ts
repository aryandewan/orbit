import type { VisitEvent } from "./events";

/** Reports a visit or a tap. It never blocks or breaks what the visitor does. */
export function track(event: VisitEvent) {
  try {
    const body = JSON.stringify(event);
    if (!navigator.sendBeacon?.("/api/events", body)) {
      void fetch("/api/events", { method: "POST", body, keepalive: true }).catch(() => {});
    }
  } catch {
    // Counting is never worth an error on someone's page.
  }
}

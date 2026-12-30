"use client";

import { useDeferredValue, useMemo } from "react";
import type { JourneyShowcase } from "@/features/widgets/journey-preview";
import { cn } from "@/lib/utils";
import type { PageContent } from "../document";
import { looks, type LookId } from "../looks/looks";
import { Scaled } from "./page-preview";
import { ProfilePage } from "./profile-page";

/** Twelve small versions of the creator's own page. */
export function LookPicker({
  content,
  journeys,
  username,
  onPick,
  className,
}: {
  content: PageContent;
  journeys: Readonly<Record<string, JourneyShowcase>>;
  username: string;
  onPick: (look: LookId) => void;
  className?: string;
}) {
  const late = useDeferredValue(content);
  const thumbs = useMemo(
    () =>
      looks.map((look) => (
        <ProfilePage
          key={look.id}
          username={username}
          address=""
          journeys={journeys}
          content={{
            ...late,
            // Only the top of the page fits in a thumbnail.
            widgets: late.widgets.filter((widget) => widget.isVisible && widget.type !== "video").slice(0, 4),
            appearance: { ...late.appearance, look: look.id },
          }}
          preview={{ heading: "p" }}
        />
      )),
    [late, journeys, username],
  );
  return (
    <ul className={cn("grid grid-cols-3 gap-x-2.5 gap-y-4", className)}>
      {looks.map((look, index) => {
        const chosen = content.appearance.look === look.id;
        return (
          <li key={look.id}>
            <button
              type="button"
              aria-pressed={chosen}
              onClick={() => onPick(look.id)}
              className="group grid w-full gap-1.5 rounded-[14px] text-base outline-offset-4"
            >
              <span
                aria-hidden
                inert
                className={cn(
                  "block overflow-hidden rounded-[14px] outline-offset-2 outline-ring",
                  chosen ? "outline-[2.5px]" : "outline-1 -outline-offset-1 outline-black/10 group-hover:outline-black/40",
                )}
              >
                <Scaled width={390} height={560}>
                  {thumbs[index]}
                </Scaled>
              </span>
              <span className={chosen ? "font-medium" : "text-muted-foreground"}>{look.name}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

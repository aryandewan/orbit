"use client";

import { useEffect, useRef } from "react";
import { Phone } from "@/components/flow";
import type { OwnJourney } from "@/features/journeys/queries";
import { OrbitFoot } from "@/features/growth/components/orbit-foot";
import { Scaled } from "@/features/profiles/components/page-preview";
import { ProfilePage } from "@/features/profiles/components/profile-page";
import { isReady } from "@/features/widgets/registry";
import { useEditor } from "./context";

export type Device = "phone" | "computer";
const scroller = "h-full overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none]";

/** The real page, drawn by the same component visitors get. */
export function Preview({ device, username, address, journeys }: { device: Device; username: string; address: string; journeys: Readonly<Record<string, OwnJourney>> }) {
  const content = useEditor((state) => state.content);
  const panel = useEditor((state) => state.panel);
  const show = useEditor((state) => state.show);
  const selected = panel.name === "widget" ? panel.id : panel.name === "you" ? "you" : undefined;
  // A new block only appears once it has something to show.
  const drawn = content.widgets.some((widget) => widget.id === selected && widget.isVisible && isReady(widget));
  const box = useRef<HTMLDivElement>(null);

  // Bring the block being edited into view, inside the preview only.
  useEffect(() => {
    const area = box.current?.querySelector<HTMLElement>("[data-scaled]");
    const block = selected ? area?.querySelector<HTMLElement>(`[data-pick="${CSS.escape(selected)}"]`) : null;
    if (!area || !block) return;
    const [outer, inner] = [area.getBoundingClientRect(), block.getBoundingClientRect()];
    if (inner.top >= outer.top && inner.bottom <= outer.bottom) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    area.scrollBy({ top: inner.top - outer.top - Math.max(24, (outer.height - inner.height) / 2), behavior: calm ? "auto" : "smooth" });
  }, [selected, drawn, device]);

  const faded = new Set(
    content.widgets.flatMap((widget) => (widget.type === "journey" && journeys[widget.journeyId]?.visibility !== "public" ? [widget.id] : [])),
  );
  const page = (
    <ProfilePage
      username={username}
      address={address}
      content={content}
      journeys={journeys}
      preview={{ selected, faded, heading: "p" }}
      footer={
        <div inert className="contents">
          <OrbitFoot username={username} />
        </div>
      }
    />
  );
  return (
    // Tapping the preview is a shortcut. The list beside it does the same with a keyboard.
    <div
      ref={box}
      className="flex w-full flex-1 justify-center"
      onClick={(event) => {
        const id = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-pick]")?.dataset.pick : undefined;
        if (id) show(id === "you" ? { name: "you" } : { name: "widget", id });
      }}
    >
      {device === "phone" ? (
        <Phone className="max-nav:h-[404px] max-nav:rounded-[40px] max-nav:[&>div]:h-[384px] max-nav:[&>div]:rounded-[30px]">
          <Scaled width={390} className={scroller} label="Preview of your page">
            {page}
          </Scaled>
        </Phone>
      ) : (
        <div className="h-[420px] w-full overflow-hidden rounded-[18px] bg-white nav:h-auto nav:min-h-[640px]">
          <Scaled width={1280} className={scroller} label="Preview of your page">
            {page}
          </Scaled>
        </div>
      )}
    </div>
  );
}

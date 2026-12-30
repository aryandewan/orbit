"use client";

import { ArrowDown, ArrowUp, EyeOff, GripVertical, LockKeyhole, Plus } from "lucide-react";
import { Reorder, useDragControls } from "motion/react";
import type { ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { pictureUrl } from "@/features/media/picture-url";
import { describe, isReady, registry } from "@/features/widgets/registry";
import type { OwnJourney } from "@/features/journeys/queries";
import { Cover } from "@/features/widgets/renderers/cover";
import { MAX_WIDGETS, type Widget } from "@/features/widgets/schemas";
import { move, reorder } from "../edits";
import { useEditor } from "./context";

type Journeys = Readonly<Record<string, OwnJourney>>;

export function titleOf(widget: Widget, journeys: Journeys): string {
  switch (widget.type) {
    case "journey":
      return journeys[widget.journeyId]?.title ?? "A journey you removed";
    case "text":
    case "contact":
      return widget.config.heading || registry[widget.type].name;
    case "project":
    case "video":
    case "link":
      return widget.config.title || registry[widget.type].name;
    default:
      return registry[widget.type].name;
  }
}

function lineOf(widget: Widget, journeys: Journeys): string {
  if (!widget.isVisible) return "Hidden from your page";
  if (!isReady(widget)) return "Not finished, so visitors don’t see it";
  if (widget.type === "journey") {
    const journey = journeys[widget.journeyId];
    if (!journey) return "Take this block off";
    if (journey.visibility !== "public") return journey.visibility === "link" ? "Only people with the link see it" : "Only you can see it";
  }
  return describe(widget);
}

function Thumb({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#efefef] [&_.cv]:relative [&_.cv]:block [&_.cv]:size-full [&_.cv-n]:absolute [&_.cv-n]:inset-0 [&_.cv-n]:grid [&_.cv-n]:place-items-center [&_img]:relative [&_img]:size-full [&_img]:object-cover [&_svg]:size-[22px]">
      {children}
    </span>
  );
}

function picture(widget: Widget, journeys: Journeys): ReactNode {
  if ((widget.type === "image" || widget.type === "project") && widget.config.path) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={pictureUrl(widget.config.path)} alt="" />;
  }
  if (widget.type === "journey") {
    const last = journeys[widget.journeyId]?.episodes.at(-1);
    if (last) return <Cover url={last.coverUrl} mark={last.number === null ? "" : String(last.number)} />;
  }
  const Icon = registry[widget.type].icon;
  return <Icon strokeWidth={1.7} />;
}

const rowButton = "flex min-h-16 min-w-0 flex-1 items-center gap-3.5 rounded-2xl py-2 text-left";

export function BlockList({ journeys }: { journeys: Journeys }) {
  const { avatarPath, displayName, widgets } = useEditor((state) => state.content);
  const show = useEditor((state) => state.show);
  const setWidgets = useEditor((state) => state.setWidgets);
  return (
    <>
      <div className="flex items-center rounded-2xl bg-[#f5f5f5] pr-4 pl-2.5">
        <button type="button" className={rowButton} onClick={() => show({ name: "you" })}>
          {avatarPath ? (
            <Thumb>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={pictureUrl(avatarPath)} alt="" />
            </Thumb>
          ) : (
            <Avatar src={null} name={displayName || "?"} size={48} className="rounded-xl" />
          )}
          <span className="min-w-0">
            <span className="block font-medium">You</span>
            <span className="block truncate text-small text-muted-foreground">Photo, name, one line</span>
          </span>
        </button>
        <span className="flex items-center gap-1.5 text-small whitespace-nowrap text-muted-foreground">
          <LockKeyhole aria-hidden className="size-[18px]" strokeWidth={1.8} />
          Always first
        </span>
      </div>
      {widgets.length === 0 ? <p className="text-muted-foreground">Nothing else on your page yet.</p> : null}
      <Reorder.Group
        axis="y"
        values={widgets.map((widget) => widget.id)}
        onReorder={(ids: string[]) => setWidgets((now) => reorder(now, ids))}
        className="grid grid-cols-[minmax(0,1fr)] gap-1"
      >
        {widgets.map((widget, index) => (
          <Row
            key={widget.id}
            widget={widget}
            journeys={journeys}
            first={index === 0}
            last={index === widgets.length - 1}
            onOpen={() => show({ name: "widget", id: widget.id })}
            onMove={(step) => setWidgets((now) => move(now, widget.id, step))}
          />
        ))}
      </Reorder.Group>
      <div>
        <Button variant="secondary" disabled={widgets.length >= MAX_WIDGETS} onClick={() => show({ name: "add" })}>
          <Plus aria-hidden /> Add something
        </Button>
        {widgets.length >= MAX_WIDGETS ? <p className="mt-2 text-small text-muted-foreground">That’s as much as one page can hold.</p> : null}
      </div>
    </>
  );
}

function Row({
  widget,
  journeys,
  first,
  last,
  onOpen,
  onMove,
}: {
  widget: Widget;
  journeys: Journeys;
  first: boolean;
  last: boolean;
  onOpen: () => void;
  onMove: (step: -1 | 1) => void;
}) {
  const drag = useDragControls();
  const title = titleOf(widget, journeys);
  return (
    <Reorder.Item
      value={widget.id}
      dragListener={false}
      dragControls={drag}
      // Moving with the keyboard is what the two arrow buttons are for.
      tabIndex={undefined}
      whileDrag={{ scale: 1.02, boxShadow: "0 8px 24px rgb(17 17 17 / 0.16)" }}
      transition={{ duration: 0.18 }}
      className="flex min-w-0 items-center gap-0.5 rounded-2xl bg-card hover:bg-[#f5f5f5]"
    >
      <span
        aria-hidden
        onPointerDown={(event) => {
          event.preventDefault();
          drag.start(event);
        }}
        className="grid h-12 w-6 shrink-0 cursor-grab touch-none place-items-center text-[#9a9a9a] active:cursor-grabbing"
      >
        <GripVertical className="size-[18px]" />
      </span>
      <button type="button" className={rowButton} onClick={onOpen}>
        <Thumb>{picture(widget, journeys)}</Thumb>
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-medium">
            <span className="truncate">{title}</span>
            {widget.isVisible ? null : <EyeOff aria-hidden className="size-4 shrink-0" />}
          </span>
          <span className="block truncate text-small text-muted-foreground">{lineOf(widget, journeys)}</span>
        </span>
      </button>
      <Button variant="ghost" size="icon" className="w-9" disabled={first} aria-label={`Move ${title} up`} onClick={() => onMove(-1)}>
        <ArrowUp aria-hidden />
      </Button>
      <Button variant="ghost" size="icon" className="w-9" disabled={last} aria-label={`Move ${title} down`} onClick={() => onMove(1)}>
        <ArrowDown aria-hidden />
      </Button>
    </Reorder.Item>
  );
}

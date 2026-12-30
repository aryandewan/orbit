"use client";

import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, type ComponentType, type ReactNode } from "react";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Segmented, SwitchRow } from "@/components/ui/controls";
import { ErrorNote } from "@/components/ui/field";
import { toast } from "@/components/ui/toaster";
import { updateJourney } from "@/features/journeys/actions";
import type { OwnJourney } from "@/features/journeys/queries";
import { PictureInput } from "@/features/media/components/picture-input";
import { pictureUrl } from "@/features/media/picture-url";
import { LookPicker } from "@/features/profiles/components/look-picker";
import { usesPicture } from "@/features/profiles/looks/looks";
import { Picture, widgetEditors, type WidgetEditorProps } from "@/features/widgets/editors";
import { LineField, WordsField } from "@/features/widgets/editors/fields";
import { createWidget, registry, widgetTypes } from "@/features/widgets/registry";
import { Cover } from "@/features/widgets/renderers/cover";
import { MAX_WIDGETS, type Widget, type WidgetType } from "@/features/widgets/schemas";
import { useServerAction } from "@/hooks/use-server-action";
import { titleOf } from "./block-list";
import { useEditor, useEditorStore } from "./context";

type Journeys = Readonly<Record<string, OwnJourney>>;

function Back() {
  const show = useEditor((state) => state.show);
  return (
    <button
      type="button"
      onClick={() => show({ name: "list" })}
      className="-mt-1.5 -mb-2 -ml-1.5 inline-flex min-h-11 w-fit items-center gap-0.5 font-medium hover:underline hover:decoration-1 hover:underline-offset-4"
    >
      <ChevronLeft aria-hidden className="size-[22px]" strokeWidth={1.8} />
      On the page
    </button>
  );
}

/** Moves focus to the heading, so a screen reader hears where it is now. */
function Title({ children }: { children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus({ preventScroll: true }), []);
  return (
    <h2 ref={heading} tabIndex={-1} className="text-panel outline-none">
      {children}
    </h2>
  );
}

export function YouPanel() {
  const { displayName, bio, avatarPath } = useEditor((state) => state.content);
  const change = useEditor((state) => state.change);
  const show = useEditor((state) => state.show);
  return (
    <>
      <Back />
      <Title>You</Title>
      <PictureInput
        label={avatarPath ? "Change photo" : "Add a photo"}
        maxSide={800}
        onUploaded={(path) => change({ avatarPath: path })}
        onRemove={avatarPath ? () => change({ avatarPath: null }) : undefined}
        preview={<Avatar src={avatarPath ? pictureUrl(avatarPath) : null} name={displayName || "?"} size={84} />}
      />
      <LineField label="Name" max={60} value={displayName} onChange={(value) => change({ displayName: value })} />
      <WordsField label="One line about you" max={200} value={bio} onChange={(value) => change({ bio: value })} />
      <div className="mt-auto pt-2">
        <Button onClick={() => show({ name: "list" })}>Done</Button>
      </div>
    </>
  );
}

export function LookPanel({ username, journeys }: { username: string; journeys: Journeys }) {
  const content = useEditor((state) => state.content);
  const change = useEditor((state) => state.change);
  const { appearance } = content;
  return (
    <>
      <LookPicker
        content={content}
        journeys={journeys}
        username={username}
        onPick={(look) => change({ appearance: { ...appearance, look } })}
      />
      {usesPicture(appearance.look) ? (
        <div className="grid gap-3 border-t border-[#eaeaea] pt-5">
          <h2 className="font-medium">Picture for this look</h2>
          <p className="text-small text-muted-foreground">{appearance.picture ? "Shown big at the top." : "It uses your photo until you choose another one."}</p>
          <Picture path={appearance.picture} maxSide={1800} onChange={(picture) => change({ appearance: { ...appearance, picture } })} />
        </div>
      ) : null}
    </>
  );
}

const option = "flex min-h-16 w-full items-center gap-3.5 rounded-2xl px-2.5 py-2 text-left hover:bg-[#f5f5f5]";
const thumb =
  "grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[#efefef] [&_.cv]:relative [&_.cv]:block [&_.cv]:size-full [&_img]:absolute [&_img]:inset-0 [&_img]:size-full [&_img]:object-cover [&_svg]:size-[22px]";

export function AddPanel({ journeys, connected }: { journeys: readonly OwnJourney[]; connected: boolean }) {
  const add = useEditor((state) => state.add);
  const widgets = useEditor((state) => state.content.widgets);
  const placed = new Set(widgets.map((widget) => widget.journeyId));
  const left = journeys.filter((journey) => !placed.has(journey.id) && journey.episodes.length > 0);
  return (
    <>
      <Back />
      <Title>Add something</Title>
      <ul className="grid gap-1">
        {widgetTypes
          .filter((type): type is Exclude<WidgetType, "journey"> => type !== "journey")
          .map((type) => {
            const { name, hint, icon: Icon } = registry[type];
            return (
              <li key={type}>
                <button type="button" className={option} onClick={() => add(createWidget({ type }))}>
                  <span aria-hidden className={thumb}>
                    <Icon strokeWidth={1.7} />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-medium">{name}</span>
                    <span className="block truncate text-small text-muted-foreground">{hint}</span>
                  </span>
                </button>
              </li>
            );
          })}
      </ul>
      <h3 className="mt-1 text-item">Your journeys</h3>
      {left.length > 0 ? (
        <ul className="grid gap-1">
          {left.map((journey) => (
            <li key={journey.id}>
              <button type="button" className={option} onClick={() => add(createWidget({ type: "journey", journeyId: journey.id }))}>
                <span aria-hidden className={thumb}>
                  <Cover url={journey.episodes.at(-1)?.coverUrl ?? null} mark="" />
                </span>
                <span className="min-w-0">
                  <span className="block truncate font-medium">{journey.title}</span>
                  <span className="block truncate text-small text-muted-foreground">
                    {journey.episodes.length} {journey.episodes.length === 1 ? "episode" : "episodes"}
                    {journey.visibility === "private" ? ", only you can see it" : journey.visibility === "link" ? ", link only" : ""}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          {journeys.length > 0 ? "All of them are on your page already." : connected ? "None yet. They turn up when Orbit finds a series in your Reels." : "Connect Instagram and Orbit finds them in your Reels."}
        </p>
      )}
      {!connected && journeys.length === 0 ? (
        <div>
          <Link href="/onboarding/instagram?from=settings" className={buttonVariants({ variant: "secondary" })}>
            Connect Instagram
          </Link>
        </div>
      ) : null}
    </>
  );
}

export function WidgetPanel({ widget, journeys }: { widget: Widget; journeys: Journeys }) {
  const show = useEditor((state) => state.show);
  const setConfig = useEditor((state) => state.setConfig);
  const setWidgets = useEditor((state) => state.setWidgets);
  const duplicate = useEditor((state) => state.duplicate);
  const remove = useEditor((state) => state.remove);
  const full = useEditor((state) => state.content.widgets.length >= MAX_WIDGETS);
  const Settings = widgetEditors[widget.type] as ComponentType<WidgetEditorProps<WidgetType>>;
  const title = titleOf(widget, journeys);
  const update = (part: Partial<Pick<Widget, "layout" | "isVisible">>) =>
    setWidgets((widgets) => widgets.map((item) => (item.id === widget.id ? ({ ...item, ...part } as Widget) : item)));

  return (
    <>
      <Back />
      <Title>{title}</Title>
      {widget.type === "journey" ? <JourneyNotice journey={journeys[widget.journeyId]} /> : null}
      <Settings config={widget.config} onChange={(config) => setConfig(widget.id, config)} />
      <div className="grid gap-3 border-t border-[#eaeaea] pt-4">
        {registry[widget.type].widths.length > 1 ? (
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium" aria-hidden>
              Width
            </span>
            <Segmented
              label="Width"
              value={widget.layout.width}
              options={[
                { value: "half", label: "Half" },
                { value: "full", label: "Full" },
              ]}
              onChange={(width) => update({ layout: { width } })}
            />
          </div>
        ) : null}
        <SwitchRow label="Show on my page" checked={widget.isVisible} onChange={(isVisible) => update({ isVisible })} />
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-2">
        <Button onClick={() => show({ name: "list" })}>Done</Button>
        <Button variant="secondary" disabled={full} onClick={() => duplicate(widget.id)}>
          Duplicate
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            const undo = remove(widget.id);
            toast(`${title} is off your page.`, { label: "Undo", onClick: undo });
          }}
        >
          Take off my page
        </Button>
      </div>
    </>
  );
}

/** Putting a block on the page never changes who may see the journey. */
function JourneyNotice({ journey }: { journey: OwnJourney | undefined }) {
  const store = useEditorStore();
  const { run, pending, problem } = useServerAction(updateJourney, () => toast("Visitors see it once your changes are live."));
  if (!journey) return <p className="text-muted-foreground">This journey was removed. Take the block off your page.</p>;
  if (journey.visibility === "public") {
    return (
      <Link href={`/dashboard/journeys/${journey.id}`} className="w-fit text-muted-foreground underline decoration-1 underline-offset-4 hover:text-foreground">
        Change its episodes or name
      </Link>
    );
  }
  return (
    <div className="grid justify-items-start gap-3 rounded-2xl bg-highlight px-4 py-3.5">
      <p>{journey.visibility === "link" ? "Only people with the link can see this journey." : "Only you can see this journey."} Visitors won’t find it on your page yet.</p>
      <Button
        size="sm"
        disabled={pending}
        onClick={async () => {
          // The block has to be saved first, or the server would add another one.
          if (await store.getState().flush()) run({ journeyId: journey.id, visibility: "public" });
        }}
      >
        Let everyone see it
      </Button>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </div>
  );
}

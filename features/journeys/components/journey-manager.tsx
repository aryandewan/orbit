"use client";

import { Pencil } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button, buttonVariants } from "@/components/ui/button";
import { Segmented, SwitchRow } from "@/components/ui/controls";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { ErrorNote, Input } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toaster";
import { useServerAction } from "@/hooks/use-server-action";
import { shortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { correctNumber, decideReel, deleteJourney, setReelHidden, updateJourney } from "../actions";
import type { DetailReel, JourneyDetail, LibraryReel } from "../queries";
import { pageNote, visibilityOptions } from "../visibility";
import { CoverThumb } from "./strand";

type Props = { journey: JourneyDetail; loose: LibraryReel[]; url: string; path: string; pageIsLive: boolean };
const FIRST = 8;
const nameOf = (reel: DetailReel) => reel.name ?? (reel.line || "this Reel");

export function JourneyManager({ journey, loose, url, path, pageIsLive }: Props) {
  const [all, setAll] = useState(false);
  const newestFirst = [...journey.reels].reverse();
  const newest = journey.reels.reduce<DetailReel | null>((a, b) => (a && a.publishedAt >= b.publishedAt ? a : b), null);
  const first = journey.reels.reduce<string | null>((a, b) => (a && a < b.publishedAt ? a : b.publishedAt), null);
  const open = journey.visibility !== "private" && pageIsLive;
  const count = journey.episodes.length;

  return (
    <>
      <div className="mx-1.5 mb-2 flex flex-wrap items-end justify-between gap-6 nav:mx-0 nav:mb-4">
        <div className="min-w-0 flex-1 basis-[420px]">
          <Name id={journey.id} title={journey.title} />
          <p className="mt-3 text-lead">
            {count} {count === 1 ? "episode" : "episodes"}
            {first ? ` since ${shortDate(first)}` : ""}
          </p>
        </div>
        {open ? (
          <div className="flex flex-wrap gap-2">
            <CopyButton text={url} variant="light">
              Copy link
            </CopyButton>
            <Link href={path} prefetch={false} className={buttonVariants()}>
              See it live
            </Link>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 items-start gap-3 nav:gap-5 wide:grid-cols-[minmax(0,1fr)_392px]">
        <Panel aria-label="Episodes" className="max-wide:order-2">
          {newestFirst.length === 0 ? <p className="text-muted-foreground">Nothing in here any more. Add a Reel, or remove the journey.</p> : null}
          <ul>
            {newestFirst.slice(0, all ? undefined : FIRST).map((reel) => (
              <EpisodeRow key={reel.id} journeyId={journey.id} reel={reel} isNewest={reel.id === newest?.id} />
            ))}
          </ul>
          {!all && newestFirst.length > FIRST ? (
            <div className="border-t border-[#eaeaea] pt-5">
              <Button variant="secondary" onClick={() => setAll(true)}>
                Show all {newestFirst.length}
              </Button>
            </div>
          ) : null}
        </Panel>
        <div className="contents wide:grid wide:gap-5">
          {journey.asking[0] ? (
            <Asking key={journey.asking[0].id} journeyId={journey.id} reel={journey.asking[0]} more={journey.asking.length - 1} />
          ) : null}
          <Who journey={journey} pageIsLive={pageIsLive} />
          <Joining journey={journey} />
          <AddReel journeyId={journey.id} loose={loose} />
          <Remove journey={journey} />
        </div>
      </div>
    </>
  );
}

function Name({ id, title }: { id: string; title: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  const { run, pending, problem } = useServerAction(updateJourney, () => setDraft(null));
  if (draft === null) {
    return (
      <div className="flex items-center gap-2">
        <h1 className="min-w-0 text-screen">{title}</h1>
        <Button variant="ghost" size="icon" aria-label="Rename" onClick={() => setDraft(title)}>
          <Pencil aria-hidden />
        </Button>
      </div>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        run({ journeyId: id, title: draft });
      }}
      onKeyDown={(event) => event.key === "Escape" && setDraft(null)}
    >
      <label htmlFor="journey-name" className="sr-only">
        Name of this journey
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="journey-name"
          autoFocus
          value={draft}
          maxLength={80}
          onChange={(event) => setDraft(event.target.value)}
          className="w-full min-w-0 border-b-2 border-foreground bg-transparent text-[40px] leading-[1.1] font-medium tracking-[-0.05em] nav:w-auto nav:flex-1 nav:text-[60px]"
        />
        <Button type="submit" disabled={pending || !draft.trim()}>
          Save
        </Button>
        <Button variant="light" onClick={() => setDraft(null)}>
          Cancel
        </Button>
      </div>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </form>
  );
}

function EpisodeRow({ journeyId, reel, isNewest }: { journeyId: string; reel: DetailReel; isNewest: boolean }) {
  const [fixing, setFixing] = useState(false);
  const name = nameOf(reel);
  const hide = useServerAction(setReelHidden, () =>
    toast(reel.hidden ? `${name} is back.` : `${name} is hidden everywhere on Orbit.`, {
      label: "Undo",
      onClick: () => void setReelHidden(reel.id, reel.hidden),
    }),
  );
  const out = useServerAction(decideReel, () =>
    toast(`Taken out. Orbit won’t add ${name} again by itself.`, {
      label: "Undo",
      onClick: () => void decideReel({ journeyId, mediaId: reel.id, status: "included" }),
    }),
  );
  const busy = hide.pending || out.pending;
  const problem = hide.problem ?? out.problem;
  return (
    <li className="grid grid-cols-[66px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1 border-[#eaeaea] py-3 not-first:border-t nav:grid-cols-[66px_minmax(0,1fr)_auto] nav:gap-x-5">
      <CoverThumb url={reel.coverUrl} mark={reel.number === null ? "" : String(reel.number)} className={cn("rounded-xl", reel.hidden && "opacity-35 grayscale")} />
      <div className="min-w-0">
        <p className={cn("flex items-center gap-2.5 text-item", reel.hidden && "text-muted-foreground")}>
          <span className="truncate">{reel.name ?? (reel.line || "No caption")}</span>
          {isNewest ? (
            <>
              <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-now" />
              <span className="sr-only">, newest</span>
            </>
          ) : null}
          {reel.hidden ? <span className="rounded-[7px] bg-secondary px-2 py-0.5 text-sm font-medium tracking-normal text-foreground">Hidden</span> : null}
        </p>
        {reel.name ? <p className={cn("truncate", reel.hidden && "text-muted-foreground")}>{reel.line}</p> : null}
        <p className="flex flex-wrap items-center gap-x-3 text-small text-muted-foreground">
          {shortDate(reel.publishedAt)}
          <button type="button" className="min-h-7 underline decoration-1 underline-offset-4 hover:text-foreground" onClick={() => setFixing((now) => !now)} aria-expanded={fixing}>
            {reel.number === null ? "Give it a number" : "Wrong number?"}
          </button>
        </p>
      </div>
      <div className="col-start-2 flex gap-2 nav:col-start-3">
        <Button variant="secondary" size="sm" disabled={busy} aria-label={`${reel.hidden ? "Show" : "Hide"} ${name}`} onClick={() => hide.run(reel.id, !reel.hidden)}>
          {reel.hidden ? "Show" : "Hide"}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          aria-label={`Take out ${name}`}
          onClick={() => out.run({ journeyId, mediaId: reel.id, status: "rejected" })}
        >
          Take out
        </Button>
      </div>
      {fixing ? <FixNumber journeyId={journeyId} reel={reel} onDone={() => setFixing(false)} /> : null}
      {problem ? (
        <div className="col-span-full">
          <ErrorNote>{problem.message}</ErrorNote>
        </div>
      ) : null}
    </li>
  );
}

/** For captions Orbit misread. A number set here is never overwritten. */
function FixNumber({ journeyId, reel, onDone }: { journeyId: string; reel: DetailReel; onDone: () => void }) {
  const [value, setValue] = useState(reel.number === null ? "" : String(reel.number));
  const { run, pending, problem } = useServerAction(correctNumber, onDone);
  const id = `number-${reel.id}`;
  return (
    <form
      className="col-span-full col-start-2 grid justify-items-start gap-2 pb-2"
      onSubmit={(event) => {
        event.preventDefault();
        run({ journeyId, mediaId: reel.id, number: value.trim() === "" ? null : Number(value) });
      }}
    >
      <label htmlFor={id} className="text-small text-muted-foreground">
        Episode number. Empty means it’s placed by date.
      </label>
      <div className="flex gap-2">
        <Input id={id} inputMode="numeric" pattern="[0-9]*" maxLength={6} value={value} autoFocus onChange={(event) => setValue(event.target.value)} className="h-11 w-28" />
        <Button type="submit" size="sm" disabled={pending}>
          Save
        </Button>
        <Button variant="secondary" size="sm" onClick={onDone}>
          Cancel
        </Button>
      </div>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </form>
  );
}

function Side({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Panel className={cn("px-[18px] py-5 nav:px-7 nav:py-[26px]", className)}>
      <h2 className="text-panel">{title}</h2>
      {children}
    </Panel>
  );
}

function Asking({ journeyId, reel, more }: { journeyId: string; reel: DetailReel; more: number }) {
  const { run, pending, problem } = useServerAction(decideReel);
  const answer = (status: "included" | "rejected") => run({ journeyId, mediaId: reel.id, status });
  return (
    <Side title="Does this belong?" className="inset-ring-2 inset-ring-ring max-wide:order-1">
      <div className="my-4 flex gap-4">
        <CoverThumb url={reel.coverUrl} mark={reel.number === null ? "" : String(reel.number)} className="w-[78px] shrink-0 rounded-xl" />
        <div className="min-w-0">
          <p className="line-clamp-3">{reel.line || reel.name || "No caption"}</p>
          <p className="text-small text-muted-foreground">
            {shortDate(reel.publishedAt)}
            {reel.why ? `. ${reel.why}.` : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={pending} onClick={() => answer("included")}>
          {reel.name ? `Add as ${reel.name}` : "Add it"}
        </Button>
        <Button variant="secondary" size="sm" disabled={pending} onClick={() => answer("rejected")}>
          No
        </Button>
        {more > 0 ? <span className="ml-auto text-small text-muted-foreground">{more} more after this</span> : null}
      </div>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </Side>
  );
}

function Who({ journey, pageIsLive }: { journey: JourneyDetail; pageIsLive: boolean }) {
  const { run, pending, problem } = useServerAction(updateJourney, (data) => {
    const note = pageNote(data.page);
    if (note) toast(note);
  });
  const hint = visibilityOptions.find((option) => option.value === journey.visibility)?.hint;
  return (
    <Side title="Who can see it" className="max-wide:order-3">
      <Segmented
        className="mt-4 [&_label]:px-3"
        label="Who can see it"
        value={journey.visibility}
        disabled={pending}
        options={visibilityOptions.map(({ value, label }) => ({ value, label: value === "public" ? "My page" : label }))}
        onChange={(visibility) => run({ journeyId: journey.id, visibility })}
      />
      <p className="mt-3 text-small text-muted-foreground">
        {journey.visibility !== "private" && !pageIsLive ? "Nobody yet, because your page isn’t live." : hint}
      </p>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </Side>
  );
}

function Joining({ journey }: { journey: JourneyDetail }) {
  const { run, pending, problem } = useServerAction(updateJourney);
  return (
    <Side title="What joins by itself" className="max-wide:order-4">
      <ul className="my-3.5 flex flex-wrap gap-1.5">
        {journey.signals.map((signal) => (
          <li key={signal} className="rounded-lg bg-highlight px-[11px] py-1.5 font-medium">
            {signal}
          </li>
        ))}
      </ul>
      <SwitchRow
        label="Add new episodes as I post"
        hint={journey.autoAdd ? undefined : "New Reels stay out until you add them."}
        checked={journey.autoAdd}
        disabled={pending}
        onChange={(autoAdd) => run({ journeyId: journey.id, autoAdd })}
      />
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </Side>
  );
}

function AddReel({ journeyId, loose }: { journeyId: string; loose: LibraryReel[] }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [shown, setShown] = useState(24);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const wanted = query.trim().toLowerCase();
  const found = loose.filter((reel) => !wanted || reel.line.toLowerCase().includes(wanted));

  async function add() {
    setBusy(true);
    setProblem(null);
    // One at a time, so a Reel that can't be added doesn't undo the others.
    const left = new Set(chosen);
    for (const mediaId of chosen) {
      const result = await decideReel({ journeyId, mediaId, status: "included" }).catch(() => null);
      if (!result?.ok) {
        setProblem(result?.message ?? "Orbit couldn’t add that one. Try again.");
        break;
      }
      left.delete(mediaId);
    }
    setChosen(left);
    setBusy(false);
    if (left.size === 0) {
      setOpen(false);
      toast(chosen.size === 1 ? "Added." : `${chosen.size} Reels added.`);
    }
  }

  return (
    <Side title="Missing one?" className="max-wide:order-5">
      <p className="mt-1.5 mb-4 text-muted-foreground">Add any Reel you’ve already posted.</p>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Add a Reel
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Add a Reel it missed"
        description="These aren’t in a journey yet. Orbit puts them in order."
        className="max-w-[760px]"
      >
        <label htmlFor="find-reel" className="sr-only">
          Find in captions
        </label>
        <Input id="find-reel" type="search" placeholder="Find in captions" value={query} onChange={(event) => setQuery(event.target.value)} className="mt-4" />
        {found.length === 0 ? (
          <p className="mt-5">{loose.length === 0 ? "Every Reel is in a journey already." : "No caption says that. Try one word."}</p>
        ) : (
          <ul className="mt-5 grid grid-cols-3 gap-3 nav:grid-cols-4">
            {found.slice(0, shown).map((reel) => {
              const on = chosen.has(reel.id);
              return (
                <li key={reel.id}>
                  <label className="block cursor-pointer text-small has-focus-visible:rounded-2xl has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-ring">
                    <input
                      type="checkbox"
                      className="sr-only"
                      checked={on}
                      onChange={() =>
                        setChosen((now) => {
                          const next = new Set(now);
                          if (!next.delete(reel.id)) next.add(reel.id);
                          return next;
                        })
                      }
                    />
                    <span className="relative block">
                      <CoverThumb url={reel.coverUrl} className={cn("rounded-[14px]", on && "outline-3 outline-offset-2 outline-ring")} />
                      {on ? <span aria-hidden className="absolute top-2 right-2 grid size-[26px] place-items-center rounded-full bg-ring text-sm text-white">✓</span> : null}
                    </span>
                    <span className="mt-2 line-clamp-2 leading-[1.3]">{reel.line || "No caption"}</span>
                    <span className="block text-muted-foreground">{shortDate(reel.publishedAt)}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
        {found.length > shown ? (
          <Button variant="ghost" size="sm" className="mt-3" onClick={() => setShown((now) => now + 24)}>
            Show more
          </Button>
        ) : null}
        {problem ? <ErrorNote>{problem}</ErrorNote> : null}
        <div className="sticky bottom-0 mt-5 flex flex-wrap gap-2 bg-card pt-3">
          <Button disabled={busy || chosen.size === 0} onClick={add}>
            {busy ? "Adding…" : chosen.size > 1 ? `Add ${chosen.size} Reels` : "Add it"}
          </Button>
          <DialogClose className={buttonVariants({ variant: "secondary" })}>Cancel</DialogClose>
        </div>
      </Dialog>
    </Side>
  );
}

function Remove({ journey }: { journey: JourneyDetail }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { run, pending, problem } = useServerAction(deleteJourney, () => {
    toast(`${journey.title} is gone. Its Reels are still in Your Reels.`);
    router.push("/dashboard/journeys");
  });
  return (
    <div className="px-1 max-wide:order-6">
      <Button variant="ghost" onClick={() => setOpen(true)}>
        Remove this journey
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Remove ${journey.title}?`}
        description="Its page closes and it leaves your own page. The Reels stay on Instagram and in Your Reels. Orbit won’t suggest this series again."
      >
        {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
        <div className="mt-6 flex flex-wrap gap-2">
          <Button variant="destructive" disabled={pending} onClick={() => run(journey.id)}>
            {pending ? "Removing it…" : "Remove it"}
          </Button>
          <DialogClose className={buttonVariants({ variant: "secondary" })}>Keep it</DialogClose>
        </div>
      </Dialog>
    </div>
  );
}

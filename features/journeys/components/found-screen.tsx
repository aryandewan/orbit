"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Wordmark } from "@/components/brand/logo";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorNote } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { keepSuggestion, setSuggestionDismissed, undoKeep } from "../actions";
import type { Suggestion } from "../queries";
import { pageNote } from "../visibility";
import { Strand } from "./strand";

type Props = { suggestions: Suggestion[]; onward: string; onwardLabel: string; others: number; /** Shown when there is nothing to ask. */ children: ReactNode };

const words = ["No", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine"];

/** The first look at what Orbit noticed. Nothing is kept without a yes. */
export function FoundScreen({ suggestions: first, onward, onwardLabel, others: firstOthers, children }: Props) {
  // Answered cards stay on screen with an Undo, so keep the first list.
  const [{ suggestions, others }] = useState({ suggestions: first, others: firstOthers });
  const count = suggestions.length;
  if (count === 0) return children;
  return (
    <div className="flex min-h-svh flex-col">
      <header className="flex items-center justify-between px-5 py-2.5 nav:px-10 nav:py-3.5">
        <Link href="/" aria-label="Orbit, home" className="inline-flex min-h-11 items-center">
          <Wordmark />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-[1180px] flex-1 px-2.5 pt-6 pb-14 nav:px-10 nav:pt-10">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-5 px-2.5 nav:px-0">
          <div>
            <h1 className="text-screen">
              {words[count] ?? count} {count === 1 ? "journey" : "journeys"} found
            </h1>
            <p className="mt-3 text-lead">Keep the ones that are right. Nothing shows on your page until you do.</p>
          </div>
          <Link href={onward} className={buttonVariants()}>
            {onwardLabel}
          </Link>
        </div>
        <div className="grid gap-2.5 nav:gap-4">
          {suggestions.map((suggestion) => (
            <FoundCard key={suggestion.id} suggestion={suggestion} />
          ))}
        </div>
        {others > 0 ? (
          <p className="mt-6 px-2.5 text-small text-muted-foreground nav:px-0">
            The other {others} {others === 1 ? "Reel doesn’t" : "Reels don’t"} follow a pattern. They stay on Instagram unless you add them to a
            journey.
          </p>
        ) : null}
      </main>
    </div>
  );
}

function FoundCard({ suggestion }: { suggestion: Suggestion }) {
  const [title, setTitle] = useState(suggestion.title);
  const [answer, setAnswer] = useState<{ kind: "kept"; journeyId: string; note: string } | { kind: "dismissed" } | null>(null);
  const keep = useServerAction(keepSuggestion, (data) =>
    setAnswer({ kind: "kept", journeyId: data.journeyId, note: pageNote(data.page) }),
  );
  const dismiss = useServerAction(setSuggestionDismissed, () => setAnswer((now) => (now ? null : { kind: "dismissed" })));
  const undo = useServerAction(undoKeep, () => setAnswer(null));
  const busy = keep.pending || dismiss.pending || undo.pending;
  const problem = keep.problem ?? dismiss.problem ?? undo.problem;

  const sure = suggestion.reels.filter((reel) => reel.sure);
  const unsure = suggestion.reels.length - sure.length;
  const inputId = `found-${suggestion.id}`;
  return (
    <section className="grid grid-cols-1 gap-5 rounded-3xl bg-card px-[18px] py-5 nav:rounded-panel nav:px-8 nav:py-7" aria-label={suggestion.title}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 basis-[320px]">
          <label htmlFor={inputId} className="sr-only">
            Name of this journey
          </label>
          <input
            id={inputId}
            value={title}
            maxLength={80}
            disabled={busy || answer !== null}
            onChange={(event) => setTitle(event.target.value)}
            className="-mx-2.5 w-full rounded-xl bg-transparent px-2.5 py-1 text-[26px] font-medium tracking-[-0.035em] text-ellipsis hover:not-disabled:bg-muted focus:bg-muted"
          />
          <p className="mt-0.5 text-small text-muted-foreground">
            {sure.length} Reels. {suggestion.reasons.slice(0, 2).join(". ")}.
            {unsure > 0 ? ` ${unsure} more might belong, and you can decide later.` : ""}
          </p>
        </div>
        {answer ? (
          <div className="flex flex-wrap items-center gap-3">
            <p role="status" className={answer.kind === "kept" ? "font-medium text-success" : "text-muted-foreground"}>
              {answer.kind === "kept" ? `Kept. ${answer.note}` : "Left out"}
            </p>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() =>
                answer.kind === "kept"
                  ? undo.run({ journeyId: answer.journeyId, candidateId: suggestion.id })
                  : dismiss.run(suggestion.id, false)
              }
            >
              Undo
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              disabled={busy || !title.trim()}
              onClick={() =>
                keep.run({
                  candidateId: suggestion.id,
                  title,
                  visibility: "public",
                  included: sure.map((reel) => reel.id),
                  excluded: [],
                })
              }
            >
              Keep it on my page
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy || !title.trim()}
              onClick={() =>
                keep.run({
                  candidateId: suggestion.id,
                  title,
                  visibility: "private",
                  included: sure.map((reel) => reel.id),
                  excluded: [],
                })
              }
            >
              Keep it to myself
            </Button>
            <Button variant="ghost" size="sm" disabled={busy} onClick={() => dismiss.run(suggestion.id, true)}>
              Not a journey
            </Button>
          </div>
        )}
      </div>
      <Strand items={sure.slice(-8)} newest={sure[sure.length - 1]?.id} />
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
    </section>
  );
}

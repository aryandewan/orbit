"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorNote } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { useServerAction } from "@/hooks/use-server-action";
import { shortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { keepSuggestion, setSuggestionDismissed, undoKeep } from "../actions";
import type { Suggestion, Visibility } from "../queries";
import { pageNote, visibilityOptions } from "../visibility";
import { CoverThumb } from "./strand";

/** One suggestion, looked at properly: rename it, leave Reels out, say yes or no. */
export function ReviewForm({ suggestion: first }: { suggestion: Suggestion | null }) {
  // Answering removes the suggestion on the server. Undo still needs it here.
  const [suggestion] = useState(first);
  if (!suggestion) {
    return (
      <Panel className="grid justify-items-start gap-3.5 nav:px-12 nav:py-14">
        <h2 className="text-[34px] font-medium tracking-[-0.05em] nav:text-[44px]">You’ve answered this one</h2>
        <p className="text-lead">Orbit isn’t asking about it any more.</p>
        <Link href="/dashboard/journeys" className={buttonVariants({ className: "mt-3" })}>
          Back to journeys
        </Link>
      </Panel>
    );
  }
  return <Review suggestion={suggestion} />;
}

type Answer = { kind: "kept"; journeyId: string; note: string; title: string } | { kind: "no" };

function Review({ suggestion }: { suggestion: Suggestion }) {
  const [title, setTitle] = useState(suggestion.title);
  const [visibility, setVisibility] = useState<Visibility>("public");
  const [chosen, setChosen] = useState<ReadonlyMap<string, boolean>>(new Map());
  const [answer, setAnswer] = useState<Answer | null>(null);

  const keep = useServerAction(keepSuggestion, (data) =>
    setAnswer({
      kind: "kept",
      journeyId: data.journeyId,
      title: title.trim(),
      note: pageNote(data.page) || (visibility === "link" ? "People with the link can open it." : "Only you can see it for now."),
    }),
  );
  const dismiss = useServerAction(setSuggestionDismissed, () => setAnswer((now) => (now ? null : { kind: "no" })));
  const undo = useServerAction(undoKeep, () => setAnswer(null));
  const busy = keep.pending || dismiss.pending || undo.pending;
  const problem = keep.problem ?? dismiss.problem ?? undo.problem;

  const isIn = (reel: Suggestion["reels"][number]) => chosen.get(reel.id) ?? reel.sure;
  const included = suggestion.reels.filter(isIn);

  if (answer) {
    return (
      <Panel className="grid justify-items-start gap-3.5 nav:px-12 nav:py-14">
        <h2 role="status" className="text-[34px] leading-[1.05] font-medium tracking-[-0.05em] nav:text-[44px]">
          {answer.kind === "kept" ? `${answer.title} is a journey now` : "Left as it was"}
        </h2>
        <p className="text-lead">
          {answer.kind === "kept"
            ? `${answer.note} The next episode you post joins by itself.`
            : "Orbit won’t suggest this one again. The Reels are still with your others."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {answer.kind === "kept" ? (
            <Link href={`/dashboard/journeys/${answer.journeyId}`} className={buttonVariants()}>
              Open journey
            </Link>
          ) : null}
          <Link href="/dashboard/journeys" className={buttonVariants({ variant: answer.kind === "kept" ? "secondary" : "default" })}>
            Back to journeys
          </Link>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() =>
              answer.kind === "kept" ? undo.run({ journeyId: answer.journeyId, candidateId: suggestion.id }) : dismiss.run(suggestion.id, false)
            }
          >
            Undo
          </Button>
        </div>
        {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
      </Panel>
    );
  }

  return (
    <Panel className="grid grid-cols-1 gap-7 nav:gap-14 nav:px-11 nav:py-10 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
      <form
        className="flex flex-col gap-6 self-start wide:sticky wide:top-6"
        onSubmit={(event) => {
          event.preventDefault();
          keep.run({
            candidateId: suggestion.id,
            title,
            visibility,
            included: included.map((reel) => reel.id),
            // Only what was left out on purpose. The rest stays an open question.
            excluded: suggestion.reels.filter((reel) => chosen.get(reel.id) === false).map((reel) => reel.id),
          });
        }}
      >
        <div>
          <label htmlFor="review-name" className="text-muted-foreground">
            Name
          </label>
          <input
            id="review-name"
            value={title}
            maxLength={80}
            required
            onChange={(event) => setTitle(event.target.value)}
            className="w-full border-b-2 border-foreground bg-transparent pb-2 text-[36px] font-medium tracking-[-0.05em] outline-offset-8 nav:text-[44px]"
          />
        </div>
        <div>
          <h2 className="text-item">Why Orbit thinks so</h2>
          <ul className="mt-3 grid gap-2.5">
            {suggestion.reasons.map((reason) => (
              <li key={reason} className="flex gap-2.5">
                <Check aria-hidden className="mt-0.5 size-5 shrink-0 text-success" />
                {reason}
              </li>
            ))}
          </ul>
        </div>
        <fieldset>
          <legend className="text-item">Who can see it</legend>
          <div className="mt-3 grid gap-2">
            {visibilityOptions.map((option) => (
              <label
                key={option.value}
                className="flex min-h-14 cursor-pointer items-center gap-3.5 rounded-2xl bg-muted px-4 py-2.5 has-checked:inset-ring-2 has-checked:inset-ring-foreground has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
              >
                <input
                  type="radio"
                  name="visibility"
                  checked={visibility === option.value}
                  onChange={() => setVisibility(option.value)}
                  className="size-5 accent-black"
                />
                <span>
                  <span className="block font-medium">{option.label}</span>
                  <span className="block text-small text-muted-foreground">{option.hint}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy || included.length === 0 || !title.trim()}>
            {keep.pending ? "Keeping it…" : `Keep it, ${included.length} ${included.length === 1 ? "Reel" : "Reels"}`}
          </Button>
          <Button variant="secondary" disabled={busy} onClick={() => dismiss.run(suggestion.id, true)}>
            Not a journey
          </Button>
        </div>
      </form>
      <ul className="grid content-start gap-2.5">
        {suggestion.reels.map((reel) => {
          const on = isIn(reel);
          const name = reel.name ?? (reel.line || "Untitled Reel");
          return (
            <li
              key={reel.id}
              className="grid grid-cols-[66px_minmax(0,1fr)] items-center gap-x-3.5 gap-y-1.5 rounded-[18px] bg-[#f5f5f5] py-3 pr-4 pl-3 nav:grid-cols-[78px_minmax(0,1fr)_auto] nav:gap-x-[18px]"
            >
              <CoverThumb url={reel.coverUrl} mark={reel.name?.match(/\d+/)?.[0]} className={cn("rounded-[11px] max-nav:row-span-2", !on && "opacity-40 grayscale")} />
              <div className={on ? undefined : "text-muted-foreground"}>
                <p className="line-clamp-2">
                  {reel.name ? <span className="font-medium">{reel.name}. </span> : null}
                  {reel.line || (reel.name ? "" : "No caption")}
                </p>
                <p className="text-small text-muted-foreground">
                  {shortDate(reel.publishedAt)}
                  {reel.sure || !reel.why ? "" : `. ${reel.why}.`}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="justify-self-start bg-[#e6e6e6]"
                aria-label={`${on ? "Leave out" : "Put in"} ${name}`}
                onClick={() => setChosen((now) => new Map(now).set(reel.id, !on))}
              >
                {on ? "Leave out" : "Put it in"}
              </Button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { shortDate } from "@/lib/dates";
import type { OwnJourney, Suggestion } from "../queries";
import { CoverThumb } from "./strand";
import { VisibilitySelect } from "./visibility-select";

const row = "relative grid grid-cols-1 gap-4 nav:grid-cols-[300px_minmax(0,1fr)] nav:gap-9 nav:py-[26px] nav:pr-[26px] nav:pl-[34px]";

function Covers({ items }: { items: readonly { id: string; coverUrl: string | null }[] }) {
  return (
    <ol aria-hidden className="grid grid-cols-4 gap-2 nav:grid-cols-8">
      {items.slice(-8).map((item, index, all) => (
        <li key={item.id} className={index < all.length - 4 ? "max-nav:hidden" : undefined}>
          <CoverThumb url={item.coverUrl} className="rounded-[14px]" />
        </li>
      ))}
    </ol>
  );
}

export function JourneyRow({ journey }: { journey: OwnJourney }) {
  const { episodes } = journey;
  const latest = episodes.reduce<string | null>((a, b) => (a && a > b.publishedAt ? a : b.publishedAt), null);
  return (
    <Panel className={row}>
      <div className="flex flex-col">
        <h2 className="text-[29px] leading-[1.08] font-medium tracking-[-0.045em] text-balance nav:text-[32px]">
          <Link href={`/dashboard/journeys/${journey.id}`} className="hover:underline hover:decoration-1 hover:underline-offset-4">
            {journey.title}
          </Link>
        </h2>
        <p className="mt-1.5 text-muted-foreground">
          {episodes.length} {episodes.length === 1 ? "episode" : "episodes"}
          {latest ? `, latest ${shortDate(latest)}` : ""}
        </p>
        {journey.waiting > 0 ? (
          <p className="mt-1.5">
            <Link href={`/dashboard/journeys/${journey.id}`} className="inline-flex min-h-11 items-center gap-2 underline decoration-1 underline-offset-4">
              <span aria-hidden className="size-2.5 rounded-full bg-now" />
              {journey.waiting} {journey.waiting === 1 ? "Reel" : "Reels"} to check
            </Link>
          </p>
        ) : null}
        <div className="mt-auto pt-4">
          <VisibilitySelect journeyId={journey.id} title={journey.title} value={journey.visibility} />
        </div>
      </div>
      <Covers items={episodes} />
    </Panel>
  );
}

export function SuggestionRow({ suggestion }: { suggestion: Suggestion }) {
  const sure = suggestion.reels.filter((reel) => reel.sure);
  return (
    <section className={`${row} rounded-3xl px-[18px] py-[22px] inset-ring-2 inset-ring-[#dadada] nav:rounded-panel`}>
      <div className="flex flex-col">
        <h2 className="text-[29px] leading-[1.08] font-medium tracking-[-0.045em] nav:text-[32px]">{suggestion.title}?</h2>
        <p className="mt-1.5 text-muted-foreground">
          {sure.length} Reels. {suggestion.reasons[0]}.
        </p>
        <div className="mt-auto pt-4">
          <Link href={`/dashboard/journeys/review/${suggestion.id}`} className={buttonVariants()}>
            Have a look
          </Link>
        </div>
      </div>
      <Covers items={sure} />
    </section>
  );
}

export function NoJourneys({ connected }: { connected: boolean }) {
  return (
    <Panel className="grid grid-cols-1 gap-6 nav:grid-cols-2 nav:gap-10 nav:px-12 nav:py-14">
      <div>
        <h2 className="text-[32px] font-medium tracking-[-0.045em] nav:text-[40px]">No series yet</h2>
        <p className="mt-3.5 mb-6 max-w-[26em] text-muted-foreground">
          {connected
            ? "Orbit looks for Reels that share a number, a hashtag or the same first words. Three is enough. Start your next captions like one of these and carry on posting."
            : "Connect Instagram and Orbit looks for Reels that share a number, a hashtag or the same first words. You don’t upload anything."}
        </p>
        {connected ? (
          <Link href="/dashboard/journeys/reels" className={buttonVariants({ variant: "secondary" })}>
            See my Reels
          </Link>
        ) : (
          <Link href="/onboarding/instagram?from=settings" className={buttonVariants()}>
            Connect Instagram
          </Link>
        )}
      </div>
      <div aria-hidden className="grid content-center gap-2 [&_b]:-ml-1 [&_b]:rounded-[5px] [&_b]:bg-highlight [&_b]:px-1 [&_b]:py-0.5 [&_b]:font-medium [&_span]:rounded-[14px] [&_span]:bg-muted [&_span]:px-5 [&_span]:py-[18px]">
        <span>
          <b>Day 1.</b> It is very early.
        </span>
        <span>
          <b>Part 1.</b> The wall comes down.
        </span>
        <span>
          Sketchbook tour. <b>#mythirtydays</b>
        </span>
      </div>
    </Panel>
  );
}

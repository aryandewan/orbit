"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Segmented, SwitchRow } from "@/components/ui/controls";
import { ErrorNote } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toaster";
import { setReelHidden, updateJourney } from "@/features/journeys/actions";
import { CoverThumb } from "@/features/journeys/components/strand";
import type { LibraryReel, Visibility } from "@/features/journeys/queries";
import { pageNote, visibilityOptions } from "@/features/journeys/visibility";
import { setPageLive, setSearchIndexing } from "@/features/profiles/actions";
import { useServerAction } from "@/hooks/use-server-action";

type Journey = { id: string; title: string; visibility: Visibility; episodes: number; coverUrl: string | null };

export function PrivacySettings({
  journeys,
  hidden,
  page,
  searchIndexing,
}: {
  journeys: Journey[];
  hidden: LibraryReel[];
  page: "live" | "down" | "never";
  searchIndexing: boolean;
}) {
  const live = useServerAction(setPageLive, () => toast(page === "live" ? "Your page is down. Nobody can open it." : "Your page is up again."));
  const search = useServerAction(setSearchIndexing);
  const show = useServerAction(setReelHidden, () => toast("That Reel can show again."));
  const problem = live.problem ?? search.problem;
  return (
    <>
      <Panel>
        <h2 className="mb-2 text-panel">Who can see each journey</h2>
        {journeys.length === 0 ? <p className="text-muted-foreground">You don’t have any journeys yet.</p> : null}
        {journeys.map((journey) => (
          <JourneyAccess key={journey.id} journey={journey} />
        ))}
      </Panel>
      <div className="grid grid-cols-1 items-start gap-3 nav:gap-5 wide:grid-cols-2">
        <Panel>
          <h2 className="text-panel">Hidden Reels</h2>
          <p className="mt-1.5 mb-[18px] text-muted-foreground">Off your page and out of every journey. Still on Instagram.</p>
          {hidden.length === 0 ? <p className="mb-5">Nothing hidden.</p> : null}
          <ul className="mb-5 flex flex-wrap gap-3 empty:hidden">
            {hidden.slice(0, 6).map((reel) => (
              <li key={reel.id} className="w-[100px] nav:w-[128px]">
                <CoverThumb url={reel.coverUrl} className="mb-2 rounded-2xl" />
                <p className="line-clamp-2 text-small leading-[1.3]">{reel.line || "No caption"}</p>
                <button
                  type="button"
                  disabled={show.pending}
                  aria-label={`Show ${reel.line || "this Reel"} again`}
                  onClick={() => show.run(reel.id, false)}
                  className="min-h-9 text-small underline decoration-1 underline-offset-4"
                >
                  Show again
                </button>
              </li>
            ))}
          </ul>
          {show.problem ? <ErrorNote className="mb-4">{show.problem.message}</ErrorNote> : null}
          <Link href="/dashboard/journeys/reels" className={buttonVariants({ variant: "secondary" })}>
            Choose Reels to hide
          </Link>
        </Panel>
        <Panel className="grid gap-1">
          <h2 className="mb-2.5 text-panel">Your page</h2>
          <SwitchRow
            label="Let people open my page"
            hint={
              page === "never"
                ? "It isn’t live yet. Put it live from the Page screen."
                : page === "live"
                  ? undefined
                  : "Your page and every journey are closed. Nothing on them is lost."
            }
            checked={page === "live"}
            disabled={page === "never" || live.pending}
            onChange={(next) => live.run(next)}
          />
          <SwitchRow
            label="Let search engines list my page"
            hint="It can take them a few weeks to notice a change."
            checked={searchIndexing}
            disabled={search.pending}
            onChange={(next) => search.run(next)}
          />
          {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
        </Panel>
      </div>
    </>
  );
}

function JourneyAccess({ journey }: { journey: Journey }) {
  const { run, pending, problem } = useServerAction(updateJourney, (data) => {
    const note = pageNote(data.page);
    if (note) toast(note);
  });
  return (
    <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-[18px] gap-y-3 border-[#eaeaea] py-3.5 not-first-of-type:border-t nav:grid-cols-[auto_minmax(0,1fr)_auto]">
      <CoverThumb url={journey.coverUrl} className="w-[52px] rounded-[10px]" />
      <div className="min-w-0">
        <h3 className="truncate text-item">{journey.title}</h3>
        <p className="text-small text-muted-foreground">
          {journey.episodes} {journey.episodes === 1 ? "episode" : "episodes"}
        </p>
      </div>
      <Segmented
        label={`Who can see ${journey.title}`}
        value={journey.visibility}
        disabled={pending}
        options={visibilityOptions.map(({ value, label }) => ({ value, label: value === "public" ? "My page" : label }))}
        onChange={(visibility) => run({ journeyId: journey.id, visibility })}
        className="max-nav:col-span-full"
      />
      {problem ? <ErrorNote className="col-span-full">{problem.message}</ErrorNote> : null}
    </div>
  );
}

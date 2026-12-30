import type { Metadata } from "next";
import { CircleAlert } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Notice, PageHeader, Panel } from "@/components/ui/panel";
import { appHost } from "@/config/site";
import { nameTaps } from "@/features/analytics/labels";
import { loadAnalytics } from "@/features/analytics/queries";
import { requireCreator } from "@/features/auth/session";
import { CheckNow } from "@/features/home/components/check-now";
import { getSyncStatus, type SyncStatus } from "@/features/integrations/instagram/status";
import { DismissButton } from "@/features/journeys/components/dismiss-button";
import { CoverThumb } from "@/features/journeys/components/strand";
import { loadJourneys, loadLibrary, loadSuggestions, type LibraryReel, type OwnJourney, type Suggestion } from "@/features/journeys/queries";
import { byId } from "@/lib/collections";
import { Scaled } from "@/features/profiles/components/page-preview";
import { ProfilePage } from "@/features/profiles/components/profile-page";
import { loadPage, type PageState } from "@/features/profiles/queries";
import { Screen, ScreenSkeleton } from "@/features/shell/components/screen";
import { isoDay, shortDate } from "@/lib/dates";
import { requestTime } from "@/lib/now";
import { createSessionClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Home" };
const DAY = 86_400_000;

const newestOf = (journey: OwnJourney) =>
  journey.episodes.reduce<OwnJourney["episodes"][number] | null>((a, b) => (a && a.publishedAt >= b.publishedAt ? a : b), null);

async function Home() {
  const { userId, username } = await requireCreator();
  const db = await createSessionClient();
  const today = await requestTime();
  const [status, page, journeys, suggestions, latest, report] = await Promise.all([
    getSyncStatus(db),
    loadPage(db, userId),
    loadJourneys(db),
    loadSuggestions(db),
    loadLibrary(db, 5),
    loadAnalytics(db, isoDay(today - 6 * DAY), isoDay(today)),
  ]);
  const connected = status !== null && status.account.status !== "disconnected";
  const filled = journeys
    .filter((journey) => journey.episodes.length > 0)
    .sort((a, b) => (newestOf(b)?.publishedAt ?? "").localeCompare(newestOf(a)?.publishedAt ?? ""));
  const [first, ...others] = filled;
  const newest = first ? newestOf(first) : null;
  const taps = report.totals.linkClicks + report.totals.journeyWidgetClicks;
  const live = page.published?.isLive === true;
  const titles = Object.fromEntries(journeys.map((journey) => [journey.id, journey.title]));
  const { title, lead } = headline({ status, connected, live, suggestions: suggestions.length, journeys: filled.length, newest: newest?.name ?? null, taps });

  return (
    <Screen>
      <PageHeader title={title} lead={lead} actions={connected && status.account.status === "active" ? <CheckNow status={status} /> : null} />
      {status?.account.status === "needs_reauth" ? (
        <Notice
          tone="problem"
          icon={<CircleAlert aria-hidden className="size-[22px] shrink-0" strokeWidth={1.8} />}
          action={
            <Link href="/onboarding/instagram?from=settings" className={buttonVariants()}>
              Reconnect
            </Link>
          }
        >
          <b className="font-medium">Instagram needs you to sign in again.</b>{" "}
          <span className="text-foreground">
            {status.account.lastSyncedAt ? `New Reels haven’t come in since ${shortDate(status.account.lastSyncedAt)}.` : "New Reels have stopped coming in."}
          </span>
        </Notice>
      ) : null}
      {!live ? (
        <Notice
          action={
            <Link href="/dashboard/editor" className={buttonVariants()}>
              {page.published ? "Open the editor" : "Finish my page"}
            </Link>
          }
        >
          {page.published ? "Your page is switched off. Only you can see it." : "Your page isn’t live yet. Only you can see it."}
        </Notice>
      ) : null}
      {suggestions.map((suggestion) => (
        <SuggestionPanel key={suggestion.id} suggestion={suggestion} />
      ))}
      {first ? <Hero journey={first} username={username} live={live} /> : null}
      {!connected ? <NoInstagram /> : null}
      <div className="grid grid-cols-1 items-start gap-3 nav:gap-5 wide:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
        {latest.length > 0 ? <CameIn reels={latest} /> : <Tapped rows={nameTaps(report.widgets, page.content.widgets, titles)} />}
        <YourPage page={page} username={username} journeys={journeys} live={live} />
      </div>
      {others.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 nav:gap-5 wide:grid-cols-2">
          {others.slice(0, 4).map((journey) => (
            <Panel key={journey.id}>
              <div className="mb-[18px] flex items-center justify-between gap-3.5">
                <div className="min-w-0">
                  <h2 className="truncate text-panel">{journey.title}</h2>
                  <p className="text-muted-foreground">
                    {journey.episodes.length} {journey.episodes.length === 1 ? "episode" : "episodes"}
                  </p>
                </div>
                <Link href={`/dashboard/journeys/${journey.id}`} aria-label={`Open ${journey.title}`} className={buttonVariants({ variant: "secondary", size: "sm" })}>
                  Open
                </Link>
              </div>
              <ol aria-hidden className="grid grid-cols-4 gap-2 nav:grid-cols-6">
                {journey.episodes.slice(-6).map((episode, index, all) => (
                  <li key={episode.id} className={index < all.length - 4 ? "max-nav:hidden" : undefined}>
                    <CoverThumb url={episode.coverUrl} mark={episode.number === null ? "" : String(episode.number)} className="rounded-[14px]" />
                  </li>
                ))}
              </ol>
            </Panel>
          ))}
        </div>
      ) : null}
    </Screen>
  );
}

function headline(state: { status: SyncStatus | null; connected: boolean; live: boolean; suggestions: number; journeys: number; newest: string | null; taps: number }) {
  const { status, connected, live, suggestions, journeys, newest, taps } = state;
  if (status?.account.status === "needs_reauth") {
    return { title: newest ? `Paused at ${newest.charAt(0).toLowerCase()}${newest.slice(1)}.` : "Instagram is paused.", lead: "Your page and journeys are still up." };
  }
  if (suggestions > 0) {
    return { title: suggestions === 1 ? "One thing to look at." : `${suggestions} things to look at.`, lead: "Everything else sorted itself." };
  }
  if (connected && status?.job && ["queued", "running", "paused"].includes(status.job.status) && journeys === 0) {
    return { title: "Bringing in your Reels.", lead: "You can close this. Orbit keeps going." };
  }
  if (newest) return { title: `${newest} is in its place.`, lead: "New episodes join when you post." };
  const weekly = taps > 0 ? `${taps} ${taps === 1 ? "tap" : "taps"} this week.` : "Nobody has tapped anything this week yet.";
  return live ? { title: "Your page is live.", lead: weekly } : { title: "Nearly there.", lead: "Put your page live when you’re happy with it." };
}

function SuggestionPanel({ suggestion }: { suggestion: Suggestion }) {
  const sure = suggestion.reels.filter((reel) => reel.sure);
  return (
    <section aria-label={`Suggestion: ${suggestion.title}`} className="grid grid-cols-1 items-center gap-3.5 rounded-3xl bg-card p-[18px] nav:grid-cols-[auto_minmax(0,1fr)_auto] nav:gap-[26px] nav:rounded-panel nav:py-5 nav:pr-7 nav:pl-5">
      <ol aria-hidden className="flex w-[216px] gap-2">
        {sure.slice(-3).map((reel) => (
          <li key={reel.id} className="flex-1">
            <CoverThumb url={reel.coverUrl} className="rounded-[14px]" />
          </li>
        ))}
      </ol>
      <div>
        <h2 className="text-panel">{suggestion.title}</h2>
        <p className="text-muted-foreground">
          {sure.length} Reels look like a series. {suggestion.reasons[0]}.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link href={`/dashboard/journeys/review/${suggestion.id}`} className={buttonVariants()}>
          Have a look
        </Link>
        <DismissButton id={suggestion.id} title={suggestion.title} />
      </div>
    </section>
  );
}

function Hero({ journey, username, live }: { journey: OwnJourney; username: string; live: boolean }) {
  const { episodes } = journey;
  const start = episodes.reduce((a, b) => (a < b.publishedAt ? a : b.publishedAt), episodes[0].publishedAt);
  const newest = newestOf(journey);
  return (
    <Panel className="grid grid-cols-1 items-stretch gap-[22px] nav:px-9 nav:pt-9 nav:pb-[30px] wide:grid-cols-[270px_minmax(0,1fr)] wide:gap-9">
      <div className="flex flex-col">
        <h2 className="text-[34px] leading-[1.08] font-medium tracking-[-0.045em] text-balance">{journey.title}</h2>
        <p className="mt-2 text-muted-foreground">
          {episodes.length} {episodes.length === 1 ? "episode" : "episodes"} since {shortDate(start)}
        </p>
        <div className="mt-auto flex flex-wrap gap-2 pt-6">
          <Link href={`/dashboard/journeys/${journey.id}`} className={buttonVariants()}>
            Open journey
          </Link>
          {live && journey.visibility !== "private" ? (
            <Link href={`/${username}/journey/${journey.slug}`} prefetch={false} className={buttonVariants({ variant: "secondary" })}>
              See it live
            </Link>
          ) : null}
        </div>
      </div>
      <ol className="flex items-end gap-2">
        {episodes.slice(-8).map((episode, index, all) => (
          <li key={episode.id} className={cn("min-w-0 flex-1", index < all.length - 4 && "max-nav:hidden", index === all.length - 1 && all.length > 3 && "grow-[2.35]")}>
            <CoverThumb url={episode.coverUrl} mark={episode.number === null ? "" : String(episode.number)} className="rounded-[14px]" />
            <span className="mt-2 block truncate text-small font-medium">
              {episode.name ?? "\u00a0"}
              {episode.id === newest?.id ? <span aria-hidden className="ml-1.5 inline-block size-2 rounded-full bg-now align-[1px]" /> : null}
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

function CameIn({ reels }: { reels: LibraryReel[] }) {
  return (
    <Panel>
      <div className="mb-[18px] flex items-center justify-between gap-3.5">
        <h2 className="text-panel">Came in lately</h2>
        <Link href="/dashboard/journeys/reels" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          All Reels
        </Link>
      </div>
      <ul>
        {reels.map((reel) => (
          <li key={reel.id} className="grid grid-cols-[52px_minmax(0,1fr)] items-center gap-x-3.5 border-[#eaeaea] py-[11px] not-first:border-t nav:grid-cols-[52px_minmax(0,1fr)_auto] nav:gap-x-4">
            <CoverThumb url={reel.coverUrl} className="rounded-[9px] max-nav:row-span-2" />
            <div className="min-w-0">
              <p className="truncate">{reel.line || "No caption"}</p>
              <p className="text-small text-muted-foreground">{shortDate(reel.publishedAt)}</p>
            </div>
            {reel.journey ? (
              <Link
                href={`/dashboard/journeys/${reel.journey.id}`}
                className="max-w-[220px] truncate text-small text-muted-foreground nav:rounded-[9px] nav:bg-secondary nav:px-3 nav:py-[7px] nav:font-medium nav:text-foreground"
              >
                {reel.journey.title}
              </Link>
            ) : (
              <span className="text-small text-muted-foreground">{reel.hidden ? "Hidden" : "On its own"}</span>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Tapped({ rows }: { rows: { label: string; taps: number }[] }) {
  return (
    <Panel>
      <h2 className="mb-[18px] text-panel">Tapped this week</h2>
      {rows.length === 0 ? (
        <p className="text-muted-foreground">Nothing yet. Put your address where people can find it, and taps show up here.</p>
      ) : (
        <table className="w-full">
          <thead className="text-left text-small text-muted-foreground">
            <tr>
              <th scope="col" className="border-b border-border pb-2.5 font-normal">
                On your page
              </th>
              <th scope="col" className="border-b border-border pb-2.5 text-right font-normal">
                Taps
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 6).map((row) => (
              <tr key={row.label} className="border-[#eaeaea] not-first:border-t">
                <th scope="row" className="py-[15px] text-left font-medium">
                  {row.label}
                </th>
                <td className="py-[15px] text-right tabular-nums">{row.taps}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Panel>
  );
}

function NoInstagram() {
  return (
    <Panel className="grid grid-cols-1 items-center gap-[22px] nav:p-9 wide:grid-cols-2 wide:gap-10">
      <div>
        <h2 className="text-[34px] font-medium tracking-[-0.045em]">Post Reels too?</h2>
        <p className="mt-3 mb-[22px] max-w-[28em] text-muted-foreground">
          Orbit can read them from Instagram, find the series and put them on this page. You don’t upload anything.
        </p>
        <Link href="/onboarding/instagram?from=settings" className={buttonVariants()}>
          Connect Instagram
        </Link>
      </div>
      <div aria-hidden className="flex gap-2">
        {["m16", "m10", "m14", "m9", "m12"].map((name) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={name} src={`/samples/${name}.webp`} alt="" className="aspect-[3/4] min-w-0 flex-1 rounded-[14px] object-cover" />
        ))}
      </div>
    </Panel>
  );
}

function YourPage({ page, username, journeys, live }: { page: PageState; username: string; journeys: OwnJourney[]; live: boolean }) {
  return (
    <Panel className="flex flex-col self-stretch">
      <div className="mb-[18px] flex items-center justify-between gap-3.5">
        <h2 className="text-panel">Your page</h2>
        <Link href="/dashboard/editor" className={buttonVariants({ variant: "secondary", size: "sm" })}>
          Edit
        </Link>
      </div>
      {/* The preview holds links of its own, so the link over it is a neighbour. */}
      <div className="relative shrink-0 grow basis-[340px] overflow-hidden rounded-[18px] bg-stage">
        <div aria-hidden inert className="absolute inset-x-0 top-[26px] bottom-0 mx-auto w-[264px] overflow-hidden rounded-t-[26px] border-[7px] border-b-0 border-primary bg-white">
          <Scaled width={390} className="h-full">
            <ProfilePage
              username={username}
              address={`${appHost()}/${username}`}
              content={page.content}
              journeys={byId(journeys.filter((journey) => journey.visibility === "public"))}
              preview={{ heading: "p" }}
            />
          </Scaled>
        </div>
        <Link
          href={live ? `/${username}` : "/dashboard/editor"}
          prefetch={false}
          aria-label={live ? "See your page" : "Open your page in the editor"}
          className="absolute inset-0 rounded-[18px]"
        />
      </div>
    </Panel>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<ScreenSkeleton panels={2} />}>
      <Home />
    </Suspense>
  );
}

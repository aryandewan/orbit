import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache, Suspense } from "react";
import { appUrl } from "@/config/site";
import { Tracker } from "@/features/analytics/components/tracker";
import { usernameSchema } from "@/features/auth/schemas";
import { JourneyInvite, JourneysLink } from "@/features/growth/components/journey-invite";
import { PoweredBy, ReportLink } from "@/features/growth/components/powered-by";
import { Visiting } from "@/features/growth/components/visiting";
import { JourneyReader } from "@/features/journeys/components/journey-reader";
import { ShareLink } from "@/features/journeys/components/share-link";
import { journeyUnit } from "@/features/journeys/episode-title";
import { journeySpan } from "@/features/journeys/span";
import { pictureUrl } from "@/features/media/picture-url";
import { lookFonts } from "@/features/profiles/looks/fonts";
import { getPublicJourney } from "@/features/profiles/queries";
import "@/features/profiles/looks/looks.css";
import "@/features/journeys/components/journey-page.css";

type Props = PageProps<"/[username]/journey/[slug]">;

// The whole page waits for the journey. Next.js has sent the headers by then, so
// a missing one says so with a 200 and a `noindex` tag, except to link
// preview bots, which get a 404. See docs/architecture.md.
export const instant = false;

const load = cache(async (params: Props["params"]) => {
  const { username, slug } = await params;
  const name = usernameSchema.safeParse(username.toLowerCase());
  if (!name.success || !/^[a-z0-9-]{1,80}$/.test(slug)) notFound();
  if (name.data !== username) permanentRedirect(`/${name.data}/journey/${slug}`);
  const journey = await getPublicJourney(name.data, slug);
  // An empty journey looks the same as a private one: there is nothing here.
  if (!journey || journey.episodes.length === 0) notFound();
  return journey;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const journey = await load(params);
  const path = `/${journey.username}/journey/${journey.slug}`;
  const title = `${journey.title} by ${journey.displayName}`;
  const description = `${journeySpan(journey.episodes)} Every episode in order, from the start.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "website", title, description, url: path, siteName: "Orbit" },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: journey.searchIndexing && journey.visibility === "public", follow: true },
  };
}

export default async function JourneyPage({ params }: Props) {
  const journey = await load(params);
  const { username, displayName, avatarPath, appearance, instagramUsername } = journey;
  const path = `/${username}/journey/${journey.slug}`;
  return (
    <Visiting>
      <div className={`lo lo-${appearance.look} jy ${lookFonts}`}>
        <header className="jt">
          <Link href={`/${username}`}>
            <span className="jt-av" aria-hidden>
              {avatarPath ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={pictureUrl(avatarPath)} alt="" />
              ) : (
                Array.from(displayName)[0]?.toUpperCase()
              )}
            </span>
            <span className="truncate">{displayName}</span>
          </Link>
          <ShareLink url={appUrl(path)} className="pb" />
        </header>
        <main>
          <Suspense>
            <JourneyReader
              username={username}
              displayName={displayName}
              instagramUsername={instagramUsername}
              journeyId={journey.id}
              slug={journey.slug}
              title={journey.title}
              meta={`${journeySpan(journey.episodes)} Each one opens on Instagram.`}
              episodes={journey.episodes}
            />
          </Suspense>
          <JourneyInvite username={username} slug={journey.slug} journeyId={journey.id} unit={journeyUnit(journey.episodes)} />
        </main>
        <footer className="jf">
          <a href={`https://www.instagram.com/${encodeURIComponent(instagramUsername)}/`} rel="nofollow ugc noopener">
            Reels by @{instagramUsername} on Instagram
          </a>
          <div>
            <JourneysLink username={username} journeyId={journey.id} />
            <PoweredBy />
            <ReportLink path={path} />
          </div>
        </footer>
        <Tracker username={username} journeyId={journey.id} />
      </div>
    </Visiting>
  );
}

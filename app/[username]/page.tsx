import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { appHost } from "@/config/site";
import { Tracker } from "@/features/analytics/components/tracker";
import { usernameSchema } from "@/features/auth/schemas";
import { OrbitFoot } from "@/features/growth/components/orbit-foot";
import { Visiting } from "@/features/growth/components/visiting";
import { ProfilePage } from "@/features/profiles/components/profile-page";
import { getPublicProfile } from "@/features/profiles/queries";

type Props = PageProps<"/[username]">;

// The whole page waits for the profile. Next.js has sent the headers by then, so
// a missing one says so with a 200 and a `noindex` tag, except to link
// preview bots, which get a 404. See docs/architecture.md.
export const instant = false;

const load = cache(async (params: Props["params"]) => {
  const { username } = await params;
  const name = usernameSchema.safeParse(username.toLowerCase());
  if (!name.success) notFound();
  if (name.data !== username) permanentRedirect(`/${name.data}`);
  const profile = await getPublicProfile(name.data);
  if (!profile) notFound();
  return profile;
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username, content, searchIndexing } = await load(params);
  const title = content.displayName || username;
  const description = content.bio || `Links, projects and journeys by ${title}.`;
  const path = `/${username}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: path },
    openGraph: { type: "profile", title, description, url: path, siteName: "Orbit", username },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: searchIndexing, follow: true },
  };
}

export default async function PublicProfilePage({ params }: Props) {
  const { username, content, journeys } = await load(params);
  return (
    <main>
      <Visiting>
        <ProfilePage
          username={username}
          address={`${appHost()}/${username}`}
          content={content}
          journeys={journeys}
          footer={<OrbitFoot username={username} />}
        />
      </Visiting>
      <Tracker username={username} />
    </main>
  );
}

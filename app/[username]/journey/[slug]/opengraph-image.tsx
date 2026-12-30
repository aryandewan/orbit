import { cardSize, socialCard } from "@/components/site/social-card";
import { appHost } from "@/config/site";
import { usernameSchema } from "@/features/auth/schemas";
import { journeySpan } from "@/features/journeys/span";
import { getPublicJourney } from "@/features/profiles/queries";

export const alt = "A journey on Orbit";
export const size = cardSize;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ username: string; slug: string }> }) {
  const { username, slug } = await params;
  const name = usernameSchema.safeParse(username);
  const journey = name.success && /^[a-z0-9-]{1,80}$/.test(slug) ? await getPublicJourney(name.data, slug) : null;
  if (!journey || journey.episodes.length === 0) return new Response("Not found", { status: 404 });
  return socialCard({
    title: journey.title,
    line: `By ${journey.displayName}. ${journeySpan(journey.episodes)}`,
    address: `${appHost()}/${journey.username}`,
  });
}

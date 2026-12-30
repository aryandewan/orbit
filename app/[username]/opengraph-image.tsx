import { cardSize, socialCard } from "@/components/site/social-card";
import { appHost } from "@/config/site";
import { usernameSchema } from "@/features/auth/schemas";
import { getPublicProfile } from "@/features/profiles/queries";

export const alt = "A page on Orbit";
export const size = cardSize;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ username: string }> }) {
  const name = usernameSchema.safeParse((await params).username);
  const profile = name.success ? await getPublicProfile(name.data) : null;
  if (!profile) return new Response("Not found", { status: 404 });
  const { username, content } = profile;
  return socialCard({ title: content.displayName || username, line: content.bio, address: `${appHost()}/${username}` });
}

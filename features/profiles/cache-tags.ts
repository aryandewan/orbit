import "server-only";
import { revalidateTag, updateTag } from "next/cache";

/** Tags a visitor-facing page. Usernames are public, so they are safe in a tag. */
export const pageTag = (username: string) => `page:${username}`;
/** The list of pages search engines may read. */
export const SITEMAP_TAG = "sitemap";

const tags = (username: string) => [pageTag(username), SITEMAP_TAG];

/** For Server Actions: the person who made the change sees it right away. */
export function updatePage(username: string | null | undefined): void {
  if (username) for (const tag of tags(username)) updateTag(tag);
}

/** The same for route handlers and jobs, where `updateTag` isn't allowed. */
export function revalidatePage(username: string | null | undefined): void {
  if (username) for (const tag of tags(username)) revalidateTag(tag, { expire: 0 });
}

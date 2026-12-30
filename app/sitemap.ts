import type { MetadataRoute } from "next";
import { cacheLife, cacheTag } from "next/cache";
import { appUrl } from "@/config/site";
import { SITEMAP_TAG } from "@/features/profiles/cache-tags";
import { errorName, log } from "@/lib/log";
import { requestTime } from "@/lib/now";
import { createAdminClient } from "@/lib/supabase/admin";

/** Public pages whose owners let search engines list them. */
async function creatorPages(): Promise<MetadataRoute.Sitemap> {
  "use cache";
  cacheTag(SITEMAP_TAG);
  cacheLife({ stale: 60, revalidate: 600, expire: 3600 });
  const { data, error } = await createAdminClient().rpc("list_indexable_pages", { p_limit: 20_000 });
  if (error) throw new Error("Could not list pages", { cause: error });
  return data.map((page) => ({
    url: appUrl(page.slug ? `/${page.username}/journey/${page.slug}` : `/${page.username}`),
    lastModified: page.updated_at,
  }));
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Made when it's asked for. A build has no database to read.
  await requestTime();
  const own = ["/", "/signup", "/privacy", "/terms", "/accessibility"].map((path) => ({ url: appUrl(path) }));
  try {
    return [...own, ...(await creatorPages())];
  } catch (error) {
    log("error", "sitemap.failed", { code: errorName(error) });
    return own;
  }
}

import { cardSize, socialCard } from "@/components/site/social-card";
import { appHost, site } from "@/config/site";

export const alt = `${site.name}: ${site.tagline}`;
export const size = cardSize;
export const contentType = "image/png";

export default function Image() {
  return socialCard({ title: site.tagline, line: "One page for your links, projects and everything you make.", address: appHost() });
}

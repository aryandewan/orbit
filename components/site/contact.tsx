import { site } from "@/config/site";

/** How to reach the people behind Orbit, once an address is set. */
export function Contact({ children }: { children: string }) {
  if (!site.contactEmail) return null;
  return (
    <p>
      {children} <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
    </p>
  );
}

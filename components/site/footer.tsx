import Link from "next/link";
import { cn } from "@/lib/utils";

export const siteLinks = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/accessibility", label: "Accessibility" },
] as const;

export function SiteFooter({ className }: { className?: string }) {
  return (
    <footer className={cn("flex flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 pb-7 text-small text-muted-foreground nav:px-10", className)}>
      <p>Orbit keeps your links, projects and Reels in one place.</p>
      <nav aria-label="About Orbit" className="flex flex-wrap gap-x-6">
        {siteLinks.map((link) => (
          <Link key={link.href} href={link.href} className="inline-flex min-h-11 items-center hover:text-foreground">
            {link.label}
          </Link>
        ))}
      </nav>
    </footer>
  );
}

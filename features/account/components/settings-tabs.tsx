"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/dashboard/settings", label: "Account" },
  { href: "/dashboard/settings/integrations", label: "Instagram" },
  { href: "/dashboard/settings/privacy", label: "Privacy" },
] as const;

export function SettingsTabs() {
  const path = usePathname();
  return (
    <nav aria-label="Settings" className="mb-1 flex w-fit gap-1 rounded-[14px] bg-[#e4e4e4] p-1 max-nav:w-full">
      {tabs.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? "page" : undefined}
          className="flex min-h-11 flex-1 items-center justify-center rounded-[11px] px-4 max-nav:px-2 text-[#4f4f4f] hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/** The shape of a settings panel while it loads. */
export function PanelSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">
        Loading
      </p>
      <div aria-hidden className="h-[320px] rounded-3xl bg-card nav:rounded-panel" />
    </>
  );
}

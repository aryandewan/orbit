"use client";

import { ChartNoAxesColumn, Clapperboard, House, PanelsTopLeft, Settings2 } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Home", icon: House },
  { href: "/dashboard/editor", label: "Page", icon: PanelsTopLeft },
  { href: "/dashboard/journeys", label: "Journeys", icon: Clapperboard },
  { href: "/dashboard/analytics", label: "Analytics", icon: ChartNoAxesColumn },
  { href: "/dashboard/settings", label: "Settings", icon: Settings2 },
] as const;

/** The menu works before the address is known. It just doesn't mark where you are yet. */
export function MainNav() {
  return (
    <Suspense fallback={<Items path="" />}>
      <Here />
    </Suspense>
  );
}

function Here() {
  return <Items path={usePathname()} />;
}

function Items({ path }: { path: string }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 flex justify-between bg-card px-2.5 pt-1.5 pb-[max(14px,env(safe-area-inset-bottom))] nav:static nav:gap-1 nav:bg-transparent nav:p-0"
    >
      {items.map(({ href, label, icon: Icon }) => {
        const here = href === "/dashboard" ? path === href : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={here ? "page" : undefined}
            className={cn(
              "flex min-h-[54px] flex-1 flex-col items-center justify-center gap-[3px] rounded-xl text-[12.5px] text-muted-foreground hover:text-foreground nav:min-h-11 nav:flex-none nav:flex-row nav:px-[15px] nav:text-base",
              here && "font-medium text-foreground nav:bg-card",
            )}
          >
            <Icon aria-hidden className="size-[22px] nav:hidden" strokeWidth={1.8} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Wordmark } from "@/components/brand/logo";
import { Avatar } from "@/components/ui/avatar";
import { appHost } from "@/config/site";
import { requireCreator } from "@/features/auth/session";
import { pictureUrl } from "@/features/media/picture-url";
import { MainNav } from "@/features/shell/components/nav";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { robots: { index: false } };

async function Me() {
  const { userId, username } = await requireCreator();
  const db = await createSessionClient();
  const { data } = await db.from("profile_drafts").select("display_name, avatar_path").eq("profile_id", userId).maybeSingle();
  return (
    <>
      <Link href={`/${username}`} prefetch={false} className="hidden min-h-11 items-center gap-1 text-base hover:underline wide:inline-flex">
        <span className="max-w-[260px] truncate">
          {appHost()}/{username}
        </span>
        <ArrowUpRight aria-hidden className="size-5" strokeWidth={1.8} />
        <span className="sr-only">, open your page</span>
      </Link>
      <Link href="/dashboard/settings" aria-label="Your account" className="rounded-full">
        <Avatar src={data?.avatar_path ? pictureUrl(data.avatar_path) : null} name={data?.display_name || username} />
      </Link>
    </>
  );
}

export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  return (
    <>
      <a
        href="#main"
        className="fixed -top-20 left-5 z-50 rounded-[10px] bg-primary px-4 py-2.5 text-primary-foreground focus:top-2.5"
      >
        Skip to the page
      </a>
      <header className="grid grid-cols-[1fr_auto] items-center px-5 py-2.5 nav:grid-cols-[1fr_auto_1fr] nav:px-10 nav:py-3.5">
        <Link href="/dashboard" aria-label="Orbit, home" className="inline-flex min-h-11 items-center justify-self-start">
          <Wordmark />
        </Link>
        <MainNav />
        <div className="flex min-h-11 items-center gap-4 justify-self-end">
          <Suspense fallback={<span aria-hidden className="size-11 rounded-full bg-[#e3e3e1]" />}>
            <Me />
          </Suspense>
        </div>
      </header>
      {children}
    </>
  );
}

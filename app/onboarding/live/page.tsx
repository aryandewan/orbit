import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CopyButton } from "@/components/copy-button";
import { Flow, FlowTitle, Phone } from "@/components/flow";
import { buttonVariants } from "@/components/ui/button";
import { appHost, appUrl } from "@/config/site";
import { requireCreator } from "@/features/auth/session";
import { loadJourneys } from "@/features/journeys/queries";
import { byId } from "@/lib/collections";
import { Scaled } from "@/features/profiles/components/page-preview";
import { ProfilePage } from "@/features/profiles/components/profile-page";
import { loadPage } from "@/features/profiles/queries";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your page is live", robots: { index: false } };

async function Live() {
  const { userId, username } = await requireCreator();
  const db = await createSessionClient();
  const [page, journeys] = await Promise.all([loadPage(db, userId), loadJourneys(db)]);
  if (!page.published?.isLive) redirect("/dashboard");
  const address = `${appHost()}/${username}`;
  return (
    <Flow
      stage={
        <div aria-hidden inert>
          <Phone>
            <Scaled width={390} className="h-full">
              <ProfilePage
                username={username}
                address={address}
                content={page.content}
                journeys={byId(journeys.filter((journey) => journey.visibility === "public"))}
                preview={{ heading: "p" }}
              />
            </Scaled>
          </Phone>
        </div>
      }
    >
      <FlowTitle lead="Paste the address into your Instagram bio and you’re done. Everything else can wait.">Your page is live</FlowTitle>
      <div className="flex flex-wrap gap-2">
        <CopyButton text={appUrl(`/${username}`)}>Copy the address</CopyButton>
        <Link href={`/${username}`} className={buttonVariants({ variant: "secondary" })}>
          See my page
        </Link>
        <Link href="/dashboard" className={buttonVariants({ variant: "secondary" })}>
          Go to Home
        </Link>
      </div>
      <p className="text-small text-muted-foreground">{address}</p>
    </Flow>
  );
}

export default function LivePage() {
  return (
    <Suspense>
      <Live />
    </Suspense>
  );
}

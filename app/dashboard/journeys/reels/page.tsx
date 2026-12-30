import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { buttonVariants } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/panel";
import { requireCreator } from "@/features/auth/session";
import { getSyncStatus } from "@/features/integrations/instagram/status";
import { Library } from "@/features/journeys/components/library";
import { loadLibrary } from "@/features/journeys/queries";
import { Screen, ScreenSkeleton } from "@/features/shell/components/screen";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your Reels" };

async function Reels() {
  await requireCreator();
  const db = await createSessionClient();
  const [status, reels] = await Promise.all([getSyncStatus(db), loadLibrary(db)]);
  return (
    <Screen>
      <BackLink href="/dashboard/journeys">Journeys</BackLink>
      <PageHeader
        title="Your Reels"
        lead={
          reels.length > 0 || status
            ? `Everything Orbit has read from ${status ? `@${status.account.username}` : "Instagram"}. Hiding one here never touches Instagram.`
            : "Connect Instagram and your Reels turn up here."
        }
      />
      {reels.length > 0 ? (
        <Library reels={reels} />
      ) : status ? null : (
        <div>
          <Link href="/onboarding/instagram?from=settings" className={buttonVariants()}>
            Connect Instagram
          </Link>
        </div>
      )}
    </Screen>
  );
}

export default function ReelsPage() {
  return (
    <Suspense fallback={<ScreenSkeleton panels={2} />}>
      <Reels />
    </Suspense>
  );
}

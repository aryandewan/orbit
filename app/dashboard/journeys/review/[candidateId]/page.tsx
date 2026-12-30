import type { Metadata } from "next";
import { Suspense } from "react";
import { z } from "zod";
import { BackLink } from "@/components/back-link";
import { PageHeader } from "@/components/ui/panel";
import { requireCreator } from "@/features/auth/session";
import { ReviewForm } from "@/features/journeys/components/review-form";
import { loadSuggestions } from "@/features/journeys/queries";
import { Screen, ScreenSkeleton } from "@/features/shell/components/screen";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Is this a journey?" };
type Props = PageProps<"/dashboard/journeys/review/[candidateId]">;

async function Review({ params }: Props) {
  await requireCreator();
  const { candidateId } = await params;
  const [suggestion] = z.uuid().safeParse(candidateId).success ? await loadSuggestions(await createSessionClient(), candidateId) : [];
  return (
    <Screen>
      <BackLink href="/dashboard/journeys">Journeys</BackLink>
      <PageHeader title="Is this a journey?" />
      <ReviewForm key={candidateId} suggestion={suggestion ?? null} />
    </Screen>
  );
}

export default function ReviewPage(props: Props) {
  return (
    <Suspense fallback={<ScreenSkeleton panels={1} />}>
      <Review {...props} />
    </Suspense>
  );
}

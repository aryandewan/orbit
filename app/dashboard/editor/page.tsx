import type { Metadata } from "next";
import { Suspense } from "react";
import { appHost } from "@/config/site";
import { requireCreator } from "@/features/auth/session";
import { Editor } from "@/features/editor/components/editor";
import { getSyncStatus } from "@/features/integrations/instagram/status";
import { loadJourneys } from "@/features/journeys/queries";
import { loadPage } from "@/features/profiles/queries";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Your page" };

async function LoadEditor() {
  const { userId, username } = await requireCreator();
  const db = await createSessionClient();
  const [page, journeys, status] = await Promise.all([loadPage(db, userId), loadJourneys(db), getSyncStatus(db)]);
  return (
    <Editor
      page={page}
      journeys={journeys}
      username={username}
      address={`${appHost()}/${username}`}
      connected={status !== null && status.account.status !== "disconnected"}
    />
  );
}

export default function EditorPage() {
  return (
    <Suspense
      fallback={
        <main id="main" tabIndex={-1} className="grid min-h-[calc(100svh-72px)] grid-cols-1 gap-5 px-2.5 pt-2.5 pb-5 nav:px-5 wide:grid-cols-[412px_minmax(0,1fr)]">
          <p role="status" className="sr-only">
            Loading your page
          </p>
          <div aria-hidden className="rounded-[30px] bg-card" />
          <div aria-hidden className="min-h-[60vh] rounded-[30px] bg-[#e6e6e6]" />
        </main>
      }
    >
      <LoadEditor />
    </Suspense>
  );
}

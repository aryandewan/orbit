import type { Metadata } from "next";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { PanelSkeleton } from "@/features/account/components/settings-tabs";
import { requireCreator } from "@/features/auth/session";
import { ConnectionSettings } from "@/features/integrations/instagram/components/connection-settings";
import { isInstagramConfigured } from "@/features/integrations/instagram/credentials";
import { getSyncStatus, loadPastSyncs } from "@/features/integrations/instagram/status";
import { createSessionClient } from "@/lib/supabase/server";
import Link from "next/link";

export const metadata: Metadata = { title: "Instagram settings" };

async function Instagram() {
  await requireCreator();
  const db = await createSessionClient();
  const [status, journeys] = await Promise.all([getSyncStatus(db), db.from("journeys").select("id", { count: "exact", head: true })]);
  const count = journeys.count ?? 0;

  if (!status || status.account.status === "disconnected") {
    return (
      <Panel className="grid justify-items-start gap-3.5 nav:px-10 nav:py-11">
        <h2 className="text-[29px] font-medium tracking-[-0.045em] nav:text-[36px]">No Instagram connected</h2>
        <p className="text-lead">
          {!isInstagramConfigured()
            ? "Connecting isn’t open yet. Your page works without it."
            : count > 0
              ? "Your journeys are still up. They won’t get new episodes until you connect again."
              : "Your page works without it. Connect if you want your Reels sorted into journeys."}
        </p>
        {isInstagramConfigured() ? (
          <Link href="/onboarding/instagram?from=settings" className={buttonVariants()}>
            Connect Instagram
          </Link>
        ) : null}
      </Panel>
    );
  }

  const [past, reels, inJourneys] = await Promise.all([
    loadPastSyncs(db, status.account.id),
    db.from("media_items").select("id", { count: "exact", head: true }).eq("connected_account_id", status.account.id).eq("import_status", "imported"),
    db.from("journey_media").select("media_id", { count: "exact", head: true }).eq("status", "included"),
  ]);
  return <ConnectionSettings status={status} past={past} reels={reels.count ?? 0} inJourneys={inJourneys.count ?? 0} journeys={count} />;
}

export default function InstagramSettingsPage() {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Instagram />
    </Suspense>
  );
}

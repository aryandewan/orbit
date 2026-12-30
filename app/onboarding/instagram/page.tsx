import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { Flow, FlowTitle } from "@/components/flow";
import { buttonVariants } from "@/components/ui/button";
import { appHost } from "@/config/site";
import { getAccount } from "@/features/auth/session";
import { ConnectScreen, type ConnectState, type From } from "@/features/integrations/instagram/components/connect-screen";
import { SyncScreen } from "@/features/integrations/instagram/components/sync-screen";
import { connectResults, listPendingAccounts } from "@/features/integrations/instagram/connect";
import { isInstagramConfigured } from "@/features/integrations/instagram/credentials";
import { getSyncStatus, type SyncStatus } from "@/features/integrations/instagram/status";
import { FoundScreen } from "@/features/journeys/components/found-screen";
import { loadSuggestions } from "@/features/journeys/queries";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Connect Instagram", robots: { index: false } };

async function Screen({ searchParams }: Pick<PageProps<"/onboarding/instagram">, "searchParams">) {
  const [account, query] = await Promise.all([getAccount(), searchParams]);
  if (!account.username) redirect("/onboarding");
  const from: From = query.from === "settings" || account.onboarded ? "settings" : "onboarding";
  const result = connectResults.find((name) => name === query.result);
  const db = await createSessionClient();
  const status = await getSyncStatus(db);
  const linked = status?.account.status === "active";

  // Any address leads to the right screen: still running, or finished.
  if (linked && (query.view || !result)) {
    return isRunning(status) ? <SyncScreen initial={{ status, covers: [] }} from={from} /> : <Found db={db} status={status} from={from} />;
  }

  // A result in the address only describes what just happened. What is true
  // now comes from the database.
  let state: ConnectState = result ?? "before";
  if (state === "linked" && !linked) state = "before";
  if (state === "before" && status?.account.status === "needs_reauth") state = "needs_reauth";
  if (!isInstagramConfigured()) state = "unconfigured";
  const accounts = state === "choose" ? await listPendingAccounts(createAdminClient(), account.userId) : [];
  return (
    <ConnectScreen
      state={state}
      from={from}
      address={`${appHost()}/${account.username}`}
      handle={status && status.account.status !== "disconnected" ? status.account.username : null}
      accounts={accounts.map(({ id, username }) => ({ id, username }))}
    />
  );
}

const isRunning = (status: SyncStatus) => Boolean(status.job && ["queued", "running", "paused"].includes(status.job.status));

async function Found({ db, status, from }: { db: Awaited<ReturnType<typeof createSessionClient>>; status: SyncStatus; from: From }) {
  const onward = from === "settings" ? "/dashboard" : "/onboarding?step=identity";
  const onwardLabel = from === "settings" ? "Go to Home" : "Carry on setting up";
  const [suggestions, reels, journeys] = await Promise.all([
    loadSuggestions(db),
    db.from("media_items").select("id", { count: "exact", head: true }).eq("connected_account_id", status.account.id),
    db.from("journeys").select("id", { count: "exact", head: true }),
  ]);
  const total = reels.count ?? 0;
  const grouped = new Set(suggestions.flatMap((suggestion) => suggestion.reels.map((reel) => reel.id)));
  // Always the same component, so answering the last card can't swap it out.
  return (
    <FoundScreen suggestions={suggestions} onward={onward} onwardLabel={onwardLabel} others={journeys.count ? 0 : total - grouped.size}>
      <NothingFound status={status} total={total} hasJourneys={Boolean(journeys.count)} onward={onward} onwardLabel={onwardLabel} />
    </FoundScreen>
  );
}

function NothingFound({ status, total, hasJourneys, onward, onwardLabel }: { status: SyncStatus; total: number; hasJourneys: boolean; onward: string; onwardLabel: string }) {
  const next = (
    <Link href={onward} className={buttonVariants()}>
      {onwardLabel}
    </Link>
  );
  if (status.job?.status === "failed") {
    return (
      <Message title="That stopped halfway" lead={`Orbit has ${total} ${total === 1 ? "Reel" : "Reels"} so far and tries the rest again by itself.`}>
        {next}
      </Message>
    );
  }
  if (total === 0) {
    return (
      <Message
        title="No Reels yet"
        lead={`@${status.account.username} has no Reels that Orbit can see. Post one and it turns up here. Until then your page works with links and pictures.`}
      >
        {next}
      </Message>
    );
  }
  if (hasJourneys) {
    return (
      <Message title="All up to date" lead={`Orbit has ${total} Reels from @${status.account.username}, and nothing new to ask you.`}>
        {next}
      </Message>
    );
  }
  return (
    <Message
      title={`${total} ${total === 1 ? "Reel" : "Reels"}, no series yet`}
      lead="Orbit looks for things that repeat. Start your next captions with any of these and it’ll notice by the third."
      extra={
        <p className="flex flex-wrap gap-2">
          {["Day 1", "Part 1", "#mythirtydays"].map((example) => (
            <span key={example} className="rounded-xl bg-muted px-4 py-2.5 font-medium">
              {example}
            </span>
          ))}
        </p>
      }
    >
      {next}
    </Message>
  );
}

function Message({ title, lead, extra, children }: { title: string; lead: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <Flow
      stage={
        <div aria-hidden className="grid w-full max-w-[420px] grid-cols-3 gap-2.5 p-6">
          {["m4.webp", "t7.svg", "k3.webp", "m10.webp", "o3.svg", "m9.webp"].map((name) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={name} src={`/samples/${name}`} alt="" className="aspect-[3/4] w-full rounded-2xl object-cover opacity-90" />
          ))}
        </div>
      }
    >
      <FlowTitle lead={lead}>{title}</FlowTitle>
      {extra}
      <div className="flex flex-wrap gap-2">{children}</div>
    </Flow>
  );
}

export default function InstagramPage({ searchParams }: PageProps<"/onboarding/instagram">) {
  return (
    <Suspense>
      <Screen searchParams={searchParams} />
    </Suspense>
  );
}

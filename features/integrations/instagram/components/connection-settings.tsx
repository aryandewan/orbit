"use client";

import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { TimeAgo } from "@/components/time-ago";
import { Button, buttonVariants } from "@/components/ui/button";
import { SwitchRow } from "@/components/ui/controls";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { ErrorNote } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toaster";
import { useCheckNow } from "@/features/home/components/check-now";
import { PlatformIcon } from "@/features/widgets/renderers/icons";
import { useServerAction } from "@/hooks/use-server-action";
import { shortDate } from "@/lib/dates";
import { disconnectInstagram, updateSyncPreferences } from "../actions";
import type { PastSync, SyncStatus } from "../status";

type Props = { status: SyncStatus; past: PastSync[]; reels: number; inJourneys: number; journeys: number };

export function ConnectionSettings({ status: initial, past, reels, inJourneys, journeys }: Props) {
  const { status, busy, check } = useCheckNow(initial);
  const [asking, setAsking] = useState(false);
  const { account } = status;
  const expired = account.status === "needs_reauth";
  return (
    <>
      <Panel aria-label="Connection">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 nav:grid-cols-[auto_minmax(0,1fr)_auto] nav:gap-[22px]">
          <span aria-hidden className="grid size-[68px] place-items-center rounded-full bg-secondary nav:size-[92px] [&_svg]:size-8 nav:[&_svg]:size-10">
            <PlatformIcon platform="instagram" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[25px] leading-[1.1] font-medium tracking-[-0.045em] [overflow-wrap:anywhere] nav:text-[34px]">@{account.username}</h2>
            {expired ? (
              <p className="mt-1.5 flex items-start gap-2 text-destructive">
                <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
                Instagram needs you to sign in again
              </p>
            ) : (
              <p role="status" className="mt-1.5 flex items-center gap-[9px]">
                <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-[#2aa052]" />
                {busy ? (status.job?.status === "paused" ? "Connected, taking a break for Instagram’s limits" : "Connected, checking now…") : "Connected"}
              </p>
            )}
          </div>
          <div className="col-span-full flex flex-wrap gap-2 max-nav:[&>*]:flex-1 nav:col-span-1">
            {expired ? (
              <Link href="/onboarding/instagram?from=settings" className={buttonVariants()}>
                Reconnect
              </Link>
            ) : (
              <Button disabled={busy} onClick={check}>
                Check now
              </Button>
            )}
            <Button variant="secondary" onClick={() => setAsking(true)}>
              Disconnect
            </Button>
          </div>
        </div>
        <dl className="mt-7 grid grid-cols-2 gap-5 border-t border-[#eaeaea] pt-[22px] nav:grid-cols-4">
          <Fact name="Last check">{account.lastCheckedAt ? <TimeAgo iso={account.lastCheckedAt} /> : "Not yet"}</Fact>
          <Fact name="Next check">
            {expired ? "After you reconnect" : !account.syncEnabled ? "When you ask" : account.nextSyncAt ? <TimeUntil iso={account.nextSyncAt} /> : "Soon"}
          </Fact>
          <Fact name="Reels read">{reels.toLocaleString("en-GB")}</Fact>
          <Fact name="In journeys">{inJourneys.toLocaleString("en-GB")}</Fact>
        </dl>
      </Panel>
      <div className="grid grid-cols-1 items-start gap-3 nav:gap-5 wide:grid-cols-2">
        <Panel>
          <h2 className="mb-5 text-panel">Last few checks</h2>
          {past.length === 0 ? (
            <p className="text-muted-foreground">None yet.</p>
          ) : (
            <table className="w-full">
              <thead>
                <tr className="text-small text-muted-foreground">
                  <th scope="col" className="pb-2.5 text-left font-normal">
                    When
                  </th>
                  <th scope="col" className="pb-2.5 text-right font-normal">
                    What came in
                  </th>
                </tr>
              </thead>
              <tbody>
                {past.map((sync) => (
                  <tr key={sync.id} className="border-t border-[#eaeaea]">
                    <th scope="row" className="py-3 pr-4 text-left font-medium first-letter:uppercase">
                      <TimeAgo iso={sync.at} />
                    </th>
                    <td className="py-3 text-right">{describeSync(sync)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Panel>
        <Preferences account={account} />
      </div>
      <Disconnect open={asking} onClose={() => setAsking(false)} account={account} journeys={journeys} />
    </>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-small text-muted-foreground">{name}</dt>
      <dd className="mt-0.5 text-[19px] font-medium tracking-[-0.02em] first-letter:uppercase">{children}</dd>
    </div>
  );
}

const subscribe = (tick: () => void) => {
  const timer = setInterval(tick, 30_000);
  return () => clearInterval(timer);
};

function TimeUntil({ iso }: { iso: string }) {
  const minutes = useSyncExternalStore(
    subscribe,
    () => Math.ceil((Date.parse(iso) - Date.now()) / 60_000),
    () => null,
  );
  if (minutes === null) return <time dateTime={iso}>{shortDate(iso)}</time>;
  if (minutes <= 1) return <time dateTime={iso}>any minute now</time>;
  const hours = Math.round(minutes / 60);
  return <time dateTime={iso}>{minutes < 90 ? `in ${minutes} minutes` : `in ${hours} hours`}</time>;
}

export function describeSync({ status, reelsNew, reelsRemoved, episodesAdded, errorCode }: Omit<PastSync, "id" | "at">): string {
  if (status === "queued" || status === "running") return errorCode ? "Trying again" : "Checking now";
  if (status === "paused") return "Waiting for Instagram’s limits";
  if (status === "cancelled") return "Stopped";
  if (status === "failed") return errorCode === "auth" || errorCode === "permission" ? "Couldn’t sign in" : "Didn’t finish";
  const parts = [
    reelsNew > 0 ? `${reelsNew} new ${reelsNew === 1 ? "Reel" : "Reels"}` : "",
    episodesAdded > 0 ? `${episodesAdded} into a journey` : "",
    reelsRemoved > 0 ? `${reelsRemoved} gone from Instagram` : "",
  ].filter(Boolean);
  return parts.join(", ") || "Nothing new";
}

function Preferences({ account }: { account: SyncStatus["account"] }) {
  const { run, pending, problem } = useServerAction(updateSyncPreferences);
  const now = { syncEnabled: account.syncEnabled, autoAddEpisodes: account.autoAddEpisodes, suggestJourneys: account.suggestJourneys };
  return (
    <Panel className="grid gap-1">
      <h2 className="mb-2.5 text-panel">When I post</h2>
      <SwitchRow
        label="Bring new Reels in"
        hint={now.syncEnabled ? undefined : "Orbit only looks when you press Check now."}
        checked={now.syncEnabled}
        disabled={pending}
        onChange={(syncEnabled) => run({ ...now, syncEnabled })}
      />
      <SwitchRow
        label="Add episodes to their journey"
        hint={now.autoAddEpisodes ? undefined : "New episodes wait for your yes."}
        checked={now.autoAddEpisodes}
        disabled={pending}
        onChange={(autoAddEpisodes) => run({ ...now, autoAddEpisodes })}
      />
      <SwitchRow label="Suggest new journeys" checked={now.suggestJourneys} disabled={pending} onChange={(suggestJourneys) => run({ ...now, suggestJourneys })} />
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
      <p className="mt-3 text-small text-muted-foreground">Orbit only reads. It never posts to Instagram, changes a Reel or deletes one.</p>
    </Panel>
  );
}

function Disconnect({ open, onClose, account, journeys }: { open: boolean; onClose: () => void; account: SyncStatus["account"]; journeys: number }) {
  const [take, setTake] = useState<"leave" | "remove">("leave");
  const { run, pending, problem } = useServerAction(disconnectInstagram, () => {
    toast("Instagram is disconnected.");
    onClose();
  });
  const words =
    journeys === 0
      ? { what: "the Reels it read", leave: "Keep them in Orbit", stays: "Orbit keeps their captions and links, and stops looking for new ones.", remove: "Delete them" }
      : journeys === 1
        ? { what: "your journey", leave: "Leave it up", stays: "It stays as it is and stops getting new episodes.", remove: "Take it down" }
        : { what: `your ${journeys} journeys`, leave: "Leave them up", stays: "They stay as they are and stop getting new episodes.", remove: "Take them down" };
  const options = [
    { value: "leave", name: words.leave, hint: words.stays },
    { value: "remove", name: words.remove, hint: "Orbit deletes everything it read from Instagram: captions, dates, links and the journeys made from them." },
  ] as const;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? undefined : onClose())}
      title={`Disconnect @${account.username}?`}
      description={`Nothing changes on Instagram. Orbit forgets its access straight away. What should happen to ${words.what}?`}
    >
      <fieldset className="mt-5 mb-6 grid gap-2">
        <legend className="sr-only">What should happen</legend>
        {options.map((option) => (
          <label
            key={option.value}
            className="grid cursor-pointer grid-cols-[24px_minmax(0,1fr)] gap-3.5 rounded-2xl bg-secondary px-[18px] py-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input type="radio" name="disconnect" className="mt-px size-[22px] accent-black outline-none" checked={take === option.value} onChange={() => setTake(option.value)} />
            <span>
              <span className="block font-medium">{option.name}</span>
              <span className="text-muted-foreground">{option.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {problem ? <ErrorNote className="mb-4">{problem.message}</ErrorNote> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" disabled={pending} onClick={() => run({ accountId: account.id, deleteContent: take === "remove" })}>
          {pending ? "Disconnecting…" : "Disconnect"}
        </Button>
        <DialogClose className={buttonVariants({ variant: "secondary" })}>Stay connected</DialogClose>
      </div>
      <p className="mt-5 text-small text-muted-foreground">You can also remove Orbit in the settings of your own Meta account.</p>
    </Dialog>
  );
}

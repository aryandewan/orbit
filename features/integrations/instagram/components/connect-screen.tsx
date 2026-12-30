import { Check, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Flow, FlowTitle } from "@/components/flow";
import { buttonVariants } from "@/components/ui/button";
import { PlatformIcon } from "@/features/widgets/renderers/icons";
import { cn } from "@/lib/utils";
import type { ConnectResult } from "../connect";
import { ChooseAccount } from "./choose-account";

export type From = "onboarding" | "settings";
export type ConnectState = ConnectResult | "before" | "needs_reauth";

type Props = {
  state: ConnectState;
  from: From;
  address: string;
  handle: string | null;
  accounts: { id: string; username: string }[];
};

/** Every way connecting can go, each with something to do next. */
export function ConnectScreen({ state, from, address, handle, accounts }: Props) {
  const onward = from === "settings" ? "/dashboard/settings/integrations" : "/onboarding?step=identity";
  const at = handle ? `@${handle}` : "That account";

  const go = (label: string) => (
    // A plain link on purpose: Next.js would prefetch a <Link>, which would
    // start a login nobody asked for.
    <a href={`/api/integrations/instagram/connect?from=${from}`} className={buttonVariants()}>
      {label}
    </a>
  );
  const later = (label: string) => (
    <Link href={onward} className={buttonVariants({ variant: "secondary" })}>
      {label}
    </Link>
  );
  const carryOn = later(from === "settings" ? "Back to settings" : "Carry on without it");

  const screens: Record<ConnectState, { title: string; lead: ReactNode; extra?: ReactNode; actions?: ReactNode }> = {
    before: {
      title: "Connect Instagram",
      lead: "You’ll sign in on a page run by Meta, who make Instagram, and come straight back.",
      extra: (
        <div className="grid gap-1.5 rounded-2xl bg-input px-5 py-4">
          <h2 className="font-medium">Only for creator and business accounts</h2>
          <p className="text-muted-foreground">
            Instagram doesn’t share Reels from personal accounts, so Meta may ask you to switch yours. You keep your posts and followers, but a private account becomes public.
          </p>
          <p className="text-muted-foreground">
            {from === "settings" ? "Rather not? Everything else on your page works without it." : "Rather not? Choose “Not now”. Everything else on your page works without it."}
          </p>
        </div>
      ),
      actions: (
        <>
          {go("Continue to Instagram")}
          {later(from === "settings" ? "Back to settings" : "Not now")}
        </>
      ),
    },
    linked: {
      title: "You’re connected",
      lead: `${at} is linked. Orbit has started bringing in your Reels.`,
      actions: (
        <>
          <Link href={`/onboarding/instagram?from=${from}&view=sync`} className={buttonVariants()}>
            Watch them arrive
          </Link>
          {later(from === "settings" ? "Back to settings" : "Carry on setting up")}
        </>
      ),
    },
    choose: {
      title: "Which account?",
      lead: "You shared more than one with Orbit. A page can have one, and you can switch later.",
      extra: <ChooseAccount accounts={accounts} from={from} />,
      actions: carryOn,
    },
    cancelled: {
      title: "Nothing was connected",
      lead: "You came back before finishing on Instagram. Try again, or carry on with a page of links.",
      actions: (
        <>
          {go("Try again")}
          {carryOn}
        </>
      ),
    },
    permission: {
      title: "Orbit can’t see your Reels",
      lead: "One permission was left off, so there’s nothing to sort. Go back and leave everything on.",
      actions: (
        <>
          {go("Fix it on Instagram")}
          {carryOn}
        </>
      ),
    },
    no_account: {
      title: "No creator account there",
      lead: "Instagram only shares Reels from creator and business accounts, and only the ones you tick on its page. Switching a personal account keeps your posts and your followers, but a private account becomes public.",
      extra: (
        <ol className="grid list-decimal gap-2 pl-5 marker:text-muted-foreground">
          <li>Open Instagram, then Settings.</li>
          <li>Find Account type and tools.</li>
          <li>Choose Switch to professional account.</li>
        </ol>
      ),
      actions: (
        <>
          {go("I’ve done that")}
          {carryOn}
        </>
      ),
    },
    taken: {
      title: "Already on another page",
      lead: "That Instagram account is connected to a different Orbit page. Disconnect it there first, or use another account.",
      actions: (
        <>
          {go("Use another account")}
          {carryOn}
        </>
      ),
    },
    expired: {
      title: "That took a little too long",
      lead: "For safety, each visit to Instagram only counts for a few minutes and only once. Start again and you’ll be through in a moment.",
      actions: (
        <>
          {go("Try again")}
          {carryOn}
        </>
      ),
    },
    needs_reauth: {
      title: "Instagram needs you again",
      lead: `The connection to ${handle ? `@${handle}` : "Instagram"} ran out. Your journeys are still up. They’ve just stopped getting new episodes.`,
      actions: (
        <>
          {go("Reconnect")}
          {later("Later")}
        </>
      ),
    },
    down: {
      title: "Instagram isn’t answering",
      lead: "Your account is fine. This is usually over in a few minutes.",
      actions: (
        <>
          {go("Try now")}
          {carryOn}
        </>
      ),
    },
    failed: {
      title: "That didn’t work",
      lead: "Instagram sent back something Orbit didn’t expect, so nothing was connected. Trying again often fixes it.",
      actions: (
        <>
          {go("Try again")}
          {carryOn}
        </>
      ),
    },
    unconfigured: {
      title: "Instagram isn’t switched on yet",
      lead: "This copy of Orbit hasn’t been set up to talk to Instagram. Everything else on your page works without it.",
      actions: carryOn,
    },
  };

  const screen = screens[state];
  const link = state === "linked" ? "ok" : ["before", "choose", "down"].includes(state) ? "waiting" : "broken";
  return (
    <Flow
      aside={
        from === "onboarding" && state === "before" ? (
          <Link href={onward} className="inline-flex min-h-11 items-center hover:underline">
            Skip Instagram
          </Link>
        ) : null
      }
      stage={
        <div className="grid w-full max-w-[520px] gap-8 px-5 pb-9 nav:py-9">
          <Pair link={link} handle={handle} address={address} />
          {state === "before" ? <Access /> : null}
        </div>
      }
    >
      <FlowTitle lead={screen.lead}>{screen.title}</FlowTitle>
      {screen.extra}
      {screen.actions ? <div className="flex flex-wrap gap-2">{screen.actions}</div> : null}
    </Flow>
  );
}

function Pair({ link, handle, address }: { link: "ok" | "waiting" | "broken"; handle: string | null; address: string }) {
  return (
    <div aria-hidden className="grid grid-cols-[1fr_auto_1fr] items-start justify-items-center">
      <div className="grid justify-items-center gap-3 text-center">
        <span className="grid size-[92px] place-items-center rounded-full bg-card [&_svg]:size-10">
          <PlatformIcon platform="instagram" />
        </span>
        <b className="max-w-[170px] font-medium break-words">{handle ? `@${handle}` : "Your Instagram"}</b>
      </div>
      <div className={cn("relative mt-[45px] w-16 border-t-[3px] nav:w-24", link === "ok" ? "border-success" : "border-dashed border-[#9a9a9a]")}>
        {link !== "waiting" ? (
          <span
            className={cn(
              "absolute -top-[19px] left-1/2 grid size-9 -translate-x-1/2 place-items-center rounded-full text-white [&_svg]:size-5",
              link === "ok" ? "bg-success" : "bg-destructive",
            )}
          >
            {link === "ok" ? <Check /> : <X />}
          </span>
        ) : null}
      </div>
      <div className="grid justify-items-center gap-3 text-center">
        <span className="grid size-[92px] place-items-center rounded-full bg-primary">
          <span className="grid size-11 place-items-center rounded-full border-[9px] border-white">
            <span className="mt-1.5 size-3 rounded-full bg-now" />
          </span>
        </span>
        <b className="max-w-[170px] font-medium break-words">{address}</b>
      </div>
    </div>
  );
}

function Access() {
  return (
    <div className="grid gap-2 text-base">
      <AccessList title="What Orbit reads" ok items={["Your Reels, covers and captions", "The date you posted each one", "Your Instagram username"]} />
      <AccessList title="What it never does" items={["Post, comment, change or delete anything", "Read or send your messages", "See your password"]} />
      <p className="px-1 text-small text-muted-foreground">
        Meta’s page may mention messages, because Meta includes that in this kind of login. Orbit doesn’t use it.
      </p>
    </div>
  );
}

function AccessList({ title, items, ok = false }: { title: string; items: string[]; ok?: boolean }) {
  const Icon = ok ? Check : X;
  return (
    <div className="rounded-[20px] bg-card px-5 py-[18px]">
      <h2 className="text-lg font-medium">{title}</h2>
      <ul className="mt-2 grid gap-1.5">
        {items.map((item) => (
          <li key={item} className="flex gap-2.5">
            <Icon aria-hidden className={cn("mt-0.5 size-5 shrink-0", ok ? "text-success" : "text-muted-foreground")} />
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

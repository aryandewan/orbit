"use client";

import { Plus, X } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Flow, FlowTitle, GhostPage, Phone } from "@/components/flow";
import { Avatar } from "@/components/ui/avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorNote, Field, Input, Textarea } from "@/components/ui/field";
import { appHost } from "@/config/site";
import type { OnboardingStep } from "@/features/auth/session";
import { AddressField, useAddress } from "@/features/auth/components/address-field";
import { PictureInput } from "@/features/media/components/picture-input";
import { pictureUrl } from "@/features/media/picture-url";
import { LookPicker } from "@/features/profiles/components/look-picker";
import { Scaled } from "@/features/profiles/components/page-preview";
import { ProfilePage } from "@/features/profiles/components/profile-page";
import type { PageContent } from "@/features/profiles/document";
import type { JourneyShowcase } from "@/features/widgets/journey-preview";
import { platforms } from "@/features/widgets/platforms";
import { PlatformIcon } from "@/features/widgets/renderers/icons";
import { useServerAction } from "@/hooks/use-server-action";
import { claimAddress, finishOnboarding, saveOnboarding } from "../actions";
import { accountFields, formFrom, readForm, withLinks } from "../links";
import { StartStep } from "./start-step";

const steps = ["start", "identity", "links", "look"] as const;
type Step = (typeof steps)[number];

type Props = {
  username: string | null;
  step: OnboardingStep;
  revision: number;
  content: PageContent;
  journeys: Record<string, JourneyShowcase>;
  instagramUsername: string | null;
};

export function OnboardingFlow(props: Props) {
  if (!props.username) return <AddressStep />;
  return <Steps {...props} username={props.username} />;
}

function AddressStep() {
  const address = useAddress();
  const { run, pending, problem } = useServerAction(claimAddress);
  return (
    <Flow
      stage={
        <Phone>
          <GhostPage address={`${appHost()}/${address.value}`} />
        </Phone>
      }
    >
      <FlowTitle lead="This is where people will find your page.">Claim your address</FlowTitle>
      <form
        className="grid grid-cols-1 gap-[18px]"
        onSubmit={(event) => {
          event.preventDefault();
          run(address.value);
        }}
      >
        <AddressField address={address} error={problem?.field ? problem.message : undefined} />
        {problem && !problem.field ? <ErrorNote>{problem.message}</ErrorNote> : null}
        <div>
          <Button type="submit" disabled={pending || !address.usable}>
            {pending ? "Claiming it…" : "Claim it"}
          </Button>
        </div>
      </form>
    </Flow>
  );
}

function Steps({ username, step: saved, revision: firstRevision, content: first, journeys, instagramUsername }: Props & { username: string }) {
  const asked = useSearchParams().get("step");
  const step: Step = steps.find((name) => name === asked) ?? steps.find((name) => name === saved) ?? "start";
  const [content, setContent] = useState(first);
  const [revision, setRevision] = useState(firstRevision);
  const [links, setLinks] = useState(() => formFrom(first.widgets, instagramUsername));
  const [showProblems, setShowProblems] = useState(false);

  // The address bar keeps the step, so the browser's Back button works.
  const show = (next: Step) => window.history.pushState(null, "", `?step=${next}`);
  const save = useServerAction(saveOnboarding, (data) => {
    setRevision(data.revision);
    show(step === "identity" ? "links" : "look");
  });
  const finish = useServerAction(finishOnboarding);
  const change = (part: Partial<PageContent>) => setContent((now) => ({ ...now, ...part }));

  const { items, problems } = readForm(links);
  const page = step === "links" ? { ...content, widgets: withLinks(content.widgets, items) } : content;

  if (step === "start") return <StartStep onPage={() => show("identity")} />;

  function saveLinks(event: FormEvent) {
    event.preventDefault();
    if (Object.keys(problems.accounts).length > 0 || Object.keys(problems.own).length > 0) {
      setShowProblems(true);
      return;
    }
    setContent(page);
    save.run({ revision, content: page, next: "look" });
  }

  const busy = save.pending || finish.pending;
  return (
    <Flow
      aside={<span className="text-muted-foreground">Step {steps.indexOf(step)} of 3</span>}
      stage={
        <div aria-hidden inert>
          <Phone>
            <Scaled width={390} className="h-full">
              <ProfilePage username={username} address={`${appHost()}/${username}`} content={page} journeys={journeys} preview={{ heading: "p" }} />
            </Scaled>
          </Phone>
        </div>
      }
    >
      {step === "identity" ? (
        <>
          <FlowTitle>Say who you are</FlowTitle>
          <form
            className="grid grid-cols-1 gap-[18px]"
            onSubmit={(event) => {
              event.preventDefault();
              save.run({ revision, content, next: "links" });
            }}
          >
            <PictureInput
              label={content.avatarPath ? "Change photo" : "Add a photo"}
              maxSide={800}
              onUploaded={(avatarPath) => change({ avatarPath })}
              onRemove={content.avatarPath ? () => change({ avatarPath: null }) : undefined}
              preview={<Avatar src={content.avatarPath ? pictureUrl(content.avatarPath) : null} name={content.displayName || username} size={84} />}
            />
            <Field label="Name">
              {(control) => (
                <Input
                  {...control}
                  value={content.displayName}
                  maxLength={60}
                  autoComplete="name"
                  onChange={(event) => change({ displayName: event.target.value })}
                />
              )}
            </Field>
            <Field label="One line about you">
              {(control) => (
                <Textarea {...control} rows={2} maxLength={200} value={content.bio} onChange={(event) => change({ bio: event.target.value })} />
              )}
            </Field>
            {save.problem ? <ErrorNote>{save.problem.message}</ErrorNote> : null}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy || !content.displayName.trim()}>
                {save.pending ? "Saving…" : "Next"}
              </Button>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => show("start")}>
                Back
              </Button>
            </div>
          </form>
        </>
      ) : null}

      {step === "links" ? (
        <>
          <FlowTitle>Add your links</FlowTitle>
          <form className="grid grid-cols-1 gap-3" onSubmit={saveLinks} noValidate>
            {accountFields.map((field) => (
              <div key={field} className="grid grid-cols-1 items-center gap-x-4 gap-y-1.5 nav:grid-cols-[150px_minmax(0,1fr)]">
                <label htmlFor={`account-${field}`} className="flex items-center gap-2.5 font-medium [&_svg]:size-6">
                  <PlatformIcon platform={field} />
                  {platforms[field].name}
                </label>
                <Input
                  id={`account-${field}`}
                  value={links.accounts[field]}
                  onChange={(event) => setLinks({ ...links, accounts: { ...links.accounts, [field]: event.target.value } })}
                  placeholder="Your name there"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={(showProblems && Boolean(problems.accounts[field])) || undefined}
                  aria-describedby={showProblems && problems.accounts[field] ? `account-${field}-note` : undefined}
                />
                {showProblems && problems.accounts[field] ? (
                  <ErrorNote id={`account-${field}-note`} className="nav:col-start-2">
                    {problems.accounts[field]}
                  </ErrorNote>
                ) : null}
              </div>
            ))}
            {links.own.map((link, index) => (
              <div key={link.id} className="grid grid-cols-1 gap-1.5">
                <div className="flex items-center gap-1.5">
                  <Input
                    value={link.text}
                    aria-label={`Link ${index + 1}`}
                    placeholder="yourshop.com"
                    inputMode="url"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus={link.text === ""}
                    aria-invalid={(showProblems && Boolean(problems.own[link.id])) || undefined}
                    onChange={(event) =>
                      setLinks({ ...links, own: links.own.map((item) => (item.id === link.id ? { ...item, text: event.target.value } : item)) })
                    }
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Remove link ${index + 1}`}
                    onClick={() => setLinks({ ...links, own: links.own.filter((item) => item.id !== link.id) })}
                  >
                    <X aria-hidden />
                  </Button>
                </div>
                {showProblems && problems.own[link.id] ? <ErrorNote>{problems.own[link.id]}</ErrorNote> : null}
              </div>
            ))}
            {links.own.length < 12 ? (
              <div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setLinks({ ...links, own: [...links.own, { id: crypto.randomUUID(), text: "" }] })}
                >
                  <Plus aria-hidden /> Add a link
                </Button>
              </div>
            ) : null}
            {save.problem ? <ErrorNote>{save.problem.message}</ErrorNote> : null}
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>
                {save.pending ? "Saving…" : "Next"}
              </Button>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => show("identity")}>
                Back
              </Button>
            </div>
          </form>
        </>
      ) : null}

      {step === "look" ? (
        <>
          <FlowTitle lead="You can change it whenever you like.">Pick a look</FlowTitle>
          <LookPicker
            content={content}
            journeys={journeys}
            username={username}
            onPick={(look) => change({ appearance: { ...content.appearance, look } })}
            className="-mx-1 max-h-[46svh] min-h-[300px] overflow-y-auto p-1 nav:grid-cols-4"
          />
          {finish.problem ? <ErrorNote>{finish.problem.message}</ErrorNote> : null}
          <div className="flex flex-wrap gap-2">
            {content.displayName.trim() ? (
              <Button disabled={busy} onClick={() => finish.run({ revision, content, publish: true })}>
                {finish.pending ? "Putting it live…" : "Put my page live"}
              </Button>
            ) : (
              <Link href="?step=identity" className={buttonVariants()}>
                Add your name first
              </Link>
            )}
            <Button variant="secondary" disabled={busy} onClick={() => show("links")}>
              Back
            </Button>
            <Button variant="ghost" disabled={busy} onClick={() => finish.run({ revision, content, publish: false })}>
              Not yet
            </Button>
          </div>
        </>
      ) : null}
    </Flow>
  );
}

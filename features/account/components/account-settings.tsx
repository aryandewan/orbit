"use client";

import { Check } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose } from "@/components/ui/dialog";
import { ErrorNote, Field, Input } from "@/components/ui/field";
import { Notice, Panel } from "@/components/ui/panel";
import { toast } from "@/components/ui/toaster";
import { requestPasswordReset, signOut } from "@/features/auth/actions";
import { AddressField, useAddress } from "@/features/auth/components/address-field";
import { claimAddress } from "@/features/onboarding/actions";
import { useServerAction } from "@/hooks/use-server-action";
import { changeEmail, changePassword, deleteAccount, signOutEverywhereElse } from "../actions";

type Props = { username: string; host: string; email: string; hasPassword: boolean; emailResult: "changed" | "half" | null };
type Open = "address" | "email" | "password" | "delete" | null;

const small = { variant: "secondary", size: "sm" } as const;

export function AccountSettings({ username, host, email, hasPassword, emailResult }: Props) {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const link = useServerAction(requestPasswordReset, () => toast("The link is on its way to your email."));
  const others = useServerAction(signOutEverywhereElse, () => toast("Only this browser is signed in now."));

  return (
    <>
      {emailResult ? (
        <Notice icon={<Check aria-hidden className="size-[22px] shrink-0 text-success" />}>
          {emailResult === "changed" ? "Your email is changed." : "One more. Open the link in your other inbox to finish changing your email."}
        </Notice>
      ) : null}
      <Panel aria-label="Your account" className="py-2 nav:py-3">
        <Row title="Your page" detail="Photo, name, blocks and look">
          <Link href="/dashboard/editor" className={buttonVariants(small)}>
            Edit
          </Link>
        </Row>
        <Row title="Address" detail={`${host}/${username}`}>
          <Button {...small} aria-label="Change address" onClick={() => setOpen("address")}>
            Change
          </Button>
        </Row>
        <Row title="Email" detail={email}>
          <Button {...small} aria-label="Change email" onClick={() => setOpen("email")}>
            Change
          </Button>
        </Row>
        <Row title="Password" detail={hasPassword ? "Asked for when you sign in" : "You sign in with Google"} problem={link.problem?.message}>
          {hasPassword ? (
            <Button {...small} aria-label="Change password" onClick={() => setOpen("password")}>
              Change
            </Button>
          ) : (
            <Button {...small} disabled={link.pending} onClick={() => link.run(email)}>
              Set one by email
            </Button>
          )}
        </Row>
        <Row title="Your data" detail="Everything Orbit keeps about you, as one file">
          <a href="/api/account/export" download aria-label="Download your data" className={buttonVariants(small)}>
            Download
          </a>
        </Row>
      </Panel>
      <Panel aria-label="Signing out" className="py-2 nav:py-3">
        <Row title="This browser" detail="You can sign in again any time">
          <form action={signOut}>
            <Button {...small} type="submit">
              Sign out
            </Button>
          </form>
        </Row>
        <Row title="Everywhere else" detail="For a phone you lost or a computer you borrowed" problem={others.problem?.message}>
          <Button {...small} disabled={others.pending} aria-label="Sign out everywhere else" onClick={() => others.run()}>
            Sign out
          </Button>
        </Row>
      </Panel>
      <Panel aria-label="Delete my account" className="py-2 nav:py-3">
        <Row title="Delete my account" detail="Removes your page, journeys and account. Your Instagram isn’t touched.">
          <Button {...small} className="text-destructive" onClick={() => setOpen("delete")}>
            Delete
          </Button>
        </Row>
      </Panel>

      <Dialog
        open={open === "address"}
        onOpenChange={close}
        title="Change your address"
        description={`Links to ${host}/${username} stop working, and someone else can take it. Remember the one in your Instagram bio.`}
      >
        <AddressForm onDone={close} />
      </Dialog>
      <Dialog open={open === "email"} onOpenChange={close} title="Change your email">
        <EmailForm />
      </Dialog>
      <Dialog open={open === "password"} onOpenChange={close} title="Change your password" description="You’ll be signed out everywhere else.">
        <PasswordForm onDone={close} />
      </Dialog>
      <Dialog
        open={open === "delete"}
        onOpenChange={close}
        title="Delete your account?"
        description="Your page, pictures, journeys, visit counts and Instagram connection are deleted straight away. This can’t be undone. Nothing changes on Instagram."
      >
        <DeleteForm username={username} hasPassword={hasPassword} />
      </Dialog>
    </>
  );
}

function Row({ title, detail, problem, children }: { title: string; detail: string; problem?: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 border-[#eaeaea] py-4 not-first:border-t nav:grid-cols-[220px_minmax(0,1fr)_auto] nav:gap-5">
      <h2 className="font-medium">{title}</h2>
      <p className="break-words text-muted-foreground max-nav:col-start-1 max-nav:row-start-2">{detail}</p>
      <div className="max-nav:col-start-2 max-nav:row-span-2 max-nav:row-start-1">{children}</div>
      {problem ? <ErrorNote className="col-span-full">{problem}</ErrorNote> : null}
    </div>
  );
}

const Actions = ({ children }: { children: ReactNode }) => (
  <div className="mt-2 flex flex-wrap gap-2">
    {children}
    <DialogClose className={buttonVariants({ variant: "secondary" })}>Cancel</DialogClose>
  </div>
);
const onSubmit = (run: () => void) => (event: FormEvent) => {
  event.preventDefault();
  run();
};

function AddressForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const address = useAddress();
  const { run, pending, problem } = useServerAction(claimAddress, () => {
    toast("Your address is changed.");
    onDone();
    router.refresh();
  });
  return (
    <form className="mt-6 grid gap-4" onSubmit={onSubmit(() => run(address.value))}>
      <AddressField address={address} error={problem?.message} autoFocus />
      <Actions>
        <Button type="submit" disabled={pending || address.status !== "free"}>
          {pending ? "Changing it…" : "Change it"}
        </Button>
      </Actions>
    </form>
  );
}

function EmailForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { run, pending, problem } = useServerAction(changeEmail, () => setSent(true));
  if (sent) {
    return (
      <div role="status" className="mt-4 grid gap-5">
        <p>
          We sent a link to your email now and one to {email}. Open both to finish. If {email} already has an Orbit page, nothing arrives and nothing changes.
        </p>
        <div>
          <DialogClose className={buttonVariants()}>Got it</DialogClose>
        </div>
      </div>
    );
  }
  return (
    <form noValidate className="mt-5 grid gap-4" onSubmit={onSubmit(() => run(email))}>
      <Field label="New email" error={problem?.message} hint="You’ll get a link in both inboxes.">
        {(control) => <Input {...control} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />}
      </Field>
      <Actions>
        <Button type="submit" disabled={pending || !email}>
          {pending ? "Sending…" : "Send the links"}
        </Button>
      </Actions>
    </form>
  );
}

function PasswordForm({ onDone }: { onDone: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const { run, pending, problem } = useServerAction(changePassword, () => {
    toast("Your password is changed.");
    onDone();
  });
  const at = (field: string) => (problem?.field === field ? problem.message : undefined);
  return (
    <form noValidate className="mt-5 grid gap-4" onSubmit={onSubmit(() => run({ current, next }))}>
      <Field label="Current password" error={at("current")}>
        {(control) => <Input {...control} type="password" autoComplete="current-password" value={current} onChange={(event) => setCurrent(event.target.value)} />}
      </Field>
      <Field label="New password" hint="At least 10 characters." error={at("next")}>
        {(control) => <Input {...control} type="password" autoComplete="new-password" value={next} onChange={(event) => setNext(event.target.value)} />}
      </Field>
      {problem && !problem.field ? <ErrorNote>{problem.message}</ErrorNote> : null}
      <Actions>
        <Button type="submit" disabled={pending || !current || !next}>
          {pending ? "Saving…" : "Change it"}
        </Button>
      </Actions>
    </form>
  );
}

function DeleteForm({ username, hasPassword }: { username: string; hasPassword: boolean }) {
  const [confirm, setConfirm] = useState("");
  const [password, setPassword] = useState("");
  const { run, pending, problem } = useServerAction(deleteAccount);
  const at = (field: string) => (problem?.field === field ? problem.message : undefined);
  return (
    <form noValidate className="mt-5 grid gap-4" onSubmit={onSubmit(() => run({ confirm, password: password || undefined }))}>
      <p>
        <a href="/api/account/export" download className="underline decoration-1 underline-offset-4">
          Download your data
        </a>{" "}
        first if you want to keep it.
      </p>
      <Field label={`Type ${username} to confirm`} error={at("confirm")}>
        {(control) => (
          <Input {...control} autoComplete="off" autoCapitalize="none" spellCheck={false} value={confirm} onChange={(event) => setConfirm(event.target.value)} />
        )}
      </Field>
      {hasPassword ? (
        <Field label="Password" error={at("current")}>
          {(control) => <Input {...control} type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />}
        </Field>
      ) : null}
      {problem && !problem.field ? <ErrorNote>{problem.message}</ErrorNote> : null}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button type="submit" variant="destructive" disabled={pending || confirm.trim().toLowerCase() !== username || (hasPassword && !password)}>
          {pending ? "Deleting…" : "Delete for good"}
        </Button>
        <DialogClose className={buttonVariants({ variant: "secondary" })}>Keep my account</DialogClose>
      </div>
    </form>
  );
}

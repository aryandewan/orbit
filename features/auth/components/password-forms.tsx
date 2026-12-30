"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FlowTitle } from "@/components/flow";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorNote, Field, Input } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { requestPasswordReset, setNewPassword } from "../actions";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const { run, pending, problem } = useServerAction(requestPasswordReset, () => setSent(true));

  if (sent) {
    return (
      <>
        <FlowTitle lead="If there’s a page for that email, the link is on its way. It works for one hour.">
          Link sent
        </FlowTitle>
        <div>
          <Link href="/login" className={buttonVariants({ variant: "secondary" })}>
            Back to sign in
          </Link>
        </div>
      </>
    );
  }

  return (
    <>
      <FlowTitle lead="Enter the email you signed up with. We’ll send a link to choose a new one.">
        Reset your password
      </FlowTitle>
      <form
        className="grid grid-cols-1 gap-[18px]"
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          run(email);
        }}
      >
        <Field label="Email" error={problem?.message}>
          {(control) => (
            <Input
              {...control}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={pending || !email}>
            {pending ? "Sending…" : "Send the link"}
          </Button>
          <Link href="/login" className={buttonVariants({ variant: "secondary" })}>
            Back to sign in
          </Link>
        </div>
      </form>
    </>
  );
}

export function NewPasswordForm({ email }: { email: string }) {
  const [password, setPassword] = useState("");
  const { run, pending, problem } = useServerAction(setNewPassword);
  return (
    <>
      <FlowTitle
        lead={
          <>
            For <span className="break-all text-foreground">{email}</span>. You’ll be signed out everywhere else.
          </>
        }
      >
        Choose a new password
      </FlowTitle>
      <form
        className="grid grid-cols-1 gap-[18px]"
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          run(password);
        }}
      >
        <input type="email" name="email" value={email} autoComplete="username" readOnly hidden />
        <Field label="New password" hint="At least 10 characters.">
          {(control) => (
            <Input
              {...control}
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-invalid={problem ? true : undefined}
              required
            />
          )}
        </Field>
        {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
        <div>
          <Button type="submit" disabled={pending || !password}>
            {pending ? "Saving…" : "Save password"}
          </Button>
        </div>
      </form>
    </>
  );
}

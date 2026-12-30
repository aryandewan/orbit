"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { FlowTitle } from "@/components/flow";
import { FromAddress } from "@/components/from-address";
import { Button, buttonVariants } from "@/components/ui/button";
import { ErrorNote, Field, Input } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { signIn } from "../actions";
import { GoogleElsewhere, GoogleFirst } from "./google-first";
import { CheckEmail } from "./sign-up-form";

const news: Record<string, string> = {
  deleted: "Your account and everything in it is deleted.",
  confirmed: "Your email is confirmed. Sign in to carry on.",
  password: "Your new password is saved. Sign in with it.",
  email: "Your new email is confirmed. Sign in with it.",
  "email-half": "One more. Open the link in your other inbox to finish changing your email.",
};

const notices: Record<string, string> = {
  link: "That link has expired or was already used. Sign in, or ask for a new one.",
  google: "Google didn't finish signing you in. Try again.",
};

export function SignInForm({ google }: { google: boolean }) {
  const [next, setNext] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [done, setDone] = useState<string>();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resending, setResending] = useState(false);
  const { run, pending, problem } = useServerAction(signIn);
  const wrong = problem?.code === "credentials" || undefined;

  function submit(event: FormEvent) {
    event.preventDefault();
    run({ email, password, next });
  }

  if (resending) return <CheckEmail email={email} onBack={() => setResending(false)} />;

  return (
    <>
      <FromAddress name="next" onValue={setNext} />
      <FromAddress name="problem" onValue={(value) => setNotice(notices[value])} />
      <FromAddress
        name="done"
        onValue={(value) => setDone(news[value])}
      />
      <FlowTitle lead={done}>Sign in</FlowTitle>
      {notice && !problem ? <ErrorNote>{notice}</ErrorNote> : null}
      {google ? <GoogleFirst next={next} /> : null}
      <form onSubmit={submit} className="grid grid-cols-1 gap-[18px]" noValidate>
        {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
        <Field label="Email">
          {(control) => (
            <Input
              {...control}
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              aria-invalid={wrong}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          )}
        </Field>
        <Field label="Password">
          {(control) => (
            <Input
              {...control}
              type="password"
              autoComplete="current-password"
              aria-invalid={wrong}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" className="max-nav:flex-auto" disabled={pending || !email || !password}>
            {pending ? "Signing in…" : "Sign in"}
          </Button>
          {problem?.code === "unconfirmed" ? (
            <Button type="button" variant="secondary" onClick={() => setResending(true)}>
              Send the link again
            </Button>
          ) : (
            <Link href="/forgot-password" className={buttonVariants({ variant: "secondary", className: "max-nav:flex-auto" })}>
              {wrong ? "Reset password" : "Forgot password"}
            </Link>
          )}
        </div>
        {google ? <GoogleElsewhere /> : null}
      </form>
    </>
  );
}

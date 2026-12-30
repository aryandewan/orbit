"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Flow, FlowTitle, GhostPage, Phone } from "@/components/flow";
import { FromAddress } from "@/components/from-address";
import { Button } from "@/components/ui/button";
import { ErrorNote, Field, Input } from "@/components/ui/field";
import { appHost } from "@/config/site";
import { useServerAction } from "@/hooks/use-server-action";
import { resendConfirmation, signUp } from "../actions";
import { AddressField, useAddress } from "./address-field";
import { GoogleButton } from "./google-button";

export function SignUpForm({ google }: { google: boolean }) {
  const address = useAddress();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { run, pending, problem } = useServerAction(signUp, () => setSentTo(email));

  function submit(event: FormEvent) {
    event.preventDefault();
    run({ username: address.value, email, password });
  }

  return (
    <Flow
      aside={
        <p>
          <span className="text-muted-foreground">Have a page?</span>{" "}
          <Link href="/login" className="ml-1 inline-flex min-h-11 items-center font-medium hover:underline">
            Sign in
          </Link>
        </p>
      }
      stage={
        <Phone>
          <GhostPage address={`${appHost()}/${address.value}`} />
        </Phone>
      }
    >
      {sentTo ? (
        <CheckEmail email={sentTo} onBack={() => setSentTo(null)} />
      ) : (
        <>
          {/* The name typed on the landing page, unless they've already started on another. */}
          <FromAddress name="u" onValue={(name) => address.value || address.setValue(name)} />
          <FlowTitle>Claim your address</FlowTitle>
          <form onSubmit={submit} className="grid grid-cols-1 gap-[18px]" noValidate>
            <AddressField
              address={address}
              error={problem?.field === "username" ? problem.message : undefined}
            />
            <Field label="Email" error={problem?.field === "email" ? problem.message : undefined}>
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
            <Field
              label="Password"
              hint="At least 10 characters."
              error={problem?.field === "password" ? problem.message : undefined}
            >
              {(control) => (
                <Input
                  {...control}
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              )}
            </Field>
            {problem && !["username", "email", "password"].includes(problem.field ?? "") ? (
              <ErrorNote>{problem.message}</ErrorNote>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button
                type="submit"
                className="max-nav:flex-auto"
                disabled={pending || !address.usable || !email || !password}
              >
                {pending ? "Creating your page…" : "Create my page"}
              </Button>
              {google ? <GoogleButton /> : null}
            </div>
          </form>
          <p className="text-small text-muted-foreground">
            By creating a page you agree to the{" "}
            <Link href="/terms" className="underline underline-offset-2">
              terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline underline-offset-2">
              privacy policy
            </Link>
            .
          </p>
        </>
      )}
    </Flow>
  );
}

export function CheckEmail({ email, onBack }: { email: string; onBack: () => void }) {
  const [sent, setSent] = useState(false);
  const { run, pending, problem } = useServerAction(resendConfirmation, () => setSent(true));
  return (
    <>
      <FlowTitle
        lead={
          <>
            We sent a link to <span className="break-all text-foreground">{email}</span>. Open it in this
            browser and you’re in. It works for one hour.
          </>
        }
      >
        Check your email
      </FlowTitle>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => run(email)} disabled={pending || sent}>
          {sent ? "Sent again" : pending ? "Sending…" : "Send it again"}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          Use a different email
        </Button>
      </div>
    </>
  );
}

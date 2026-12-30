"use client";

import { useState, type FormEvent } from "react";
import { FromAddress } from "@/components/from-address";
import { Button } from "@/components/ui/button";
import { ErrorNote, Field, Input, Textarea } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { sendReport } from "./actions";
import { reasons } from "./schema";

export function ReportForm() {
  const [page, setPage] = useState("");
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [sent, setSent] = useState(false);
  const { run, pending, problem } = useServerAction(sendReport, () => setSent(true));
  const at = (field: string) => (problem?.field === field ? problem.message : undefined);

  if (sent) {
    return (
      <div role="status" className="grid gap-2">
        <p className="text-panel">Thank you. We have it.</p>
        <p className="text-muted-foreground">A person reads every report. The creator isn’t told who sent it.</p>
      </div>
    );
  }
  return (
    <form
      noValidate
      className="grid gap-6"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        run({ page, reason, details, email, website });
      }}
    >
      <FromAddress name="page" onValue={(value) => setPage((typed) => typed || value.slice(0, 200))} />
      <Field label="Page" error={at("page")}>
        {(control) => <Input {...control} value={page} autoCapitalize="none" spellCheck={false} onChange={(event) => setPage(event.target.value)} />}
      </Field>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-medium">What’s wrong?</legend>
        {reasons.map((option) => (
          <label
            key={option.value}
            className="flex min-h-12 cursor-pointer items-center gap-3.5 rounded-[13px] bg-input px-4 py-2 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input type="radio" name="reason" className="size-5 accent-black outline-none" checked={reason === option.value} onChange={() => setReason(option.value)} />
            {option.label}
          </label>
        ))}
        {at("reason") ? <ErrorNote>{at("reason")}</ErrorNote> : null}
      </fieldset>
      <Field label="Tell us more" hint="Which part of the page, and why. You can leave this empty." error={at("details")}>
        {(control) => <Textarea {...control} rows={5} maxLength={2000} value={details} onChange={(event) => setDetails(event.target.value)} />}
      </Field>
      <Field label="Your email" hint="Only if you’d like an answer." error={at("email")}>
        {(control) => <Input {...control} type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />}
      </Field>
      <label className="absolute -left-[9999px]" aria-hidden>
        Website
        <input tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
      </label>
      {problem && !problem.field ? <ErrorNote>{problem.message}</ErrorNote> : null}
      <div>
        <Button type="submit" disabled={pending || !page || !reason}>
          {pending ? "Sending…" : "Send the report"}
        </Button>
      </div>
    </form>
  );
}

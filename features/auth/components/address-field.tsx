"use client";

import { useEffect, useId, useRef, useState } from "react";
import { appHost, hasLongHost } from "@/config/site";
import { useTypedEarly } from "@/hooks/use-typed-early";
import { cn } from "@/lib/utils";
import { cleanUsername, usernameSchema } from "../schemas";

type Status = "idle" | "short" | "checking" | "free" | "yours" | "taken" | "reserved" | "invalid" | "unknown";

const answers = new Set<string>(["free", "yours", "taken", "reserved", "invalid"]);

/** Asks the server about an address once the typing stops. */
export function useAddress() {
  const [value, setValue] = useState("");
  const [answer, setAnswer] = useState<{ for: string; status: Status }>({ for: "", status: "idle" });
  const valid = usernameSchema.safeParse(value).success;

  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      let status: Status = "unknown";
      try {
        const response = await fetch(`/api/username?u=${encodeURIComponent(value)}`, {
          signal: controller.signal,
        });
        const body: { status?: string } = await response.json();
        if (body.status && answers.has(body.status)) status = body.status as Status;
      } catch {
        if (controller.signal.aborted) return;
      }
      setAnswer({ for: value, status });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, valid]);

  const status: Status = !value ? "idle" : !valid ? "short" : answer.for === value ? answer.status : "checking";
  return {
    value,
    status,
    setValue: (next: string) => setValue(cleanUsername(next)),
    // When the check itself fails, let people carry on: the server decides.
    usable: status === "free" || status === "yours" || status === "unknown",
  };
}

/** What to tell someone about the address they typed. */
export const addressMessages: Record<Status, (value: string) => string> = {
  idle: () => "Three letters or more.",
  short: () => "Use 3 to 24 letters, numbers or dashes.",
  invalid: () => "Use 3 to 24 letters, numbers or dashes.",
  checking: () => "Checking…",
  free: (value) => `${value} is free.`,
  yours: (value) => `${value} is your address now.`,
  taken: (value) => `Taken. Try ${value.slice(0, 18)}-makes.`,
  reserved: () => "Orbit keeps that one. Try another.",
  unknown: () => "We couldn't check that just now. You can still go on.",
};

export function AddressField({
  address,
  error,
  autoFocus,
}: {
  address: ReturnType<typeof useAddress>;
  error?: string;
  autoFocus?: boolean;
}) {
  const id = useId();
  const field = useRef<HTMLInputElement>(null);
  useTypedEarly(field, address.value, ({ value }) => address.setValue(value));
  const bad = Boolean(error) || address.status === "taken" || address.status === "reserved";
  return (
    <div className="grid grid-cols-1 gap-[7px]">
      <label htmlFor={id} className="sr-only">
        Your address
      </label>
      <div
        className={cn(
          "flex rounded-2xl bg-input px-4 text-[26px] tracking-[-0.04em] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring nav:px-5 nav:text-[32px]",
          hasLongHost() ? "h-[84px] flex-col pt-3 nav:h-[96px] nav:pt-3.5" : "h-[66px] items-center nav:h-[76px]",
        )}
      >
        <span className={cn("shrink-0 text-muted-foreground", hasLongHost() && "text-[15px] tracking-normal")} aria-hidden>
          {appHost()}/
        </span>
        <input
          ref={field}
          id={id}
          value={address.value}
          onChange={(event) => address.setValue(event.target.value)}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          autoFocus={autoFocus}
          aria-describedby={`${id}-note`}
          aria-invalid={bad || undefined}
          className="h-full min-h-0 w-full min-w-0 flex-1 bg-transparent outline-none"
        />
      </div>
      <p
        id={`${id}-note`}
        role="status"
        className={cn("text-small", bad ? "text-destructive" : "text-muted-foreground")}
      >
        {error ?? addressMessages[address.status](address.value)}
      </p>
    </div>
  );
}

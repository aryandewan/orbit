"use client";

import { createContext, use, useId, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { appHost, hasLongHost } from "@/config/site";
import { cn } from "@/lib/utils";
import { addressMessages, useAddress } from "@/features/auth/components/address-field";
import { useTypedEarly } from "@/hooks/use-typed-early";

type Claim = ReturnType<typeof useAddress> & { message: string; submit: () => boolean };

const ClaimContext = createContext<Claim | null>(null);

/** One address for the whole page, so the name typed at the top is still there at the bottom. */
export function ClaimProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const address = useAddress();
  const [asked, setAsked] = useState(false);
  const { value, status } = address;

  const message = value ? addressMessages[status](value) : asked ? "Type a name first." : "";
  const submit = () => {
    setAsked(true);
    // Sign-up checks the address again, so there's no need to wait for an answer here.
    if (!address.usable && status !== "checking") return false;
    router.push(`/signup?u=${encodeURIComponent(value)}`);
    return true;
  };

  return <ClaimContext value={{ ...address, message, submit }}>{children}</ClaimContext>;
}

function useClaim(): Claim {
  const claim = use(ClaimContext);
  if (!claim) throw new Error("useClaim needs a ClaimProvider");
  return claim;
}

/** Without JavaScript the form still goes to sign-up with the name filled in. */
function useClaimForm() {
  const claim = useClaim();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  useTypedEarly(input, claim.value, ({ value }) => claim.setValue(value));
  return {
    claim,
    input,
    form: {
      action: "/signup",
      onSubmit: (event: React.FormEvent) => {
        event.preventDefault();
        if (!claim.submit()) input.current?.focus();
      },
    },
    field: {
      id,
      ref: input,
      name: "u",
      value: claim.value,
      onChange: (event: React.ChangeEvent<HTMLInputElement>) => claim.setValue(event.target.value),
      placeholder: "yourname",
      autoComplete: "off",
      autoCapitalize: "none",
      autoCorrect: "off",
      spellCheck: false,
      "aria-describedby": `${id}-note`,
    } as const,
    note: { id: `${id}-note`, "aria-live": "polite", className: "mt-2.5 min-h-6 text-small text-muted-foreground" } as const,
  };
}

export function HeroClaim() {
  const { claim, form, field, note } = useClaimForm();
  return (
    <>
      <form
        {...form}
        className="relative z-5 mx-5 mt-6 flex items-center rounded-[17px] bg-card py-1.5 pr-1.5 pl-5 text-left text-[18px] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring nav:mx-auto nav:mt-8 nav:w-[410px]"
      >
        <div className={cn("flex min-w-0 flex-1", hasLongHost() ? "flex-col pt-1" : "items-center")}>
          <label htmlFor={field.id} className={cn("shrink-0 text-muted-foreground", hasLongHost() && "text-sm leading-[1.2]")}>
            {appHost()}/<span className="sr-only">your name</span>
          </label>
          <input
            {...field}
            className={cn("w-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#707070]", hasLongHost() ? "h-[34px]" : "h-[46px]")}
          />
        </div>
        <Button type="submit">Claim it</Button>
      </form>
      <p {...note} className={`${note.className} relative z-5`}>
        {claim.message}
      </p>
    </>
  );
}

export function EndingClaim() {
  const { claim, form, field, note } = useClaimForm();
  const host = appHost();
  // Long names and long hosts get smaller letters, so the address always fits.
  const letters = host.length + 1 + Math.max(8, claim.value.length);
  return (
    <form {...form}>
      <h2 className="sr-only">Claim your address</h2>
      <div className="address" style={{ "--letters": letters } as CSSProperties}>
        <span aria-hidden>{host}/</span>
        <label>
          <i aria-hidden>{claim.value || field.placeholder}</i>
          <input {...field} aria-label={`Your name, after ${host}/`} />
        </label>
      </div>
      <Button type="submit" className="mt-7 min-h-14 rounded-[15px] px-7">
        Claim it
      </Button>
      <p {...note}>{claim.message}</p>
    </form>
  );
}

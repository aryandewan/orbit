import type { Metadata } from "next";
import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { FlowTitle } from "@/components/flow";
import { isGoogleEnabled } from "@/config/env";
import { SignUpForm } from "@/features/auth/components/sign-up-form";
import { describeSource } from "@/features/growth/attribution";
import { readSource } from "@/features/growth/source";

export const metadata: Metadata = {
  title: "Make a page",
  description: "Claim your address on Orbit and make one page for everything you do.",
};

const title = "Claim your address";

/** Someone who came from a page gets a way back to it, once it's known to be real. */
async function Heading({ searchParams }: Pick<PageProps<"/signup">, "searchParams">) {
  const source = await describeSource(readSource(await searchParams));
  if (!source) return <FlowTitle>{title}</FlowTitle>;
  return (
    <>
      <BackLink href={source.href}>{source.back}</BackLink>
      <FlowTitle lead={source.lead}>{title}</FlowTitle>
    </>
  );
}

export default function SignUpPage({ searchParams }: PageProps<"/signup">) {
  // Only the words above the form wait for the address. The form never does.
  return (
    <SignUpForm
      google={isGoogleEnabled()}
      heading={
        <Suspense fallback={<FlowTitle>{title}</FlowTitle>}>
          <Heading searchParams={searchParams} />
        </Suspense>
      }
    />
  );
}

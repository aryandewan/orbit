import type { Metadata } from "next";
import { isGoogleEnabled } from "@/config/env";
import { SignUpForm } from "@/features/auth/components/sign-up-form";

export const metadata: Metadata = {
  title: "Make a page",
  description: "Claim your address on Orbit and make one page for everything you do.",
};

export default function SignUpPage() {
  return <SignUpForm google={isGoogleEnabled()} />;
}

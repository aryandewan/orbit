import type { Metadata } from "next";
import { isGoogleEnabled } from "@/config/env";
import { AuthScreen } from "@/features/auth/components/auth-screen";
import { SignInForm } from "@/features/auth/components/sign-in-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthScreen>
      <SignInForm google={isGoogleEnabled()} />
    </AuthScreen>
  );
}

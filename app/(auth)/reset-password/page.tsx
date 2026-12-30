import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FlowTitle } from "@/components/flow";
import { buttonVariants } from "@/components/ui/button";
import { AuthScreen } from "@/features/auth/components/auth-screen";
import { NewPasswordForm } from "@/features/auth/components/password-forms";
import { readReset } from "@/features/auth/email-links";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

async function Gate() {
  const reset = await readReset();
  if (reset) return <NewPasswordForm email={reset.email} />;
  return (
    <>
      <FlowTitle lead="Reset links work once, for one hour.">That link has expired</FlowTitle>
      <div>
        <Link href="/forgot-password" className={buttonVariants()}>
          Send a new link
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthScreen>
      <Suspense fallback={<FlowTitle>Choose a new password</FlowTitle>}>
        <Gate />
      </Suspense>
    </AuthScreen>
  );
}

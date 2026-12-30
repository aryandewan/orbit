"use client";

import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { ErrorNote } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { isInsideApp } from "@/lib/in-app-browser";
import { signInWithGoogle } from "../actions";

const never = () => () => {};

export function GoogleButton({ next, source }: { next?: string; /** Reads where they came from, when signing up. */ source?: () => unknown }) {
  const { run, pending, problem } = useServerAction(signInWithGoogle);
  const insideApp = useSyncExternalStore(never, () => isInsideApp(navigator.userAgent), () => false);
  if (insideApp) {
    // Email works here, so only someone who might already use Google needs to know.
    return source ? null : <p className="basis-full text-small text-muted-foreground">To sign in with Google, open this page in your own browser.</p>;
  }
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="max-nav:flex-auto"
        disabled={pending}
        onClick={() => run(next, source?.())}
      >
        Continue with Google
      </Button>
      {problem ? <ErrorNote className="basis-full">{problem.message}</ErrorNote> : null}
    </>
  );
}

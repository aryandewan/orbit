"use client";

import { Button } from "@/components/ui/button";
import { ErrorNote } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { signInWithGoogle } from "../actions";

export function GoogleButton({ next }: { next?: string }) {
  const { run, pending, problem } = useServerAction(signInWithGoogle);
  return (
    <>
      <Button
        type="button"
        variant="secondary"
        className="max-nav:flex-auto"
        disabled={pending}
        onClick={() => run(next)}
      >
        Continue with Google
      </Button>
      {problem ? <ErrorNote className="basis-full">{problem.message}</ErrorNote> : null}
    </>
  );
}

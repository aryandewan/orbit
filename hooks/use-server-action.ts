"use client";

import { unstable_rethrow } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { fail, SOMETHING_BROKE, type ActionResult } from "@/lib/result";

type Failure = Extract<ActionResult, { ok: false }>;

/** Runs a Server Action and keeps track of whether it's busy or went wrong. */
export function useServerAction<Args extends unknown[], T>(
  action: (...args: Args) => Promise<ActionResult<T>>,
  onSuccess?: (data: T) => void,
) {
  const [pending, startTransition] = useTransition();
  const [problem, setProblem] = useState<Failure | null>(null);

  const run = useCallback(
    (...args: Args) => {
      startTransition(async () => {
        setProblem(null);
        try {
          const result = await action(...args);
          if (result.ok) onSuccess?.(result.data);
          else setProblem(result);
        } catch (error) {
          // Redirects travel as errors and belong to Next.js.
          unstable_rethrow(error);
          setProblem(fail("offline", navigator.onLine ? SOMETHING_BROKE : "You're offline. Try again when you're back."));
        }
      });
    },
    [action, onSuccess],
  );

  return { run, pending, problem, clear: useCallback(() => setProblem(null), []) };
}

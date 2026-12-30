"use client";

import { useId, useSyncExternalStore } from "react";
import { InlineScript } from "@/components/inline-script";
import { Button } from "@/components/ui/button";
import { ErrorNote } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { hideInsideApps, isInsideApp } from "@/lib/in-app-browser";
import { signInWithGoogle } from "../actions";

const never = () => () => {};
const useInsideApp = () => useSyncExternalStore(never, () => isInsideApp(navigator.userAgent), () => false);

/**
 * Google above the email form, with a line between them. Inside other apps
 * there is only the form. The script hides this part there before the first
 * paint, so the form doesn't jump up once React arrives.
 */
export function GoogleFirst({ next, source }: { next?: string; /** Reads where they came from, when signing up. */ source?: () => unknown }) {
  const id = useId();
  const { run, pending, problem } = useServerAction(signInWithGoogle);
  if (useInsideApp()) return null;
  return (
    <>
      <div id={id} className="grid grid-cols-1 gap-[18px]" suppressHydrationWarning>
        <Button
          type="button"
          variant="outline"
          // Google's rules: its logo unchanged, on white, in a button with this edge.
          className="h-[54px] w-full gap-2.5 rounded-[13px] border-[#747775] bg-white text-[#1f1f1f] hover:border-[#1f1f1f] hover:bg-white"
          disabled={pending}
          onClick={() => run(next, source?.())}
        >
          {/* From Google's own download, developers.google.com/identity/branding-guidelines */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/google-g.png" alt="" width={20} height={20} className={pending ? "opacity-40" : undefined} />
          Continue with Google
        </Button>
        {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
        <p className="flex items-center gap-4 text-small text-muted-foreground uppercase before:h-px before:flex-1 before:bg-[#d9d9d9] after:h-px after:flex-1 after:bg-[#d9d9d9]">or</p>
      </div>
      <InlineScript html={hideInsideApps(id)} />
    </>
  );
}

/** Email works inside other apps, but someone who always used Google needs to know where it went. */
export function GoogleElsewhere() {
  if (!useInsideApp()) return null;
  return <p className="text-small text-muted-foreground">To sign in with Google, open this page in your own browser.</p>;
}

import Link from "next/link";
import type { ReactNode } from "react";
import { Flow, GhostPage, Phone } from "@/components/flow";
import { appHost } from "@/config/site";

export function AuthScreen({ children }: { children: ReactNode }) {
  return (
    <Flow
      aside={
        <p>
          <span className="text-muted-foreground max-nav:sr-only">New here?</span>{" "}
          <Link href="/signup" className="ml-1 inline-flex min-h-11 items-center font-medium hover:underline">
            Make a page
          </Link>
        </p>
      }
      stage={
        <Phone>
          <GhostPage address={`${appHost()}/you`} />
        </Phone>
      }
    >
      {children}
    </Flow>
  );
}

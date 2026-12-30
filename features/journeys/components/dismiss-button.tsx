"use client";

import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toaster";
import { useServerAction } from "@/hooks/use-server-action";
import { setSuggestionDismissed } from "../actions";

export function DismissButton({ id, title }: { id: string; title: string }) {
  const { run, pending } = useServerAction(setSuggestionDismissed, () =>
    toast(`Orbit won’t suggest ${title} again.`, { label: "Undo", onClick: () => void setSuggestionDismissed(id, false) }),
  );
  return (
    <Button variant="secondary" disabled={pending} onClick={() => run(id, true)}>
      Not a journey
    </Button>
  );
}

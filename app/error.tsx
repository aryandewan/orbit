"use client";

import { Lost } from "@/components/site/lost";
import { Button } from "@/components/ui/button";

export default function ErrorScreen({ retry }: { error: unknown; retry: () => void }) {
  return (
    <Lost title="Something broke" lead="It’s on our side, not yours. Nothing you saved is lost.">
      <Button onClick={() => retry()}>Try again</Button>
    </Lost>
  );
}

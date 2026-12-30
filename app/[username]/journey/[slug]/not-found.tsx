"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Lost } from "@/components/site/lost";
import { buttonVariants } from "@/components/ui/button";

/** Says the same for private, renamed and never-existed journeys. */
export default function NoJourney() {
  const { username } = useParams<{ username: string }>();
  return (
    <Lost title="This journey isn’t open" lead="It may have been renamed, or its creator keeps it to themselves for now. The rest of the page may still be there.">
      <Link href={`/${username}`} className={buttonVariants()}>
        See the page
      </Link>
    </Lost>
  );
}

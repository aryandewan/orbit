import type { Metadata } from "next";
import Link from "next/link";
import { Lost } from "@/components/site/lost";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = { title: "Nothing lives here yet", robots: { index: false } };

export default function NoPage() {
  return (
    <Lost
      title="Nothing lives here yet"
      lead="There’s no open page at this address. Check the spelling, or see if you can take it."
    >
      <Link href="/signup" className={buttonVariants()}>
        Claim an address
      </Link>
    </Lost>
  );
}

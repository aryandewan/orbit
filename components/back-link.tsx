import { ChevronLeft } from "lucide-react";
import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="-ml-1.5 inline-flex min-h-11 w-fit items-center gap-0.5 font-medium hover:underline hover:decoration-1 hover:underline-offset-4 nav:-mt-7 nav:-mb-2">
      <ChevronLeft aria-hidden className="size-[22px]" strokeWidth={1.8} />
      {children}
    </Link>
  );
}

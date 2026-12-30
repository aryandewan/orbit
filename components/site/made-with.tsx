import Link from "next/link";
import { Wordmark } from "@/components/brand/logo";

/** The foot of every page a creator makes. */
export function MadeWith({ path }: { path: string }) {
  return (
    <>
      <Link href="/" prefetch={false}>
        <span>Made with</span> <Wordmark height={20} />
      </Link>
      <Link href={`/report?page=${encodeURIComponent(path)}`} prefetch={false} rel="nofollow">
        Report this page
      </Link>
    </>
  );
}

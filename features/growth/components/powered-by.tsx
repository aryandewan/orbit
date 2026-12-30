import Link from "next/link";
import { Wordmark } from "@/components/brand/logo";

/** On every page a creator makes. It leads to Orbit itself, not to sign-up. */
export function PoweredBy() {
  return (
    <Link href="/" prefetch={false} className="by">
      <span>Powered by</span> <Wordmark height={20} />
    </Link>
  );
}

export function ReportLink({ path }: { path: string }) {
  return (
    <Link href={`/report?page=${encodeURIComponent(path)}`} prefetch={false} rel="nofollow" className="rp">
      Report this page
    </Link>
  );
}

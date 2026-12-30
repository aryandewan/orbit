import Image from "next/image";
import { cn } from "@/lib/utils";

/** A sample picture that fills its box, sent at about the size it's shown. */
export function Pic({
  name,
  sizes,
  alt = "",
  className,
  eager,
}: {
  name: string;
  /** How wide it is on screen, in CSS terms. */
  sizes: string;
  alt?: string;
  className?: string;
  eager?: boolean;
}) {
  return (
    <Image
      src={`/samples/${name}`}
      alt={alt}
      fill
      sizes={sizes}
      loading={eager ? "eager" : "lazy"}
      className={cn("object-cover", className)}
    />
  );
}

/** One of the six drawn people. */
export function Person({ n, className }: { n: 0 | 1 | 2 | 3 | 4 | 5; className?: string }) {
  return <Image src={`/samples/b${n}.svg`} alt="" width={400} height={400} className={className} />;
}

export function Face({ n }: { n: 0 | 2 }) {
  return (
    <span className="face">
      <Person n={n} />
    </span>
  );
}

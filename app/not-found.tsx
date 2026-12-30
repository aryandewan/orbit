import Link from "next/link";
import { Lost } from "@/components/site/lost";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <Lost title="Nothing here" lead="This address doesn’t lead anywhere on Orbit.">
      <Link href="/" className={buttonVariants()}>
        Go to the start
      </Link>
    </Lost>
  );
}

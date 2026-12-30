"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/controls";
import { ErrorNote } from "@/components/ui/field";
import { useServerAction } from "@/hooks/use-server-action";
import { shortDate } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { setReelHidden } from "../actions";
import type { LibraryReel } from "../queries";
import { CoverThumb } from "./strand";

const filters = [
  { value: "all", label: "All", test: () => true, empty: "Nothing here yet." },
  { value: "in", label: "In a journey", test: (reel: LibraryReel) => reel.journey !== null, empty: "No Reel is in a journey yet." },
  { value: "own", label: "On their own", test: (reel: LibraryReel) => reel.journey === null, empty: "Every Reel is in a journey." },
  { value: "hidden", label: "Hidden", test: (reel: LibraryReel) => reel.hidden, empty: "Nothing hidden. Every Reel can show on your page." },
] as const;
type Filter = (typeof filters)[number]["value"];
const PAGE = 48;

export function Library({ reels }: { reels: LibraryReel[] }) {
  const [filter, setFilter] = useState<Filter>("all");
  const [shown, setShown] = useState(PAGE);
  const { run, pending, problem } = useServerAction(setReelHidden);
  const { test, empty } = filters.find((item) => item.value === filter) ?? filters[0];
  const list = reels.filter(test);
  return (
    <>
      <div>
        <Segmented
          label="Show"
          value={filter}
          onChange={(next) => {
            setFilter(next);
            setShown(PAGE);
          }}
          options={filters.map((item) => ({
            value: item.value,
            label: (
              <>
                {item.label} <span className="font-normal text-muted-foreground">{reels.filter(item.test).length}</span>
              </>
            ),
          }))}
        />
      </div>
      {problem ? <ErrorNote>{problem.message}</ErrorNote> : null}
      {list.length === 0 ? <p className="text-lead">{empty}</p> : null}
      <ul className="grid grid-cols-3 gap-x-2 gap-y-5 px-1 nav:grid-cols-5 nav:gap-x-3.5 nav:gap-y-[26px] nav:px-0 wide:grid-cols-8">
        {list.slice(0, shown).map((reel) => (
          <li key={reel.id} className="group min-w-0">
            <div className="relative">
              <CoverThumb url={reel.coverUrl} className={cn("rounded-2xl", reel.hidden && "opacity-35 grayscale")} />
              <button
                type="button"
                disabled={pending}
                aria-label={`${reel.hidden ? "Show" : "Hide"} ${reel.line || "this Reel"}`}
                onClick={() => run(reel.id, !reel.hidden)}
                className={cn(
                  "absolute top-1.5 right-1.5 grid size-11 place-items-center rounded-xl bg-white/95 transition-opacity focus-visible:opacity-100",
                  !reel.hidden && "wide:opacity-0 wide:group-hover:opacity-100 wide:focus-visible:opacity-100 [@media(hover:none)]:opacity-100",
                )}
              >
                {reel.hidden ? <EyeOff aria-hidden className="size-5" /> : <Eye aria-hidden className="size-5" />}
              </button>
            </div>
            <p className="mt-2 line-clamp-2 text-small leading-[1.32]">{reel.line || "No caption"}</p>
            <p className="truncate text-small text-muted-foreground">
              {reel.hidden ? "Hidden" : reel.journey ? <Link href={`/dashboard/journeys/${reel.journey.id}`} className="hover:underline">{reel.journey.title}</Link> : shortDate(reel.publishedAt)}
            </p>
          </li>
        ))}
      </ul>
      {list.length > 0 ? (
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-muted-foreground">
            Showing {Math.min(shown, list.length)} of {list.length}
          </span>
          {list.length > shown ? (
            <Button variant="light" onClick={() => setShown((now) => now + PAGE)}>
              Show more
            </Button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}

"use client";

import { ChevronDown } from "lucide-react";
import { useId } from "react";
import { toast } from "@/components/ui/toaster";
import { useServerAction } from "@/hooks/use-server-action";
import { updateJourney } from "../actions";
import type { Visibility } from "../queries";
import { pageNote, visibilityOptions } from "../visibility";

export function VisibilitySelect({ journeyId, title, value }: { journeyId: string; title: string; value: Visibility }) {
  const id = useId();
  const { run, pending, problem } = useServerAction(updateJourney, (data) => {
    const note = pageNote(data.page);
    if (note) toast(note);
  });
  return (
    <div>
      <label htmlFor={id} className="sr-only">
        Who can see {title}
      </label>
      <span className="relative inline-flex items-center">
        <select
          id={id}
          value={value}
          disabled={pending}
          onChange={(event) => run({ journeyId, visibility: event.target.value })}
          className="min-h-[46px] cursor-pointer appearance-none rounded-xl bg-secondary pr-[42px] pl-4 font-medium"
        >
          {visibilityOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute right-3 size-[18px]" />
      </span>
      {problem ? (
        <p role="alert" className="mt-2 text-small text-destructive">
          {problem.message}
        </p>
      ) : null}
    </div>
  );
}

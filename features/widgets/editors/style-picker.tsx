import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Big buttons with a small drawing of each arrangement. */
export function StylePicker<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string; icon: ReactNode }>;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className={cn("grid gap-2", options.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className="grid justify-items-center gap-1.5 rounded-2xl bg-muted pt-3.5 pb-[11px] text-base hover:bg-secondary aria-pressed:bg-card aria-pressed:font-medium aria-pressed:inset-ring-2 aria-pressed:inset-ring-ring"
        >
          <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.3} strokeLinejoin="round" strokeLinecap="round" className="size-10">
            {option.icon}
          </svg>
          {option.label}
        </button>
      ))}
    </div>
  );
}

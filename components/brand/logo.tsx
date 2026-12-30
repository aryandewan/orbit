import { cn } from "@/lib/utils";

/** "The dot": the wordmark with the newest thing sitting inside the o. */
export function Wordmark({ className, height = 30 }: { className?: string; height?: number }) {
  return (
    <svg
      viewBox="0 -46 375 146"
      height={height}
      width={(height * 375) / 146}
      fill="none"
      stroke="currentColor"
      strokeWidth={23}
      role="img"
      aria-label="Orbit"
      className={cn("block", className)}
    >
      <path d="M123.5 100V0M123.5 47C123.5 22 138 11.5 163 11.5" />
      <path d="M188 100V-46" />
      <circle cx="226.5" cy="50" r="38.5" />
      <path d="M302.5 100V0" />
      <path d="M350 -31V64C350 80 358 88.5 375 88.5M325 11.5H375" />
      <circle cx="50" cy="50" r="38.5" />
      <circle cx="50" cy="64.5" r="12.5" fill="#ff4d12" stroke="none" />
    </svg>
  );
}

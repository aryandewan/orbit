import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Panel({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      className={cn("rounded-3xl bg-card px-[18px] py-[22px] nav:rounded-panel nav:px-8 nav:py-[30px]", className)}
      {...props}
    />
  );
}

export function PageHeader({
  title,
  lead,
  actions,
}: {
  title: ReactNode;
  lead?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mx-1.5 mb-2 flex flex-wrap items-end justify-between gap-6 nav:mx-0 nav:mb-4">
      <div>
        <h1 className="text-screen">{title}</h1>
        {lead ? <p className="mt-3 text-lead">{lead}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

/** One line across the top of a screen: something to do, or something wrong. */
export function Notice({
  tone = "plain",
  icon,
  children,
  action,
}: {
  tone?: "plain" | "problem";
  icon?: ReactNode;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div
      role={tone === "problem" ? "alert" : undefined}
      className={cn(
        "flex flex-wrap items-center gap-4 rounded-[20px] bg-card p-4 nav:flex-nowrap nav:py-3.5 nav:pr-3.5 nav:pl-[22px]",
        tone === "problem" && "text-destructive",
      )}
    >
      {icon}
      <div className="flex-1 basis-[70%] nav:basis-auto">{children}</div>
      {action}
    </div>
  );
}

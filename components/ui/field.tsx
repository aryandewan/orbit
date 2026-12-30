"use client";

import { TriangleAlert } from "lucide-react";
import { useId, useImperativeHandle, useRef, type ChangeEvent, type ComponentProps, type ReactNode } from "react";
import { useTypedEarly } from "@/hooks/use-typed-early";
import { cn } from "@/lib/utils";

const inputClass =
  "w-full rounded-[13px] border-0 bg-input px-[17px] placeholder:text-[#6b6b6b] focus-visible:outline-offset-0 aria-invalid:inset-ring-2 aria-invalid:inset-ring-destructive disabled:text-muted-foreground";

export function Input({ className, ref, ...props }: ComponentProps<"input">) {
  const field = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => field.current as HTMLInputElement);
  useTypedEarly(field, props.value, (target) =>
    props.onChange?.({ target, currentTarget: target } as ChangeEvent<HTMLInputElement>),
  );
  return <input ref={field} className={cn(inputClass, "h-[54px]", className)} {...props} />;
}

export function Textarea({ className, ref, ...props }: ComponentProps<"textarea">) {
  const field = useRef<HTMLTextAreaElement>(null);
  useImperativeHandle(ref, () => field.current as HTMLTextAreaElement);
  useTypedEarly(field, props.value, (target) =>
    props.onChange?.({ target, currentTarget: target } as ChangeEvent<HTMLTextAreaElement>),
  );
  return <textarea ref={field} className={cn(inputClass, "block resize-none py-3.5", className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select className={cn(inputClass, "h-[54px] appearance-auto pr-3", className)} {...props}>
      {children}
    </select>
  );
}

type ControlProps = { id: string; "aria-describedby"?: string; "aria-invalid"?: true };

/** A label, its control, and either help text or an error. */
export function Field({
  label,
  hint,
  error,
  hideLabel,
  className,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string;
  hideLabel?: boolean;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={cn("grid grid-cols-1 gap-[7px]", className)}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "font-medium"}>
        {label}
      </label>
      {children({
        id,
        ...(hint || error ? { "aria-describedby": noteId } : {}),
        ...(error ? { "aria-invalid": true as const } : {}),
      })}
      {error ? (
        <ErrorNote id={noteId}>{error}</ErrorNote>
      ) : hint ? (
        <p id={noteId} className="text-small text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Problems always come with an icon and words, never colour alone. */
export function ErrorNote({ children, id, className }: { children: ReactNode; id?: string; className?: string }) {
  return (
    <p id={id} role="alert" className={cn("flex gap-2 text-base text-destructive", className)}>
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" strokeWidth={1.8} />
      <span>{children}</span>
    </p>
  );
}

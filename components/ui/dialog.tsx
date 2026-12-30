"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Focus trap, Escape, scroll lock and focus return come from Base UI. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => onOpenChange(next)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-40 bg-[rgb(17_17_17/0.5)] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Viewport className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto overscroll-contain px-2.5 pt-[70px] pb-5 nav:px-5 nav:pt-[110px] nav:pb-10">
          <DialogPrimitive.Popup
            className={cn(
              "w-full max-w-[560px] rounded-[26px] bg-card px-5 py-6 transition-[opacity,transform] duration-200 data-ending-style:translate-y-2 data-ending-style:opacity-0 data-starting-style:translate-y-2 data-starting-style:opacity-0 nav:rounded-panel nav:p-8",
              className,
            )}
          >
            <DialogPrimitive.Title className="text-[29px] leading-[1.06] font-medium tracking-[-0.045em] nav:text-[34px]">
              {title}
            </DialogPrimitive.Title>
            {description ? (
              <DialogPrimitive.Description render={<div />} className="mt-3 text-muted-foreground">
                {description}
              </DialogPrimitive.Description>
            ) : null}
            {children}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Viewport>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const DialogClose = DialogPrimitive.Close;

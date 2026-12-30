"use client";

import { Toast } from "@base-ui/react/toast";
import { X } from "lucide-react";

const manager = Toast.createToastManager();

/** A short confirmation at the bottom of the screen, with an optional Undo. */
export function toast(message: string, action?: { label: string; onClick: () => void }) {
  const id = manager.add({
    title: message,
    timeout: action ? 9000 : 5000,
    ...(action
      ? {
          actionProps: {
            children: action.label,
            onClick: () => {
              manager.close(id);
              action.onClick();
            },
          },
        }
      : {}),
  });
  return id;
}

function Items() {
  const { toasts } = Toast.useToastManager();
  return toasts.map((item) => (
    <Toast.Root
      key={item.id}
      toast={item}
      className="pointer-events-auto absolute inset-x-0 bottom-0 mx-auto flex min-h-[60px] w-fit max-w-full items-center gap-4 rounded-2xl bg-primary py-2 pr-2 pl-5 text-primary-foreground transition-[opacity,transform] duration-200 data-ending-style:translate-y-3 data-ending-style:opacity-0 data-starting-style:translate-y-3 data-starting-style:opacity-0 data-limited:invisible"
    >
      <Toast.Title className="text-[17px] font-normal" render={<p />} />
      {item.actionProps ? (
        <Toast.Action className="min-h-11 rounded-[10px] bg-[#333] px-4 font-medium focus-visible:outline-white" />
      ) : (
        <Toast.Close
          aria-label="Close"
          className="grid size-11 place-items-center rounded-[10px] focus-visible:outline-white"
        >
          <X aria-hidden className="size-5" />
        </Toast.Close>
      )}
    </Toast.Root>
  ));
}

export function Toaster() {
  return (
    <Toast.Provider toastManager={manager} limit={1}>
      <Toast.Portal>
        {/* The strip is always there for screen readers, so it lets clicks through to the page. */}
        <Toast.Viewport className="pointer-events-none fixed right-3 bottom-[92px] left-3 z-[60] mx-auto h-[60px] max-w-[640px] outline-none nav:bottom-7">
          <Items />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

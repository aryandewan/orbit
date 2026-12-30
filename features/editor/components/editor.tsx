"use client";

import { Monitor, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/controls";
import { ErrorNote } from "@/components/ui/field";
import { toast } from "@/components/ui/toaster";
import { byId } from "@/lib/collections";
import type { OwnJourney } from "@/features/journeys/queries";
import type { PageState } from "@/features/profiles/queries";
import { createEditorStore, isUpToDate } from "../store";
import { BlockList } from "./block-list";
import { EditorContext, useEditor, useEditorStore } from "./context";
import { AddPanel, LookPanel, WidgetPanel, YouPanel } from "./panels";
import { Preview, type Device } from "./preview";

type Props = { page: PageState; journeys: OwnJourney[]; username: string; address: string; connected: boolean };

export function Editor({ page, ...props }: Props) {
  // Later renders of the page bring fresh journeys. The draft stays ours.
  const [store] = useState(() => createEditorStore(page));
  return (
    <EditorContext value={store}>
      <Screen {...props} />
    </EditorContext>
  );
}

function Screen({ journeys, username, address, connected }: Omit<Props, "page">) {
  const [device, setDevice] = useState<Device>("phone");
  const known = byId(journeys);
  useSaveOnLeave();
  return (
    <main id="main" tabIndex={-1} className="grid min-h-[calc(100svh-72px)] grid-cols-1 gap-2.5 px-2.5 pt-1 pb-[110px] outline-none nav:gap-5 nav:px-5 nav:pt-2.5 nav:pb-5 wide:grid-cols-[412px_minmax(0,1fr)]">
      <h1 className="sr-only">Edit your page</h1>
      <section aria-label="Edit" className="flex flex-col gap-[18px] rounded-[26px] bg-card px-4 py-5 nav:rounded-[30px] nav:p-6">
        <SidePanel journeys={journeys} known={known} username={username} connected={connected} />
      </section>
      <section
        aria-label="Preview"
        className="flex min-w-0 flex-col items-center gap-3.5 self-start rounded-[26px] bg-[#e6e6e6] px-3 pt-3 pb-[18px] max-wide:-order-1 nav:gap-5 nav:rounded-[30px] nav:px-5 nav:pt-5 nav:pb-8 wide:sticky wide:top-5 wide:min-h-[calc(100svh-102px)] wide:self-stretch"
      >
        <div className="flex w-full flex-wrap justify-between gap-3">
          <Segmented
            label="Preview size"
            value={device}
            onChange={setDevice}
            className="bg-[#d9d9d9] max-nav:[&_label]:px-2.5"
            options={[
              { value: "phone", label: <DeviceLabel icon={Smartphone} name="Phone" /> },
              { value: "computer", label: <DeviceLabel icon={Monitor} name="Computer" /> },
            ]}
          />
          <GoLive username={username} />
        </div>
        <SaveProblem />
        <Preview device={device} username={username} address={address} journeys={known} />
      </section>
    </main>
  );
}

function DeviceLabel({ icon: Icon, name }: { icon: typeof Monitor; name: string }) {
  return (
    <>
      <Icon aria-hidden className="size-5" strokeWidth={1.8} />
      <span className="max-nav:sr-only">{name}</span>
    </>
  );
}

function SidePanel({ journeys, known, username, connected }: { journeys: OwnJourney[]; known: Record<string, OwnJourney>; username: string; connected: boolean }) {
  const panel = useEditor((state) => state.panel);
  const show = useEditor((state) => state.show);
  const widget = useEditor((state) => (state.panel.name === "widget" ? state.content.widgets.find((item) => item.id === (state.panel as { id: string }).id) : undefined));

  if (panel.name === "you") return <YouPanel />;
  if (panel.name === "add") return <AddPanel journeys={journeys} connected={connected} />;
  if (panel.name === "widget" && widget) return <WidgetPanel key={widget.id} widget={widget} journeys={known} />;
  const tab = panel.name === "look" ? "look" : "list";
  return (
    <>
      <Segmented
        label="Edit"
        className="self-start"
        value={tab}
        onChange={(name) => show({ name })}
        options={[
          { value: "list", label: "On the page" },
          { value: "look", label: "Look" },
        ]}
      />
      {tab === "look" ? <LookPanel username={username} journeys={known} /> : <BlockList journeys={known} />}
    </>
  );
}

function GoLive({ username }: { username: string }) {
  const store = useEditorStore();
  const upToDate = useEditor(isUpToDate);
  const publishing = useEditor((state) => state.publishing);
  const saving = useEditor((state) => state.saving || (state.dirty && !state.problem));
  const everLive = useEditor((state) => state.published?.isLive === true);
  const blocked = useEditor((state) => state.problem?.code === "conflict");
  const status = upToDate ? "Everyone sees this" : saving ? "Saving…" : "Saved. Not live yet";
  return (
    <div className="flex items-center gap-3">
      <p role="status" className="text-muted-foreground max-nav:sr-only">
        {status}
      </p>
      <Button
        disabled={upToDate || publishing || blocked}
        onClick={async () => {
          if (await store.getState().publish()) {
            toast(everLive ? "Your changes are live." : "Your page is live.", { label: "See it", onClick: () => window.open(`/${username}`, "_blank", "noopener") });
          }
        }}
      >
        {upToDate ? "Live" : publishing ? "Putting it live…" : everLive ? "Put changes live" : "Put my page live"}
      </Button>
    </div>
  );
}

function SaveProblem() {
  const problem = useEditor((state) => state.problem);
  const retry = useEditor((state) => state.retry);
  if (!problem) return null;
  return (
    <div className="flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl bg-card px-4 py-3">
      <ErrorNote>{problem.message}</ErrorNote>
      {problem.code === "conflict" || problem.code === "journey_gone" ? (
        <Button size="sm" onClick={() => window.location.reload()}>
          Load the newest
        </Button>
      ) : problem.code === "name" ? null : (
        <Button size="sm" onClick={retry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Saves straight away when someone leaves, and warns if there wasn't time. */
function useSaveOnLeave() {
  const store = useEditorStore();
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      const { dirty, saving } = store.getState();
      if (dirty || saving) event.preventDefault();
    };
    const hide = () => {
      if (document.visibilityState === "hidden") void store.getState().flush();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("visibilitychange", hide);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("visibilitychange", hide);
      // Going to another screen inside Orbit doesn't unload the page.
      void store.getState().flush();
    };
  }, [store]);
}

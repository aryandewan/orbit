import { createStore, type StoreApi } from "zustand/vanilla";
import { publishPage, saveDraft } from "@/features/profiles/actions";
import type { PageContent } from "@/features/profiles/document";
import type { PageState } from "@/features/profiles/queries";
import { fail, type ActionResult } from "@/lib/result";
import type { Widget } from "@/features/widgets/schemas";
import * as edit from "./edits";

type Failure = Extract<ActionResult, { ok: false }>;
export type Panel = { name: "list" } | { name: "look" } | { name: "add" } | { name: "you" } | { name: "widget"; id: string };

export type EditorState = {
  content: PageContent;
  /** The revision the server has. Every save names it, so two tabs can't overwrite each other. */
  revision: number;
  published: PageState["published"];
  /** There are changes the server doesn't have yet. */
  dirty: boolean;
  saving: boolean;
  publishing: boolean;
  problem: Failure | null;
  panel: Panel;

  show: (panel: Panel) => void;
  change: (part: Partial<Omit<PageContent, "widgets">>) => void;
  setWidgets: (next: (widgets: Widget[]) => Widget[]) => void;
  setConfig: (id: string, config: Widget["config"]) => void;
  add: (widget: Widget) => void;
  duplicate: (id: string) => void;
  /** Returns a function that puts the block back where it was. */
  remove: (id: string) => () => void;
  /** Resolves when the server has everything, or has refused it. */
  flush: () => Promise<boolean>;
  publish: () => Promise<boolean>;
  retry: () => void;
};

const WAIT = 900;
const unreachable = () => fail("offline", "Orbit can’t be reached right now. Your changes are still here, so keep this open.");

/**
 * The editor's memory. Changes show at once and are saved a moment later, one
 * save at a time. Nothing here reaches visitors until `publish`.
 */
export function createEditorStore(page: PageState): StoreApi<EditorState> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | null = null;

  return createStore<EditorState>()((set, get) => {
    const changed = (content: PageContent) => {
      set({ content, dirty: true });
      clearTimeout(timer);
      // After a refusal, saving waits until someone decides what to do.
      if (!get().problem || get().problem?.code !== "conflict") timer = setTimeout(() => void flush(), WAIT);
    };

    const saveOnce = async () => {
      const { content, revision } = get();
      set({ saving: true });
      const result = await saveDraft(revision, content).catch(unreachable);
      if (result.ok) {
        // Something may have changed while this was on its way.
        set((now) => ({ saving: false, revision: result.data.revision, dirty: now.content !== content, problem: null }));
      } else set({ saving: false, problem: result });
    };

    const flush = async (): Promise<boolean> => {
      clearTimeout(timer);
      if (running) await running;
      while (get().dirty && get().problem?.code !== "conflict") {
        running = saveOnce();
        await running;
        running = null;
        if (get().problem) return false;
      }
      return !get().dirty;
    };

    return {
      content: page.content,
      revision: page.revision,
      published: page.published,
      dirty: false,
      saving: false,
      publishing: false,
      problem: null,
      panel: { name: "list" },

      show: (panel) => set({ panel }),
      change: (part) => changed({ ...get().content, ...part }),
      setWidgets: (next) => changed({ ...get().content, widgets: next(get().content.widgets) }),
      setConfig: (id, config) =>
        get().setWidgets((widgets) => widgets.map((widget) => (widget.id === id ? ({ ...widget, config } as Widget) : widget))),
      add: (widget) => {
        get().setWidgets((widgets) => [...widgets, widget]);
        set({ panel: { name: "widget", id: widget.id } });
      },
      duplicate: (id) => {
        const copy = crypto.randomUUID();
        get().setWidgets((widgets) => edit.duplicate(widgets, id, copy));
        set({ panel: { name: "widget", id: copy } });
      },
      remove: (id) => {
        const index = get().content.widgets.findIndex((widget) => widget.id === id);
        const gone = get().content.widgets[index];
        get().setWidgets((widgets) => widgets.filter((widget) => widget.id !== id));
        set({ panel: { name: "list" } });
        return () => gone && get().setWidgets((widgets) => edit.insertAt(widgets, gone, index));
      },
      flush,
      publish: async () => {
        if (get().publishing) return false;
        set({ publishing: true, problem: null });
        const saved = await flush();
        if (!saved) {
          set({ publishing: false });
          return false;
        }
        const { revision } = get();
        const result = await publishPage(revision).catch(unreachable);
        if (result.ok) set({ publishing: false, published: { isLive: true, revision, publishedAt: result.data.publishedAt } });
        else set({ publishing: false, problem: result, ...(result.code === "name" ? { panel: { name: "you" as const } } : {}) });
        return result.ok;
      },
      retry: () => {
        set({ problem: null });
        void flush();
      },
    };
  });
}

/** Visitors see exactly what the editor shows. */
export const isUpToDate = (state: Pick<EditorState, "dirty" | "published" | "revision">) =>
  !state.dirty && state.published?.isLive === true && state.published.revision === state.revision;

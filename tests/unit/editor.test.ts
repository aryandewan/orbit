import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { duplicate, insertAt, move, reorder } from "@/features/editor/edits";
import { createEditorStore, isUpToDate } from "@/features/editor/store";
import type { PageState } from "@/features/profiles/queries";
import { createWidget } from "@/features/widgets/registry";
import { MAX_WIDGETS } from "@/features/widgets/schemas";
import { fail, ok } from "@/lib/result";

const { saveDraft, publishPage } = vi.hoisted(() => ({ saveDraft: vi.fn(), publishPage: vi.fn() }));
vi.mock("@/features/profiles/actions", () => ({ saveDraft, publishPage }));

const words = (id: string) => createWidget({ type: "text" }, id);
const ids = (items: readonly { id: string }[]) => items.map((item) => item.id).join("");

describe("arranging blocks", () => {
  const list = [words("a"), words("b"), words("c")];

  it("moves one step and stops at the edges", () => {
    expect(ids(move(list, "b", -1))).toBe("bac");
    expect(ids(move(list, "b", 1))).toBe("acb");
    expect(ids(move(list, "a", -1))).toBe("abc");
    expect(ids(move(list, "c", 1))).toBe("abc");
    expect(ids(move(list, "missing", 1))).toBe("abc");
  });

  it("takes a new order and never loses a block the order forgot", () => {
    expect(ids(reorder(list, ["c", "a", "b"]))).toBe("cab");
    expect(ids(reorder(list, ["c"]))).toBe("cab");
  });

  it("copies next to the original, with its own settings and id", () => {
    const next = duplicate(list, "a", "x");
    expect(ids(next)).toBe("axbc");
    expect(next[1].config).toEqual(next[0].config);
    expect(next[1].config).not.toBe(next[0].config);
  });

  it("won't go over the limit or add the same block twice", () => {
    const full = Array.from({ length: MAX_WIDGETS }, (_, index) => words(String(index)));
    expect(duplicate(full, "0", "x")).toHaveLength(MAX_WIDGETS);
    expect(ids(insertAt(list, list[0], 2))).toBe("abc");
  });
});

describe("the editor's memory", () => {
  const page = (): PageState => ({
    content: { displayName: "Kavya", bio: "", avatarPath: null, appearance: { look: "plain", picture: null }, widgets: [words("a"), words("b")] },
    revision: 4,
    published: { isLive: true, revision: 4, publishedAt: "2026-12-01T00:00:00Z" },
  }) as PageState;

  beforeEach(() => {
    vi.useFakeTimers();
    let revision = 4;
    saveDraft.mockReset().mockImplementation(async () => ok({ revision: ++revision }));
    publishPage.mockReset().mockResolvedValue(ok({ publishedAt: "2026-12-30T00:00:00Z" }));
  });
  afterEach(() => vi.useRealTimers());

  it("saves once after a burst of typing, naming the revision it knows", async () => {
    const store = createEditorStore(page());
    for (const bio of ["R", "Ru", "Runs"]) store.getState().change({ bio });
    expect(saveDraft).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(2000);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    expect(saveDraft).toHaveBeenCalledWith(4, expect.objectContaining({ bio: "Runs" }));
    expect(store.getState()).toMatchObject({ revision: 5, dirty: false });
    expect(isUpToDate(store.getState())).toBe(false);
  });

  it("keeps what was typed while a save was on its way", async () => {
    let arrive: (value: unknown) => void = () => {};
    saveDraft.mockImplementationOnce(() => new Promise((resolve) => (arrive = resolve)));
    const store = createEditorStore(page());
    store.getState().change({ bio: "first" });
    const done = store.getState().flush();
    store.getState().change({ bio: "second" });
    arrive(ok({ revision: 5 }));
    expect(await done).toBe(true);
    expect(saveDraft).toHaveBeenLastCalledWith(5, expect.objectContaining({ bio: "second" }));
    expect(store.getState().dirty).toBe(false);
  });

  it("stops saving after a conflict instead of overwriting the other tab", async () => {
    saveDraft.mockResolvedValue(fail("conflict", "Changed elsewhere"));
    const store = createEditorStore(page());
    store.getState().change({ bio: "mine" });
    await vi.advanceTimersByTimeAsync(2000);
    store.getState().change({ bio: "mine again" });
    await vi.advanceTimersByTimeAsync(5000);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    expect(store.getState().content.bio).toBe("mine again");
    expect(await store.getState().publish()).toBe(false);
    expect(publishPage).not.toHaveBeenCalled();
  });

  it("keeps the changes when Orbit can't be reached, and saves on retry", async () => {
    saveDraft.mockRejectedValueOnce(new Error("offline"));
    const store = createEditorStore(page());
    store.getState().change({ bio: "kept" });
    expect(await store.getState().flush()).toBe(false);
    expect(store.getState()).toMatchObject({ dirty: true, problem: { code: "offline" } });
    store.getState().retry();
    await vi.advanceTimersByTimeAsync(0);
    expect(store.getState()).toMatchObject({ dirty: false, problem: null });
  });

  it("saves first, then publishes exactly that revision", async () => {
    const store = createEditorStore(page());
    store.getState().change({ bio: "live" });
    expect(await store.getState().publish()).toBe(true);
    expect(publishPage).toHaveBeenCalledWith(5);
    expect(isUpToDate(store.getState())).toBe(true);
  });

  it("opens the name field when the name is what's missing", async () => {
    publishPage.mockResolvedValue(fail("name", "Add your name first"));
    const store = createEditorStore(page());
    expect(await store.getState().publish()).toBe(false);
    expect(store.getState().panel).toEqual({ name: "you" });
  });

  it("puts a removed block back in its place", () => {
    const store = createEditorStore(page());
    const undo = store.getState().remove("a");
    expect(ids(store.getState().content.widgets)).toBe("b");
    undo();
    undo();
    expect(ids(store.getState().content.widgets)).toBe("ab");
  });
});

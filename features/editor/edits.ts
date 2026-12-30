import { MAX_WIDGETS, type Widget } from "@/features/widgets/schemas";

/** Moves one block a step up (-1) or down (1). At the edge nothing changes. */
export function move<T extends { id: string }>(items: readonly T[], id: string, step: -1 | 1): T[] {
  const from = items.findIndex((item) => item.id === id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= items.length) return [...items];
  const next = [...items];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** Applies a new order of ids. Anything the order doesn't mention stays last. */
export function reorder<T extends { id: string }>(items: readonly T[], ids: readonly string[]): T[] {
  const place = new Map(ids.map((id, index) => [id, index]));
  return [...items].sort((a, b) => (place.get(a.id) ?? items.length) - (place.get(b.id) ?? items.length));
}

export function insertAt(widgets: readonly Widget[], widget: Widget, index: number): Widget[] {
  if (widgets.some((item) => item.id === widget.id)) return [...widgets];
  return [...widgets.slice(0, index), widget, ...widgets.slice(index)];
}

export function duplicate(widgets: readonly Widget[], id: string, copyId: string): Widget[] {
  const index = widgets.findIndex((widget) => widget.id === id);
  if (index < 0 || widgets.length >= MAX_WIDGETS) return [...widgets];
  return insertAt(widgets, { ...structuredClone(widgets[index]), id: copyId }, index + 1);
}

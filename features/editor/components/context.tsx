"use client";

import { createContext, use } from "react";
import { useStore, type StoreApi } from "zustand";
import type { EditorState } from "../store";

export const EditorContext = createContext<StoreApi<EditorState> | null>(null);

export function useEditorStore(): StoreApi<EditorState> {
  const store = use(EditorContext);
  if (!store) throw new Error("useEditor needs an <Editor> around it");
  return store;
}

export const useEditor = <T,>(select: (state: EditorState) => T): T => useStore(useEditorStore(), select);

"use client";

import { z } from "zod";
import { createLocalStore, useLocalStore } from "./local-store";

export const COMPARE_MAX = 3;

const EMPTY: string[] = [];

export const compareStore = createLocalStore<string[]>("7h:compare:v1", EMPTY, (raw) => {
  const r = z.array(z.string()).max(COMPARE_MAX).safeParse(raw);
  return r.success ? r.data : EMPTY;
});

export function useCompare(): string[] {
  return useLocalStore(compareStore);
}

export const compare = {
  /** Returns false when the tray is already full. */
  toggle(id: string): boolean {
    const cur = compareStore.get();
    if (cur.includes(id)) {
      compareStore.set(cur.filter((x) => x !== id));
      return true;
    }
    if (cur.length >= COMPARE_MAX) return false;
    compareStore.set([...cur, id]);
    return true;
  },
  remove(id: string) {
    compareStore.set((cur) => cur.filter((x) => x !== id));
  },
  clear() {
    compareStore.set(EMPTY);
  },
};

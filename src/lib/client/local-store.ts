"use client";

import { useSyncExternalStore } from "react";

/**
 * Tiny persistent store on top of localStorage. Survives reloads, syncs
 * across tabs, and degrades to in-memory state when storage is blocked
 * (private mode, strict settings). Server render always sees `initial`.
 */
export interface LocalStore<T> {
  get(): T;
  set(next: T | ((prev: T) => T)): void;
  subscribe(fn: () => void): () => void;
  getServerSnapshot(): T;
}

export function createLocalStore<T>(key: string, initial: T, parse: (raw: unknown) => T): LocalStore<T> {
  let state: T = initial;
  let loaded = false;
  const listeners = new Set<() => void>();

  const load = () => {
    if (loaded || typeof window === "undefined") return;
    loaded = true;
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) state = parse(JSON.parse(raw));
    } catch {
      state = initial;
    }
  };

  const emit = () => listeners.forEach((l) => l());

  return {
    get() {
      load();
      return state;
    },
    set(next) {
      load();
      state = typeof next === "function" ? (next as (prev: T) => T)(state) : next;
      try {
        window.localStorage.setItem(key, JSON.stringify(state));
      } catch {
        // Storage unavailable: keep working in memory.
      }
      emit();
    },
    subscribe(fn) {
      listeners.add(fn);
      const onStorage = (e: StorageEvent) => {
        if (e.key !== key) return;
        try {
          state = e.newValue ? parse(JSON.parse(e.newValue)) : initial;
        } catch {
          state = initial;
        }
        emit();
      };
      window.addEventListener("storage", onStorage);
      return () => {
        listeners.delete(fn);
        window.removeEventListener("storage", onStorage);
      };
    },
    getServerSnapshot: () => initial,
  };
}

export function useLocalStore<T>(store: LocalStore<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.getServerSnapshot);
}

/** True after hydration; use to avoid flashing server-default counts. */
const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
}

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * The page's query string ("?size=250…"), or "" while rendering on the server
 * and during hydration. React then re-renders with the real value, without
 * suspending, unlike useSearchParams on a static page. Use the result as a
 * `key` to start a component from the URL once.
 */
export function useInitialSearch(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
}

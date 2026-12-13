"use client";

import { RefreshCw, WifiOff } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

function useOnline() {
  return useSyncExternalStore(
    (fn) => {
      window.addEventListener("online", fn);
      window.addEventListener("offline", fn);
      return () => {
        window.removeEventListener("online", fn);
        window.removeEventListener("offline", fn);
      };
    },
    () => navigator.onLine,
    () => true,
  );
}

/** Shared error boundary UI. Explains offline vs server problems in plain words. */
export function ErrorView({ reset, admin = false }: { reset: () => void; admin?: boolean }) {
  const online = useOnline();
  return (
    <div role="alert" className="container-page flex min-h-[50vh] flex-col items-start justify-center py-16">
      {!online && <WifiOff className="mb-4 size-8 text-hill-ink" aria-hidden />}
      <h1 className="text-h2">{online ? "Something went wrong" : "You're offline"}</h1>
      <p className="mt-3 max-w-lg text-ink-soft">
        {online
          ? admin
            ? "We couldn't load this page. Your saved data is safe. Try again in a moment."
            : "This page didn't load properly. Please try again. Your enquiry list is saved on this device."
          : "Check your internet connection. Your enquiry list is saved on this device and will be here when you're back."}
      </p>
      <Button className="mt-6" onClick={reset}>
        <RefreshCw className="size-4" aria-hidden /> Try again
      </Button>
    </div>
  );
}

"use client";

import { AnimatePresence, m } from "framer-motion";
import { CheckCircle2, Info, X, AlertTriangle } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface Toast {
  id: number;
  message: string;
  tone: "success" | "info" | "error";
  action?: ToastAction;
  duration: number;
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function toast(message: string, opts: { tone?: Toast["tone"]; action?: ToastAction; duration?: number } = {}) {
  const t: Toast = { id: nextId++, message, tone: opts.tone ?? "success", action: opts.action, duration: opts.duration ?? (opts.action ? 7000 : 4000) };
  toasts = [...toasts.slice(-2), t];
  emit();
  return t.id;
}

export function dismissToast(id: number) {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

const EMPTY: Toast[] = [];
function useToasts() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => toasts,
    () => EMPTY,
  );
}

function ToastItem({ t }: { t: Toast }) {
  useEffect(() => {
    const h = setTimeout(() => dismissToast(t.id), t.duration);
    return () => clearTimeout(h);
  }, [t.id, t.duration]);
  const Icon = t.tone === "error" ? AlertTriangle : t.tone === "info" ? Info : CheckCircle2;
  return (
    <m.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, transition: { duration: 0.15 } }}
      className="pointer-events-auto flex w-full items-center gap-3 rounded-card bg-ink px-4 py-3 text-sm text-paper shadow-soft sm:w-auto sm:min-w-80"
    >
      <Icon className={`size-5 shrink-0 ${t.tone === "error" ? "text-[#f0a08f]" : "text-hill"}`} aria-hidden />
      <p className="flex-1">{t.message}</p>
      {t.action && (
        <button
          type="button"
          onClick={() => {
            t.action?.onClick();
            dismissToast(t.id);
          }}
          className="rounded-control px-3 py-1 font-semibold text-hill underline-offset-2 hover:underline"
        >
          {t.action.label}
        </button>
      )}
      <button type="button" onClick={() => dismissToast(t.id)} className="rounded-full p-1 text-paper/70 hover:text-paper" aria-label="Dismiss">
        <X className="size-4" aria-hidden />
      </button>
    </m.div>
  );
}

export function Toaster() {
  const list = useToasts();
  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:items-end md:pb-4"
    >
      <AnimatePresence initial={false}>
        {list.map((t) => (
          <ToastItem key={t.id} t={t} />
        ))}
      </AnimatePresence>
    </div>
  );
}

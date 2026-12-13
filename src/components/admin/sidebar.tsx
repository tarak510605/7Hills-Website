"use client";

import {
  ExternalLink,
  FolderTree,
  Inbox,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  Package,
  Settings,
  Sun,
  Upload,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { Logo, LogoArt } from "@/components/brand/logo";
import { browserClient } from "@/lib/supabase/browser";

const NAV = [
  { href: "/admin", label: "Dashboard", Icon: LayoutDashboard, exact: true },
  { href: "/admin/enquiries", label: "Enquiries", Icon: Inbox, badge: true },
  { href: "/admin/products", label: "Products", Icon: Package, exact: true },
  { href: "/admin/products/prices", label: "Quick price edit", Icon: IndianRupee },
  { href: "/admin/products/import", label: "Import / export", Icon: Upload },
  { href: "/admin/categories", label: "Categories", Icon: FolderTree },
  { href: "/admin/settings", label: "Settings", Icon: Settings },
] as const;

const THEME_KEY = "7h:admin-theme";
const themeListeners = new Set<() => void>();
function useAdminTheme(): ["light" | "dark", () => void] {
  const theme = useSyncExternalStore(
    (fn) => {
      themeListeners.add(fn);
      return () => themeListeners.delete(fn);
    },
    () => (document.documentElement.dataset.adminTheme === "dark" ? "dark" : "light"),
    () => "light" as const,
  );
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.adminTheme = next;
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* ignore */
    }
    themeListeners.forEach((l) => l());
  };
  return [theme, toggle];
}

export function AdminSidebar({ unread }: { unread: number }) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  const [theme, toggleTheme] = useAdminTheme();
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }

  const active = (href: string, exact?: boolean) =>
    exact ? pathname === href || (href === "/admin/products" && /^\/admin\/products\/(new|[0-9a-f-]{36})/.test(pathname)) : pathname.startsWith(href);

  const signOut = async () => {
    await browserClient().auth.signOut();
    router.replace("/admin/login");
    router.refresh();
  };

  const nav = (
    <nav aria-label="Admin" className="flex flex-1 flex-col gap-1">
      {NAV.map(({ href, label, Icon, ...rest }) => {
        const isActive = active(href, "exact" in rest ? rest.exact : false);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className="flex h-11 items-center gap-3 rounded-control px-3 text-[0.95rem] font-medium text-ink-soft transition-colors hover:bg-paper-deep hover:text-ink aria-[current=page]:bg-forest aria-[current=page]:text-paper"
          >
            <Icon className="size-[1.15rem]" aria-hidden />
            <span className="flex-1">{label}</span>
            {"badge" in rest && unread > 0 && (
              <span className="rounded-full bg-hill px-2 text-xs font-bold leading-5 text-ink tnum">
                {unread}
                <span className="sr-only"> unread</span>
              </span>
            )}
          </Link>
        );
      })}
      <div className="mt-auto space-y-1 border-t border-line pt-3">
        <a href="/" target="_blank" className="flex h-10 items-center gap-3 rounded-control px-3 text-sm text-ink-soft hover:bg-paper-deep">
          <ExternalLink className="size-4" aria-hidden /> View website
        </a>
        <button type="button" onClick={toggleTheme} className="flex h-10 w-full items-center gap-3 rounded-control px-3 text-sm text-ink-soft hover:bg-paper-deep">
          {theme === "dark" ? <Sun className="size-4" aria-hidden /> : <Moon className="size-4" aria-hidden />}
          {theme === "dark" ? "Light mode" : "Dark mode"}
        </button>
        <button type="button" onClick={signOut} className="flex h-10 w-full items-center gap-3 rounded-control px-3 text-sm text-ink-soft hover:bg-paper-deep">
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </div>
    </nav>
  );

  return (
    <>
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-paper/95 px-4 backdrop-blur lg:hidden">
        <Link href="/admin">
          <Logo compact />
          <span className="sr-only">Admin home</span>
        </Link>
        <span className="font-display text-lg">Admin</span>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="admin-nav"
          className="relative inline-flex size-11 items-center justify-center rounded-full hover:bg-paper-deep"
        >
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          <span className="sr-only">Menu</span>
          {unread > 0 && !open && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-hill" aria-hidden />}
        </button>
      </div>
      {open && (
        <div id="admin-nav" className="fixed inset-x-0 bottom-0 top-14 z-30 flex flex-col overflow-y-auto bg-paper p-4 lg:hidden">
          {nav}
        </div>
      )}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col gap-6 border-r border-line bg-card/60 p-4 lg:flex">
        <Link href="/admin" className="flex items-center gap-3 px-2 pt-2">
          <LogoArt className="h-11 w-auto" weight={1.5} title="7 Hills Paper Products" />
          <span className="border-l border-line-strong pl-3 text-sm font-semibold text-ink-soft">Admin</span>
          <span className="sr-only">, dashboard</span>
        </Link>
        {nav}
      </aside>
    </>
  );
}

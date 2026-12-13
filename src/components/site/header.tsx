"use client";

import { AnimatePresence, m } from "framer-motion";
import { ChevronDown, ClipboardList, Menu, MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Logo } from "@/components/brand/logo";
import { useEnquiryList } from "@/lib/client/enquiry-list";
import { useHydrated } from "@/lib/client/local-store";
import { t } from "@/i18n";

/** The tools that help a buyer decide, grouped under one menu item. */
const HELP = [
  { href: "/cup-finder", label: t.nav.cupFinder, note: t.nav.cupFinderNote },
  { href: "/guide", label: t.nav.guide, note: t.nav.guideNote },
  { href: "/compare", label: t.nav.compare, note: t.nav.compareNote },
] as const;

type NavItem = { href: string; label: string } | { group: typeof HELP; label: string };

const NAV: NavItem[] = [
  { href: "/products", label: t.nav.products },
  { group: HELP, label: t.nav.helpChoose },
  { href: "/custom-printing", label: t.nav.customPrinting },
  { href: "/about", label: t.nav.about },
  { href: "/contact", label: t.nav.contact },
];

/** Desktop "Help me choose" disclosure: a button that shows three links with a short note each. */
function HelpMenu({ isActive, pathname }: { isActive: (href: string) => boolean; pathname: string }) {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const active = HELP.some((h) => isActive(h.href));

  // Close on navigation (state adjusted during render), Escape and clicks outside.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        wrap.current?.querySelector("button")?.focus();
      }
    };
    const onDown = (e: PointerEvent) => !wrap.current?.contains(e.target as Node) && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div
      ref={wrap}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls="help-menu"
        onClick={() => setOpen((o) => !o)}
        className={`relative inline-flex items-center gap-1 rounded-control px-3 py-2 text-[0.92rem] font-medium transition-colors hover:text-ink ${active ? "text-ink" : "text-ink-soft"}`}
      >
        {t.nav.helpChoose}
        <ChevronDown className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        {active && <span className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-hill" aria-hidden />}
      </button>
      {open && (
        <ul id="help-menu" className="absolute left-0 top-full z-50 mt-2 w-80 rounded-panel border border-line bg-card p-2 shadow-soft">
          {HELP.map((h) => (
            <li key={h.href}>
              <Link
                href={h.href}
                aria-current={isActive(h.href) ? "page" : undefined}
                className="block rounded-control px-3 py-2.5 hover:bg-paper-deep aria-[current=page]:bg-paper-deep"
              >
                <span className="block font-semibold text-ink">{h.label}</span>
                <span className="block text-sm text-ink-muted">{h.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function EnquiryCount({ className = "" }: { className?: string }) {
  const lines = useEnquiryList();
  const hydrated = useHydrated();
  const n = hydrated ? lines.length : 0;
  if (!n) return null;
  return (
    <span
      className={`inline-flex min-w-5 items-center justify-center rounded-full bg-hill px-1.5 text-[0.7rem] font-bold leading-5 text-ink tnum ${className}`}
    >
      {n}
      <span className="sr-only"> items</span>
    </span>
  );
}

export function Header({ whatsappHref }: { whatsappHref: string | null }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on navigation (state adjusted during render, no effect needed).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  // Lock page scroll while the menu is open.
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="no-print sticky top-0 z-40">
      {/* The frosted background sits on its own layer: a backdrop-filter on <header>
          itself would make it the containing block for the fixed mobile menu,
          collapsing that menu to zero height. */}
      <div
        aria-hidden
        className={`absolute inset-0 -z-10 transition-[background-color,box-shadow] duration-300 ${
          scrolled || open ? "bg-paper/90 shadow-[0_1px_0_var(--color-line)] backdrop-blur-md" : "bg-transparent"
        }`}
      />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 focus:z-50 focus:rounded-full focus:bg-forest focus:px-4 focus:py-2 focus:text-paper"
      >
        {t.nav.skipToContent}
      </a>
      <div className="container-page flex h-16 items-center justify-between gap-4 sm:h-[4.5rem]">
        <Link href="/" className="rounded-control">
          <Logo />
          <span className="sr-only">, home</span>
        </Link>

        <nav aria-label="Main" className="hidden lg:block">
          <ul className="flex items-center gap-1">
            {NAV.map((item) =>
              "group" in item ? (
                <li key={item.label}>
                  <HelpMenu isActive={isActive} pathname={pathname} />
                </li>
              ) : (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={isActive(item.href) ? "page" : undefined}
                    className="relative rounded-control px-3 py-2 text-[0.92rem] font-medium text-ink-soft transition-colors hover:text-ink aria-[current=page]:text-ink"
                  >
                    {item.label}
                    {isActive(item.href) && (
                      <span className="absolute inset-x-3 -bottom-0.5 h-[2px] rounded-full bg-hill" aria-hidden />
                    )}
                  </Link>
                </li>
              ),
            )}
          </ul>
        </nav>

        <div className="flex items-center gap-1.5">
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden size-11 items-center justify-center rounded-full text-forest transition-colors hover:bg-paper-deep sm:inline-flex"
              aria-label={`${t.cta.whatsapp} (opens WhatsApp)`}
            >
              <MessageCircle className="size-5" aria-hidden />
            </a>
          )}
          <Link
            href="/enquiry"
            className="inline-flex h-11 items-center gap-2 rounded-control border border-control/60 bg-card/70 pl-3.5 pr-3 text-sm font-semibold text-ink transition-colors hover:border-forest"
          >
            <ClipboardList className="size-[1.1rem]" aria-hidden />
            <span className="hidden sm:inline">{t.nav.enquiryList}</span>
            <span className="sm:hidden">List</span>
            <EnquiryCount />
          </Link>
          <button
            type="button"
            className="inline-flex size-11 items-center justify-center rounded-full text-ink hover:bg-paper-deep lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
            <span className="sr-only">{open ? t.nav.close : t.nav.menu}</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <m.nav
            id="mobile-menu"
            aria-label="Main"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto bg-paper lg:hidden"
          >
            <ul className="container-page flex flex-col py-6">
              {NAV.map((item, i) => (
                <m.li
                  key={item.label}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0, transition: { delay: 0.04 * i } }}
                  className="border-b border-line"
                >
                  {"group" in item ? (
                    <div className="py-4">
                      <p className="text-sm font-semibold text-ink-muted" id="mobile-help-label">
                        {item.label}
                      </p>
                      <ul aria-labelledby="mobile-help-label" className="mt-2 space-y-1">
                        {item.group.map((h) => (
                          <li key={h.href}>
                            <Link
                              href={h.href}
                              aria-current={isActive(h.href) ? "page" : undefined}
                              className="block py-2 aria-[current=page]:text-hill-ink"
                            >
                              <span className="block font-display text-xl text-ink">{h.label}</span>
                              <span className="block text-sm text-ink-muted">{h.note}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <Link
                      href={item.href}
                      aria-current={isActive(item.href) ? "page" : undefined}
                      className="flex items-center justify-between py-4 font-display text-2xl text-ink aria-[current=page]:text-hill-ink"
                    >
                      {item.label}
                    </Link>
                  )}
                </m.li>
              ))}
            </ul>
            {whatsappHref && (
              <div className="container-page pb-10">
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 items-center justify-center gap-2 rounded-control bg-forest font-semibold text-paper"
                >
                  <MessageCircle className="size-5" aria-hidden /> {t.cta.whatsapp}
                </a>
              </div>
            )}
          </m.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

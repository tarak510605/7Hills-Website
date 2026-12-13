"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useInitialSearch } from "@/lib/client/use-initial-search";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/field";
import {
  activeFilterCount,
  buildFacets,
  EMPTY_FILTERS,
  filterProducts,
  parseFilters,
  searchText,
  serializeFilters,
  SORT_LABEL,
  SORTS,
  toggleValue,
  type CatalogFilters,
  type FacetOption,
  type Facets,
  type SortKey,
} from "@/lib/domain/filter";
import { t } from "@/i18n";
import type { CatalogProduct } from "@/types/catalog";

type ListKey = Exclude<keyof CatalogFilters, "q" | "sort">;

const GROUPS: Array<{ key: ListKey; label: string }> = [
  { key: "category", label: "Type" },
  { key: "size", label: "Size" },
  { key: "temp", label: "Hot or cold" },
  { key: "usage", label: "Use" },
  { key: "gsm", label: "Paper weight (GSM)" },
  { key: "wall", label: "Wall" },
  { key: "material", label: "Material" },
  { key: "color", label: "Colour" },
  { key: "print", label: "Print" },
];

function FacetGroup<V extends string | number>({
  label,
  options,
  selected,
  onToggle,
  idPrefix,
}: {
  label: string;
  options: FacetOption<V>[];
  selected: readonly V[];
  onToggle: (v: V) => void;
  idPrefix: string;
}) {
  if (options.length < 2 && selected.length === 0) return null;
  return (
    <fieldset className="border-b border-line py-4 last:border-0">
      <legend className="mb-2.5 text-sm font-semibold text-ink">{label}</legend>
      <ul className="flex flex-wrap gap-1.5">
        {options.map((o) => {
          const checked = selected.includes(o.value);
          const id = `${idPrefix}-${label}-${o.value}`.replace(/[^a-zA-Z0-9-]/g, "");
          const disabled = !checked && o.count === 0;
          return (
            <li key={String(o.value)}>
              <input id={id} type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={() => onToggle(o.value)} />
              <label
                htmlFor={id}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-control border border-line-strong bg-card px-3 py-1.5 text-sm text-ink-soft transition-colors hover:border-forest peer-checked:border-forest peer-checked:bg-forest peer-checked:text-paper peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-hill peer-disabled:cursor-not-allowed peer-disabled:opacity-45"
              >
                {o.label}
                <span className="text-xs opacity-70 tnum">{o.count}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

function FacetPanel({
  facets,
  filters,
  onToggle,
  hide,
  idPrefix,
}: {
  facets: Facets;
  filters: CatalogFilters;
  onToggle: (key: ListKey, value: string | number) => void;
  hide: ListKey[];
  idPrefix: string;
}) {
  return (
    <div>
      {GROUPS.filter((g) => !hide.includes(g.key)).map((g) => (
        <FacetGroup
          key={g.key}
          idPrefix={idPrefix}
          label={g.label}
          options={facets[g.key] as FacetOption<string | number>[]}
          selected={filters[g.key] as Array<string | number>}
          onToggle={(v) => onToggle(g.key, v)}
        />
      ))}
    </div>
  );
}

interface BrowserProps {
  products: CatalogProduct[];
  /** Server-rendered cards keyed by product id (see renderCards). */
  cards: Record<string, ReactNode>;
  /** On a category page the category filter is locked and hidden. */
  fixedCategory?: string;
}

/**
 * Filters from a shared link (?size=250&wall=double…) are applied once the page
 * is on screen. useInitialSearch reads the URL without suspending, so the page
 * stays static and the grid renders once.
 */
export function CatalogBrowser(props: BrowserProps) {
  const search = useInitialSearch();
  return <CatalogBrowserView key={search} {...props} initial={search ? parseFilters(new URLSearchParams(search)) : EMPTY_FILTERS} />;
}

function CatalogBrowserView({ products, cards, fixedCategory, initial }: BrowserProps & { initial: CatalogFilters }) {
  const [filters, setFilters] = useState<CatalogFilters>(initial);
  const [sheetOpen, setSheetOpen] = useState(false);
  const sheetRef = useRef<HTMLDialogElement>(null);
  const deferredQ = useDeferredValue(filters.q);

  // Keep the URL shareable without adding history entries. Nothing to write
  // until the visitor changes a filter (the URL may not have been read yet).
  useEffect(() => {
    if (filters === initial) return;
    const qs = serializeFilters(filters).toString();
    const url = `${window.location.pathname}${qs ? `?${qs}` : ""}`;
    if (url !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(window.history.state, "", url);
  }, [filters, initial]);

  useEffect(() => {
    const d = sheetRef.current;
    if (!d) return;
    if (sheetOpen && !d.open) d.showModal();
    if (!sheetOpen && d.open) d.close();
  }, [sheetOpen]);

  const scoped = useMemo(
    () => (fixedCategory ? products.filter((p) => p.category.slug === fixedCategory) : products),
    [products, fixedCategory],
  );
  const index = useMemo(() => new Map(scoped.map((p) => [p.id, searchText(p)])), [scoped]);
  const effective = useMemo(() => ({ ...filters, q: deferredQ }), [filters, deferredQ]);
  const results = useMemo(() => filterProducts(scoped, effective, index), [scoped, effective, index]);
  const facets = useMemo(() => buildFacets(scoped, effective), [scoped, effective]);
  const count = activeFilterCount(filters);
  const hide: ListKey[] = fixedCategory ? ["category"] : [];

  const toggle = (key: ListKey, value: string | number) =>
    setFilters((f) => ({ ...f, [key]: toggleValue(f[key] as Array<string | number>, value) }));
  const reset = () => setFilters((f) => ({ ...EMPTY_FILTERS, sort: f.sort }));

  const activeChips: Array<{ key: ListKey; value: string | number; label: string }> = GROUPS.flatMap((g) =>
    (filters[g.key] as Array<string | number>).map((v) => ({
      key: g.key,
      value: v,
      label: (facets[g.key] as FacetOption<string | number>[]).find((o) => o.value === v)?.label ?? String(v),
    })),
  );

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[17rem_1fr] lg:gap-10">
      <aside aria-label="Filters" className="hidden lg:block">
        <div className="sticky top-24 max-h-[calc(100dvh-7rem)] overflow-y-auto pr-2">
          <div className="flex items-center justify-between pb-2">
            <h2 className="font-display text-xl">Filters</h2>
            {count > 0 && (
              <button type="button" onClick={reset} className="text-sm font-semibold text-forest underline-offset-4 hover:underline">
                {t.common.clearAll}
              </button>
            )}
          </div>
          <FacetPanel facets={facets} filters={filters} onToggle={toggle} hide={hide} idPrefix="d" />
        </div>
      </aside>

      <div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[1.1rem] -translate-y-1/2 text-ink-muted" aria-hidden />
            <label htmlFor="catalog-search" className="sr-only">
              Search products
            </label>
            <input
              id="catalog-search"
              type="search"
              value={filters.q}
              onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
              placeholder="Search: 150 ml, 210 GSM, ripple, tea…"
              className={`${controlClass} h-12 pl-10`}
              autoComplete="off"
            />
          </div>
          <div className="flex gap-2">
            <Button variant="outline" className="h-12 flex-1 lg:hidden" onClick={() => setSheetOpen(true)}>
              <SlidersHorizontal className="size-4" aria-hidden /> Filters {count > 0 && <span className="tnum">({count})</span>}
            </Button>
            <label htmlFor="catalog-sort" className="sr-only">
              Sort by
            </label>
            <select
              id="catalog-sort"
              value={filters.sort}
              onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value as SortKey }))}
              className={`${controlClass} h-12 w-auto flex-1 py-0 sm:flex-none`}
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {SORT_LABEL[s]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 flex min-h-8 flex-wrap items-center gap-2">
          <p className="mr-2 text-sm text-ink-muted tnum" aria-live="polite">
            {t.common.results(results.length)}
          </p>
          {activeChips.map((c) => (
            <button
              key={`${c.key}-${c.value}`}
              type="button"
              onClick={() => toggle(c.key, c.value)}
              className="inline-flex items-center gap-1 rounded-control bg-forest px-3 py-1 text-xs font-semibold text-paper hover:bg-forest-hover"
            >
              {c.label} <X className="size-3.5" aria-hidden />
              <span className="sr-only">(remove filter)</span>
            </button>
          ))}
        </div>

        {results.length ? (
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-3">
            {results.map((p, i) => (
              <li key={p.id} className={`h-full ${i > 3 ? "cv-card" : ""}`}>
                {cards[p.id]}
              </li>
            ))}
          </ul>
        ) : (
          <div className="mt-8 rounded-card border border-dashed border-line-strong bg-card/60 px-6 py-14 text-center">
            <p className="font-display text-2xl">No products match those filters</p>
            <p className="mx-auto mt-2 max-w-md text-ink-soft">
              Try removing a filter, or tell us what you need. We often make sizes and GSM that aren&apos;t listed.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button onClick={reset}>Clear filters</Button>
            </div>
          </div>
        )}
      </div>

      <dialog
        ref={sheetRef}
        aria-label="Filters"
        onClose={() => setSheetOpen(false)}
        onClick={(e) => e.target === e.currentTarget && setSheetOpen(false)}
        className="mb-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-panel bg-paper p-0 text-ink backdrop:bg-ink/50 lg:hidden"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-paper px-5 py-4">
          <h2 className="font-display text-xl">Filters</h2>
          <button type="button" onClick={() => setSheetOpen(false)} className="inline-flex size-10 items-center justify-center rounded-full hover:bg-paper-deep" aria-label="Close filters">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <div className="px-5">
          <FacetPanel facets={facets} filters={filters} onToggle={toggle} hide={hide} idPrefix="m" />
        </div>
        <div className="sticky bottom-0 flex gap-3 border-t border-line bg-paper px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <Button variant="outline" className="flex-1" onClick={reset}>
            {t.common.clearAll}
          </Button>
          <Button className="flex-[2]" onClick={() => setSheetOpen(false)}>
            Show {t.common.results(results.length)}
          </Button>
        </div>
      </dialog>
    </div>
  );
}

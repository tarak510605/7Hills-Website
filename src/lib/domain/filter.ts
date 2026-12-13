import {
  PRINT_TYPES,
  USAGE_TAGS,
  WALL_TYPES,
  type CatalogProduct,
  type PrintType,
  type UsageTag,
  type WallType,
} from "@/types/catalog";
import { mlToOz } from "./format";
import { PRINT_LABEL, USAGE_LABEL, WALL_LABEL } from "./specs";

export const SORTS = ["featured", "size-asc", "size-desc", "gsm-desc", "name"] as const;
export type SortKey = (typeof SORTS)[number];

export const SORT_LABEL: Record<SortKey, string> = {
  featured: "Featured",
  "size-asc": "Size: small to large",
  "size-desc": "Size: large to small",
  "gsm-desc": "GSM: heaviest first",
  name: "Name A–Z",
};

export type TempFilter = "hot" | "cold";

export interface CatalogFilters {
  q: string;
  category: string[];
  size: number[];
  gsm: number[];
  wall: WallType[];
  material: string[];
  color: string[];
  print: PrintType[];
  usage: UsageTag[];
  temp: TempFilter[];
  sort: SortKey;
}

export const EMPTY_FILTERS: CatalogFilters = {
  q: "",
  category: [],
  size: [],
  gsm: [],
  wall: [],
  material: [],
  color: [],
  print: [],
  usage: [],
  temp: [],
  sort: "featured",
};

export function activeFilterCount(f: CatalogFilters): number {
  return (
    f.category.length +
    f.size.length +
    f.gsm.length +
    f.wall.length +
    f.material.length +
    f.color.length +
    f.print.length +
    f.usage.length +
    f.temp.length +
    (f.q.trim() ? 1 : 0)
  );
}

/** Lower-cased text a product can be found by: name, numbers in ml/oz, GSM, tags… */
export function searchText(p: CatalogProduct): string {
  const parts: string[] = [p.name, p.category.name, p.material ?? "", p.color ?? "", p.short_description ?? ""];
  if (p.capacity_ml != null) {
    const oz = mlToOz(p.capacity_ml);
    parts.push(`${p.capacity_ml}ml`, `${p.capacity_ml} ml`, `${oz}oz`, `${oz} oz`);
  }
  if (p.gsm != null) parts.push(`${p.gsm}gsm`, `${p.gsm} gsm`);
  if (p.wall_type) parts.push(WALL_LABEL[p.wall_type]);
  parts.push(PRINT_LABEL[p.print_type]);
  for (const t of p.usage_tags) parts.push(USAGE_LABEL[t]);
  if (p.temperature === "hot" || p.temperature === "both") parts.push("hot");
  if (p.temperature === "cold" || p.temperature === "both") parts.push("cold");
  return parts.join(" ").toLowerCase();
}

function matchesQuery(p: CatalogProduct, q: string, index?: Map<string, string>): boolean {
  const tokens = q.toLowerCase().split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;
  const text = index?.get(p.id) ?? searchText(p);
  return tokens.every((t) => text.includes(t));
}

const any = <T,>(selected: readonly T[], test: (v: T) => boolean) => selected.length === 0 || selected.some(test);

export function matchesFilters(p: CatalogProduct, f: CatalogFilters, index?: Map<string, string>): boolean {
  return (
    any(f.category, (c) => p.category.slug === c) &&
    any(f.size, (s) => p.capacity_ml === s) &&
    any(f.gsm, (g) => p.gsm === g) &&
    any(f.wall, (w) => p.wall_type === w) &&
    any(f.material, (m) => (p.material ?? "").toLowerCase() === m.toLowerCase()) &&
    any(f.color, (c) => (p.color ?? "").toLowerCase() === c.toLowerCase()) &&
    any(f.print, (pt) => p.print_type === pt) &&
    any(f.usage, (u) => p.usage_tags.includes(u)) &&
    any(f.temp, (t) => p.temperature === t || p.temperature === "both") &&
    matchesQuery(p, f.q, index)
  );
}

function compare(sort: SortKey) {
  const size = (p: CatalogProduct) => p.capacity_ml ?? p.top_diameter_mm ?? Number.MAX_SAFE_INTEGER;
  return (a: CatalogProduct, b: CatalogProduct): number => {
    switch (sort) {
      case "size-asc":
        return size(a) - size(b) || a.name.localeCompare(b.name);
      case "size-desc":
        return size(b) - size(a) || a.name.localeCompare(b.name);
      case "gsm-desc":
        return (b.gsm ?? 0) - (a.gsm ?? 0) || a.name.localeCompare(b.name);
      case "name":
        return a.name.localeCompare(b.name);
      case "featured":
      default:
        return (
          Number(b.is_featured) - Number(a.is_featured) ||
          a.category.sort_order - b.category.sort_order ||
          a.sort_order - b.sort_order ||
          a.name.localeCompare(b.name)
        );
    }
  };
}

export function filterProducts(
  products: readonly CatalogProduct[],
  f: CatalogFilters,
  index?: Map<string, string>,
): CatalogProduct[] {
  return products.filter((p) => matchesFilters(p, f, index)).sort(compare(f.sort));
}

export interface FacetOption<V> {
  value: V;
  label: string;
  count: number;
}

export interface Facets {
  category: FacetOption<string>[];
  size: FacetOption<number>[];
  gsm: FacetOption<number>[];
  wall: FacetOption<WallType>[];
  material: FacetOption<string>[];
  color: FacetOption<string>[];
  print: FacetOption<PrintType>[];
  usage: FacetOption<UsageTag>[];
  temp: FacetOption<TempFilter>[];
}

/**
 * Facet counts are computed against products matching every OTHER filter,
 * so counts always tell the visitor what they would get by ticking a box.
 */
export function buildFacets(products: readonly CatalogProduct[], f: CatalogFilters): Facets {
  const without = <K extends keyof CatalogFilters>(k: K) =>
    products.filter((p) => matchesFilters(p, { ...f, [k]: EMPTY_FILTERS[k] }));

  const tally = <V,>(list: CatalogProduct[], pick: (p: CatalogProduct) => V[] | V | null) => {
    const m = new Map<V, number>();
    for (const p of list) {
      const v = pick(p);
      const vals = Array.isArray(v) ? v : v == null || v === "" ? [] : [v];
      for (const x of vals) m.set(x, (m.get(x) ?? 0) + 1);
    }
    return m;
  };

  const catList = without("category");
  const catCounts = tally(catList, (p) => p.category.slug);
  const cats = new Map(products.map((p) => [p.category.slug, p.category]));
  const sizeCounts = tally(without("size"), (p) => p.capacity_ml);
  const gsmCounts = tally(without("gsm"), (p) => p.gsm);
  const wallCounts = tally(without("wall"), (p) => p.wall_type);
  const matCounts = tally(without("material"), (p) => p.material);
  const colCounts = tally(without("color"), (p) => p.color);
  const printCounts = tally(without("print"), (p) => p.print_type);
  const usageCounts = tally(without("usage"), (p) => p.usage_tags);
  const tempList = without("temp");
  const hot = tempList.filter((p) => p.temperature === "hot" || p.temperature === "both").length;
  const cold = tempList.filter((p) => p.temperature === "cold" || p.temperature === "both").length;

  const allValues = <V,>(pick: (p: CatalogProduct) => V | null) =>
    [...new Set(products.map(pick).filter((v): v is V => v != null && v !== ""))];

  return {
    category: [...cats.values()]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => ({ value: c.slug, label: c.name, count: catCounts.get(c.slug) ?? 0 })),
    size: allValues((p) => p.capacity_ml)
      .sort((a, b) => a - b)
      .map((ml) => ({ value: ml, label: `${ml} ml (${mlToOz(ml)} oz)`, count: sizeCounts.get(ml) ?? 0 })),
    gsm: allValues((p) => p.gsm)
      .sort((a, b) => a - b)
      .map((g) => ({ value: g, label: `${g} GSM`, count: gsmCounts.get(g) ?? 0 })),
    wall: WALL_TYPES.filter((w) => products.some((p) => p.wall_type === w)).map((w) => ({
      value: w,
      label: WALL_LABEL[w],
      count: wallCounts.get(w) ?? 0,
    })),
    material: allValues((p) => p.material)
      .sort()
      .map((m) => ({ value: m, label: m, count: matCounts.get(m) ?? 0 })),
    color: allValues((p) => p.color)
      .sort()
      .map((c) => ({ value: c, label: c, count: colCounts.get(c) ?? 0 })),
    print: PRINT_TYPES.filter((t) => products.some((p) => p.print_type === t)).map((t) => ({
      value: t,
      label: PRINT_LABEL[t],
      count: printCounts.get(t) ?? 0,
    })),
    usage: USAGE_TAGS.filter((u) => products.some((p) => p.usage_tags.includes(u))).map((u) => ({
      value: u,
      label: USAGE_LABEL[u],
      count: usageCounts.get(u) ?? 0,
    })),
    temp: (
      [
        { value: "hot", label: "Hot", count: hot },
        { value: "cold", label: "Cold", count: cold },
      ] as const
    ).filter((o) => products.some((p) => p.temperature != null && (p.temperature === o.value || p.temperature === "both"))).map((o) => ({ ...o })),
  };
}

/* ── URL (de)serialisation ───────────────────────────────── */

const LIST_KEYS = ["category", "size", "gsm", "wall", "material", "color", "print", "usage", "temp"] as const;

export function parseFilters(params: URLSearchParams): CatalogFilters {
  const list = (k: string) =>
    (params.get(k) ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  const nums = (k: string) => list(k).map(Number).filter((n) => Number.isFinite(n) && n > 0);
  const oneOf = <T extends string>(k: string, allowed: readonly T[]) =>
    list(k).filter((v): v is T => (allowed as readonly string[]).includes(v));
  const sort = params.get("sort");
  return {
    q: (params.get("q") ?? "").slice(0, 80),
    category: list("category"),
    size: nums("size"),
    gsm: nums("gsm"),
    wall: oneOf("wall", WALL_TYPES),
    material: list("material"),
    color: list("color"),
    print: oneOf("print", PRINT_TYPES),
    usage: oneOf("usage", USAGE_TAGS),
    temp: oneOf("temp", ["hot", "cold"] as const),
    sort: (SORTS as readonly string[]).includes(sort ?? "") ? (sort as SortKey) : "featured",
  };
}

export function serializeFilters(f: CatalogFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (f.q.trim()) params.set("q", f.q.trim());
  for (const k of LIST_KEYS) {
    const v = f[k];
    if (v.length) params.set(k, v.join(","));
  }
  if (f.sort !== "featured") params.set("sort", f.sort);
  return params;
}

export function toggleValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

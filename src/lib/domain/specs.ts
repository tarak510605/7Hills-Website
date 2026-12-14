import type { CatalogProduct, Category, PrintType, Product, QtyUnit, Temperature, UsageTag, WallType } from "@/types/catalog";
import { formatCapacity, formatInt } from "./format";
import { QTY_UNIT_LABEL } from "./price";

export const WALL_LABEL: Record<WallType, string> = {
  single: "Single wall",
  double: "Double wall",
  ripple: "Ripple wall",
};

export const PRINT_LABEL: Record<PrintType, string> = {
  plain: "Plain",
  printed: "Printed (stock design)",
  custom: "Custom printed",
};

export const TEMP_LABEL: Record<Temperature, string> = {
  hot: "Hot drinks",
  cold: "Cold drinks",
  both: "Hot & cold",
};

export const USAGE_LABEL: Record<UsageTag, string> = {
  tea: "Tea",
  coffee: "Coffee",
  "cold-drinks": "Cold drinks",
  water: "Water",
  juice: "Juice",
  soup: "Soup",
  "ice-cream": "Ice cream",
  snacks: "Snacks",
  meals: "Meals",
  sweets: "Sweets",
};

/** Short chips shown on product cards, most decision-relevant first. */
export function specChips(p: Product): string[] {
  const chips: string[] = [];
  if (p.capacity_ml != null) chips.push(`${formatInt(p.capacity_ml)} ml`);
  if (p.capacity_ml == null && p.top_diameter_mm != null) chips.push(`${(p.top_diameter_mm / 25.4).toFixed(0)} inch`);
  if (p.gsm != null) chips.push(`${p.gsm} GSM`);
  if (p.wall_type) chips.push(WALL_LABEL[p.wall_type]);
  if (p.print_type !== "plain") chips.push(p.print_type === "custom" ? "Custom print" : "Printed");
  return chips;
}

export interface SpecRow {
  label: string;
  value: string;
}

/** Full spec table rows, skipping empty fields. Custom key–value specs come last. */
export function specRows(p: CatalogProduct): SpecRow[] {
  const rows: Array<SpecRow | null> = [
    { label: "Type", value: p.category.name },
    p.capacity_ml != null ? { label: "Capacity", value: formatCapacity(p.capacity_ml) ?? "" } : null,
    p.gsm != null ? { label: "Paper weight", value: `${p.gsm} GSM` } : null,
    p.wall_type ? { label: "Wall", value: WALL_LABEL[p.wall_type] } : null,
    p.material ? { label: "Material", value: p.material } : null,
    p.color ? { label: "Colour", value: p.color } : null,
    { label: "Print", value: PRINT_LABEL[p.print_type] },
    p.temperature ? { label: "Suitable for", value: TEMP_LABEL[p.temperature] } : null,
    p.usage_tags.length ? { label: "Typical use", value: p.usage_tags.map((t) => USAGE_LABEL[t]).join(", ") } : null,
    p.top_diameter_mm != null
      ? { label: p.category.kind === "plate" ? "Width (diameter)" : "Top width (diameter)", value: `${p.top_diameter_mm} mm` }
      : null,
    p.bottom_diameter_mm != null ? { label: "Base width (diameter)", value: `${p.bottom_diameter_mm} mm` } : null,
    p.height_mm != null ? { label: p.category.kind === "plate" ? "Depth" : "Height", value: `${p.height_mm} mm` } : null,
  ];
  const custom = p.specs
    .filter((s) => s.label.trim() && s.value.trim())
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((s) => ({ label: s.label, value: s.value }));
  return [...rows.filter((r): r is SpecRow => r !== null), ...custom];
}

/** Ordering facts for the product page. Quantities are in pieces only (no sleeves or cartons for now). */
export function packRows(p: Product): SpecRow[] {
  const rows: SpecRow[] = [];
  const moq = minimumOrderText(p);
  if (moq) rows.push({ label: "Minimum order", value: moq });
  if (p.lead_time) rows.push({ label: "Typical lead time", value: p.lead_time });
  return rows;
}

type MoqFields = Pick<Product, "moq" | "moq_unit" | "pieces_per_sleeve" | "sleeves_per_carton">;

/** The minimum order in pieces; converts one saved in sleeves or cartons when the pack sizes are known. */
export function moqInPieces(p: MoqFields): number | null {
  if (p.moq == null) return null;
  return quantityInPieces(p.moq, p.moq_unit, { ...p, kind: "cup" });
}

/** "5,000 pieces" (or the saved unit when it can't be converted). */
export function minimumOrderText(p: MoqFields): string | null {
  if (p.moq == null) return null;
  const pieces = moqInPieces(p);
  if (pieces != null) return `${formatInt(pieces)} ${pieces === 1 ? "piece" : "pieces"}`;
  const u = QTY_UNIT_LABEL[p.moq_unit];
  return `${formatInt(p.moq)} ${p.moq === 1 ? u.one : u.many}`;
}

/** Quantity a buyer starts from when adding a product: the minimum order, or 1,000 pieces. */
export function defaultOrderPieces(p: MoqFields): number {
  return moqInPieces(p) ?? 1000;
}

export function piecesPerCarton(p: Pick<Product, "pieces_per_sleeve" | "sleeves_per_carton">): number | null {
  return p.pieces_per_sleeve != null && p.sleeves_per_carton != null ? p.pieces_per_sleeve * p.sleeves_per_carton : null;
}

export type PackInfo = Pick<Product, "pieces_per_sleeve" | "sleeves_per_carton"> & { kind: Category["kind"] };

/** How many single cups or plates a quantity is, or null when the pack sizes aren't known. */
export function quantityInPieces(qty: number, unit: QtyUnit, p: PackInfo): number | null {
  if (!Number.isFinite(qty) || qty <= 0) return null;
  if (unit === "pieces") return qty;
  if (unit === "sleeves") return p.pieces_per_sleeve != null ? qty * p.pieces_per_sleeve : null;
  const perCarton = piecesPerCarton(p);
  return perCarton != null ? qty * perCarton : null;
}

export function productHref(p: Pick<CatalogProduct, "slug"> & { category: { slug: string } }): string {
  return `/products/${p.category.slug}/${p.slug}`;
}

export function productImageAlt(p: CatalogProduct): string {
  return p.images[0]?.alt || `${p.name}${p.capacity_ml ? `, ${p.capacity_ml} ml` : ""}`;
}

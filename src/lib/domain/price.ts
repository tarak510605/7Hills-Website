import type { PriceSlab, PriceUnit, Product, QtyUnit } from "@/types/catalog";
import { formatINR, formatInt, isValidMoney } from "./format";

export const PRICE_UNIT_LABEL: Record<PriceUnit, string> = {
  per_1000: "per 1,000 pcs",
  per_carton: "per carton",
  per_piece: "per piece",
};

export const QTY_UNIT_LABEL: Record<QtyUnit, { one: string; many: string; short: string }> = {
  pieces: { one: "piece", many: "pieces", short: "pcs" },
  sleeves: { one: "sleeve", many: "sleeves", short: "sleeves" },
  cartons: { one: "carton", many: "cartons", short: "cartons" },
};

export const TAX_NOTE = "excl. GST";

export interface SlabView {
  range: string;
  amount: string;
  unit: string;
}

export type PriceView =
  | { kind: "request"; label: string; note: string }
  | {
      kind: "price";
      prefix: "From" | null;
      amount: string;
      unit: string;
      tax: typeof TAX_NOTE;
      slabs: SlabView[];
    };

export interface PriceOptions {
  /** Global switch from Admin → Settings → Pricing. */
  hideAllPrices?: boolean;
}

type PriceFields = Pick<Product, "price_mode" | "price" | "price_unit" | "slabs">;

const REQUEST: PriceView = {
  kind: "request",
  label: "Price on request",
  note: "Prices depend on quantity. Add to your enquiry for a quote.",
};

/**
 * Decide what price block a product shows.
 * - "request" mode, a global hide, or a missing/invalid price → Price on request
 * - "show" → exact price; "from" → "From ₹…"
 * Slabs appear only when a price is visible, and only valid ones, sorted by quantity.
 */
export function getPriceView(p: PriceFields, opts: PriceOptions = {}): PriceView {
  if (opts.hideAllPrices || p.price_mode === "request" || !isValidMoney(p.price)) return REQUEST;
  return {
    kind: "price",
    prefix: p.price_mode === "from" ? "From" : null,
    amount: formatINR(p.price),
    unit: PRICE_UNIT_LABEL[p.price_unit],
    tax: TAX_NOTE,
    slabs: getSlabViews(p.slabs, p.price_unit),
  };
}

export function formatSlabRange(slab: Pick<PriceSlab, "min_qty" | "max_qty" | "qty_unit">): string {
  const u = QTY_UNIT_LABEL[slab.qty_unit].short;
  if (slab.max_qty == null) return `${formatInt(slab.min_qty)}+ ${u}`;
  if (slab.max_qty === slab.min_qty) return `${formatInt(slab.min_qty)} ${u}`;
  return `${formatInt(slab.min_qty)} – ${formatInt(slab.max_qty)} ${u}`;
}

export function getSlabViews(slabs: readonly PriceSlab[], unit: PriceUnit): SlabView[] {
  return slabs
    .filter((s) => isValidMoney(s.price) && s.min_qty >= 0 && (s.max_qty == null || s.max_qty >= s.min_qty))
    .sort((a, b) => a.min_qty - b.min_qty)
    .map((s) => ({ range: formatSlabRange(s), amount: formatINR(s.price), unit: PRICE_UNIT_LABEL[unit] }));
}

/** One-line text for WhatsApp, emails and compare tables. */
export function priceToText(view: PriceView): string {
  if (view.kind === "request") return view.label;
  return `${view.prefix ? `${view.prefix} ` : ""}${view.amount} ${view.unit} (${view.tax})`;
}

/** Structured data may only carry an offer when a concrete price is shown. */
export function offerPrice(p: PriceFields, opts: PriceOptions = {}): string | null {
  if (opts.hideAllPrices || p.price_mode === "request" || !isValidMoney(p.price)) return null;
  return p.price;
}

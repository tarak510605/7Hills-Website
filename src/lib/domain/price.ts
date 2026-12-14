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

/** Pack sizes, used to turn a per-carton price into a per-piece one. */
type PackFields = Partial<Pick<Product, "pieces_per_sleeve" | "sleeves_per_carton">>;
type PriceFields = Pick<Product, "price_mode" | "price" | "price_unit" | "slabs"> & PackFields;

/**
 * The price of one piece, as a decimal string rounded to the paisa ("0.41").
 * Prices saved per 1,000 or per carton are converted, so every price on the
 * site reads "per piece". Null when it can't be worked out (a per-carton price
 * without pack sizes).
 */
export function pricePerPiece(p: Pick<Product, "price" | "price_unit"> & PackFields): string | null {
  if (!isValidMoney(p.price)) return null;
  const per = p.price_unit === "per_piece" ? 1 : p.price_unit === "per_1000" ? 1000 : (p.pieces_per_sleeve ?? 0) * (p.sleeves_per_carton ?? 0);
  if (!per) return null;
  if (per === 1) return p.price.trim();
  // Work in paise (and round once) to avoid float drift: 185 per 1,000 → 0.185 → ₹0.19.
  const paise = Math.round(Number(((Number(p.price) * 100) / per).toFixed(6)));
  return (paise / 100).toFixed(2);
}

const REQUEST: PriceView = {
  kind: "request",
  label: "Price on request",
  note: "Prices depend on quantity. Add to your enquiry for a quote.",
};

/**
 * Decide what price block a product shows. Every price that's filled in is shown
 * exactly, per piece. A missing price, or the global hide switch, shows
 * "Price on request". (The saved price display mode is no longer used.)
 */
export function getPriceView(p: PriceFields, opts: PriceOptions = {}): PriceView {
  if (opts.hideAllPrices || !isValidMoney(p.price)) return REQUEST;
  const piece = pricePerPiece(p);
  return {
    kind: "price",
    prefix: null,
    // Per piece everywhere; a per-carton price without pack sizes is shown as entered.
    amount: formatINR(piece ?? p.price),
    unit: piece != null ? PRICE_UNIT_LABEL.per_piece : PRICE_UNIT_LABEL[p.price_unit],
    tax: TAX_NOTE,
    // Quantity slabs are written in sleeves/cartons; hidden while the site works in pieces only.
    slabs: [],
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
  if (opts.hideAllPrices || !isValidMoney(p.price)) return null;
  return pricePerPiece(p);
}

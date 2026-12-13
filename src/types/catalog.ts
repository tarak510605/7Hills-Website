/**
 * Shared catalog types. These mirror the Postgres schema in
 * supabase/migrations/0001_init.sql. Money is always a decimal string
 * (Postgres numeric), never a JS float.
 */

export const WALL_TYPES = ["single", "double", "ripple"] as const;
export type WallType = (typeof WALL_TYPES)[number];

export const PRICE_MODES = ["show", "from", "request"] as const;
export type PriceMode = (typeof PRICE_MODES)[number];

export const PRICE_UNITS = ["per_1000", "per_carton", "per_piece"] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

export const QTY_UNITS = ["pieces", "sleeves", "cartons"] as const;
export type QtyUnit = (typeof QTY_UNITS)[number];

export const TEMPERATURES = ["hot", "cold", "both"] as const;
export type Temperature = (typeof TEMPERATURES)[number];

export const PRINT_TYPES = ["plain", "printed", "custom"] as const;
export type PrintType = (typeof PRINT_TYPES)[number];

export const USAGE_TAGS = [
  "tea",
  "coffee",
  "cold-drinks",
  "water",
  "juice",
  "soup",
  "ice-cream",
  "snacks",
  "meals",
  "sweets",
] as const;
export type UsageTag = (typeof USAGE_TAGS)[number];

/** Decimal string such as "1250.50". Never parse to float for arithmetic. */
export type Money = string;

export interface Category {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  /** Which placeholder illustration to draw when a product has no photo. */
  kind: "cup" | "plate" | "plastic-cup" | "other";
  sort_order: number;
}

export interface ProductImage {
  id: string;
  path: string;
  url: string;
  alt: string;
  width: number | null;
  height: number | null;
  sort_order: number;
}

export interface CustomSpec {
  id?: string;
  label: string;
  value: string;
  sort_order: number;
}

export interface PriceSlab {
  id?: string;
  min_qty: number;
  max_qty: number | null;
  qty_unit: QtyUnit;
  price: Money;
  sort_order: number;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category_id: string;
  short_description: string | null;
  description: string | null;

  capacity_ml: number | null;
  gsm: number | null;
  wall_type: WallType | null;
  material: string | null;
  color: string | null;
  print_type: PrintType;
  temperature: Temperature | null;
  usage_tags: UsageTag[];

  top_diameter_mm: number | null;
  bottom_diameter_mm: number | null;
  height_mm: number | null;

  pieces_per_sleeve: number | null;
  sleeves_per_carton: number | null;
  moq: number | null;
  moq_unit: QtyUnit;
  lead_time: string | null;

  price_mode: PriceMode;
  price: Money | null;
  price_unit: PriceUnit;

  is_published: boolean;
  is_sample: boolean;
  is_featured: boolean;
  sort_order: number;

  seo_title: string | null;
  seo_description: string | null;

  created_at: string;
  updated_at: string;

  images: ProductImage[];
  specs: CustomSpec[];
  slabs: PriceSlab[];
}

/** Product joined with its category, as used by public pages. */
export interface CatalogProduct extends Product {
  category: Category;
}

export interface Catalog {
  categories: Category[];
  products: CatalogProduct[];
}

import { z } from "zod";
import { publicImageUrl } from "@/lib/env";
import {
  PRICE_MODES,
  PRICE_UNITS,
  PRINT_TYPES,
  QTY_UNITS,
  TEMPERATURES,
  USAGE_TAGS,
  WALL_TYPES,
  type CatalogProduct,
  type Category,
  type Product,
  type UsageTag,
} from "@/types/catalog";

/**
 * Supabase returns untyped JSON. Every row passes through these schemas so
 * the rest of the app works with strict types, and a bad row is skipped
 * instead of crashing a page.
 */

const num = z.union([z.number(), z.string().regex(/^-?\d+(\.\d+)?$/).transform(Number)]);
const money = z.union([z.string(), z.number().transform((n) => n.toString())]);
const textOrNull = z.string().nullable().optional().transform((v) => v ?? null);

/** Product select list. Money columns are cast to text so precision is never lost. */
export const PRODUCT_COLUMNS = [
  "id",
  "slug",
  "name",
  "category_id",
  "short_description",
  "description",
  "capacity_ml",
  "gsm",
  "wall_type",
  "material",
  "color",
  "print_type",
  "temperature",
  "usage_tags",
  "top_diameter_mm",
  "bottom_diameter_mm",
  "height_mm",
  "pieces_per_sleeve",
  "sleeves_per_carton",
  "moq",
  "moq_unit",
  "lead_time",
  "price_mode",
  "price::text",
  "price_unit",
  "is_published",
  "is_sample",
  "is_featured",
  "sort_order",
  "seo_title",
  "seo_description",
  "created_at",
  "updated_at",
].join(",");

export const PRODUCT_SELECT = `${PRODUCT_COLUMNS},
  images:product_images(id,path,alt,width,height,sort_order),
  specs:product_specs(id,label,value,sort_order),
  slabs:price_slabs(id,min_qty,max_qty,qty_unit,price::text,sort_order)`;

export const categoryRow = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  description: textOrNull,
  kind: z.enum(["cup", "plate", "plastic-cup", "other"]).catch("other"),
  sort_order: z.number().catch(0),
});

const imageRow = z.object({
  id: z.string(),
  path: z.string(),
  alt: z.string().catch(""),
  width: num.nullable().catch(null),
  height: num.nullable().catch(null),
  sort_order: z.number().catch(0),
});

const specRow = z.object({ id: z.string().optional(), label: z.string(), value: z.string(), sort_order: z.number().catch(0) });

const slabRow = z.object({
  id: z.string().optional(),
  min_qty: z.number(),
  max_qty: z.number().nullable(),
  qty_unit: z.enum(QTY_UNITS),
  price: money,
  sort_order: z.number().catch(0),
});

export const productRow = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string(),
  category_id: z.string(),
  short_description: textOrNull,
  description: textOrNull,
  capacity_ml: num.nullable(),
  gsm: num.nullable(),
  wall_type: z.enum(WALL_TYPES).nullable(),
  material: textOrNull,
  color: textOrNull,
  print_type: z.enum(PRINT_TYPES),
  temperature: z.enum(TEMPERATURES).nullable(),
  usage_tags: z
    .array(z.string())
    .catch([])
    .transform((tags) => tags.filter((t): t is UsageTag => (USAGE_TAGS as readonly string[]).includes(t))),
  top_diameter_mm: num.nullable(),
  bottom_diameter_mm: num.nullable(),
  height_mm: num.nullable(),
  pieces_per_sleeve: num.nullable(),
  sleeves_per_carton: num.nullable(),
  moq: num.nullable(),
  moq_unit: z.enum(QTY_UNITS),
  lead_time: textOrNull,
  price_mode: z.enum(PRICE_MODES),
  price: money.nullable(),
  price_unit: z.enum(PRICE_UNITS),
  is_published: z.boolean(),
  is_sample: z.boolean(),
  is_featured: z.boolean(),
  sort_order: z.number(),
  seo_title: textOrNull,
  seo_description: textOrNull,
  created_at: z.string(),
  updated_at: z.string(),
  images: z.array(imageRow).catch([]),
  specs: z.array(specRow).catch([]),
  slabs: z.array(slabRow).catch([]),
});

export function toCategory(raw: unknown): Category | null {
  const r = categoryRow.safeParse(raw);
  return r.success ? r.data : null;
}

export function toProduct(raw: unknown): Product | null {
  const r = productRow.safeParse(raw);
  if (!r.success) {
    if (process.env.NODE_ENV !== "production") console.warn("Skipping invalid product row", r.error.issues[0]);
    return null;
  }
  const p = r.data;
  return {
    ...p,
    images: p.images
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({ ...i, url: publicImageUrl(i.path) })),
    specs: p.specs.sort((a, b) => a.sort_order - b.sort_order),
    slabs: p.slabs.sort((a, b) => a.min_qty - b.min_qty),
  };
}

export function withCategory(products: Product[], categories: Category[]): CatalogProduct[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  return products.flatMap((p) => {
    const category = byId.get(p.category_id);
    return category ? [{ ...p, category }] : [];
  });
}

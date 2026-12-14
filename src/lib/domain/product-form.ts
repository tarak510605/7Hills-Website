import { publicImageUrl } from "@/lib/env";
import type { PricingSettings } from "@/lib/settings/schema";
import type { CatalogProduct, Category, Product } from "@/types/catalog";
import { isValidMoney } from "./format";
import { pricePerPiece } from "./price";
import { moqInPieces } from "./specs";
import type { ProductFormValues } from "./product-schema";

/**
 * Database product → editor form values. The editor works in pieces only, so a
 * price saved per 1,000 or per carton, and a minimum order in sleeves or
 * cartons, are converted here (when the pack sizes allow it). Saving then
 * stores them per piece.
 */
export function productToForm(p: Product): ProductFormValues {
  const piecePrice = pricePerPiece(p);
  const moqPieces = moqInPieces(p);
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    category_id: p.category_id,
    short_description: p.short_description ?? "",
    description: p.description ?? "",
    capacity_ml: p.capacity_ml,
    gsm: p.gsm,
    wall_type: p.wall_type,
    material: p.material ?? "",
    color: p.color ?? "",
    print_type: p.print_type,
    temperature: p.temperature,
    usage_tags: p.usage_tags,
    top_diameter_mm: p.top_diameter_mm,
    bottom_diameter_mm: p.bottom_diameter_mm,
    height_mm: p.height_mm,
    pieces_per_sleeve: p.pieces_per_sleeve,
    sleeves_per_carton: p.sleeves_per_carton,
    moq: moqPieces ?? p.moq,
    moq_unit: moqPieces != null ? "pieces" : p.moq_unit,
    lead_time: p.lead_time ?? "",
    price_mode: p.price_mode,
    price: piecePrice ?? p.price,
    price_unit: piecePrice != null ? "per_piece" : p.price_unit,
    slabs: p.slabs.map((s) => ({ min_qty: s.min_qty, max_qty: s.max_qty, qty_unit: s.qty_unit, price: s.price })),
    specs: p.specs.map((s) => ({ label: s.label, value: s.value })),
    images: p.images.map((i) => ({ id: i.id, path: i.path, alt: i.alt, width: i.width, height: i.height })),
    is_published: p.is_published,
    is_sample: p.is_sample,
    is_featured: p.is_featured,
    seo_title: p.seo_title ?? "",
    seo_description: p.seo_description ?? "",
  };
}

export function emptyProductForm(id: string, categoryId: string, pricing: PricingSettings): ProductFormValues {
  return {
    id,
    name: "",
    slug: "",
    category_id: categoryId,
    short_description: "",
    description: "",
    capacity_ml: null,
    gsm: null,
    wall_type: null,
    material: "",
    color: "",
    print_type: "plain",
    temperature: null,
    usage_tags: [],
    top_diameter_mm: null,
    bottom_diameter_mm: null,
    height_mm: null,
    pieces_per_sleeve: null,
    sleeves_per_carton: null,
    moq: null,
    moq_unit: "pieces",
    lead_time: "",
    price_mode: pricing.default_price_mode,
    price: null,
    price_unit: "per_piece",
    slabs: [],
    specs: [],
    images: [],
    is_published: false,
    is_sample: false,
    is_featured: false,
    seo_title: "",
    seo_description: "",
  };
}

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null);

/** Possibly-incomplete form values → a product the public page component can render. */
export function formToPreview(v: Partial<ProductFormValues>, category: Category): CatalogProduct {
  const now = new Date().toISOString();
  return {
    id: v.id ?? "preview",
    slug: v.slug || "preview",
    name: v.name?.trim() || "Untitled product",
    category_id: category.id,
    category,
    short_description: str(v.short_description),
    description: str(v.description),
    capacity_ml: num(v.capacity_ml),
    gsm: num(v.gsm),
    wall_type: v.wall_type ?? null,
    material: str(v.material),
    color: str(v.color),
    print_type: v.print_type ?? "plain",
    temperature: v.temperature ?? null,
    usage_tags: v.usage_tags ?? [],
    top_diameter_mm: num(v.top_diameter_mm),
    bottom_diameter_mm: num(v.bottom_diameter_mm),
    height_mm: num(v.height_mm),
    pieces_per_sleeve: num(v.pieces_per_sleeve),
    sleeves_per_carton: num(v.sleeves_per_carton),
    moq: num(v.moq),
    moq_unit: v.moq_unit ?? "pieces",
    lead_time: str(v.lead_time),
    price_mode: v.price_mode ?? "request",
    price: typeof v.price === "string" && isValidMoney(v.price) ? v.price : null,
    price_unit: v.price_unit ?? "per_piece",
    is_published: Boolean(v.is_published),
    is_sample: Boolean(v.is_sample),
    is_featured: Boolean(v.is_featured),
    sort_order: 0,
    seo_title: str(v.seo_title),
    seo_description: str(v.seo_description),
    created_at: now,
    updated_at: now,
    images: (v.images ?? []).map((i, idx) => ({ ...i, url: publicImageUrl(i.path), sort_order: idx })),
    specs: (v.specs ?? []).filter((s) => s.label && s.value).map((s, i) => ({ ...s, sort_order: i })),
    slabs: (v.slabs ?? [])
      .filter((s) => typeof s.price === "string" && isValidMoney(s.price) && Number.isFinite(s.min_qty))
      .map((s, i) => ({ ...s, sort_order: i })),
  };
}

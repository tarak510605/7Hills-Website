import type { CatalogProduct, Category } from "@/types/catalog";

export const cups: Category = { id: "c1", slug: "paper-cups", name: "Paper cups", description: null, kind: "cup", sort_order: 1 };
export const plates: Category = { id: "c2", slug: "paper-plates", name: "Paper plates", description: null, kind: "plate", sort_order: 2 };
export const plastic: Category = { id: "c3", slug: "plastic-cups", name: "Plastic cups", description: null, kind: "plastic-cup", sort_order: 3 };

let n = 0;
export function product(overrides: Partial<CatalogProduct> = {}): CatalogProduct {
  n += 1;
  const category = overrides.category ?? cups;
  return {
    id: `p${n}`,
    slug: `product-${n}`,
    name: `Product ${n}`,
    category_id: category.id,
    category,
    short_description: null,
    description: null,
    capacity_ml: 150,
    gsm: 210,
    wall_type: "single",
    material: "PE-coated paperboard",
    color: "White",
    print_type: "plain",
    temperature: "hot",
    usage_tags: ["tea"],
    top_diameter_mm: 70,
    bottom_diameter_mm: 50,
    height_mm: 70,
    pieces_per_sleeve: 50,
    sleeves_per_carton: 40,
    moq: 1,
    moq_unit: "cartons",
    lead_time: null,
    price_mode: "show",
    price: "410",
    price_unit: "per_1000",
    is_published: true,
    is_sample: false,
    is_featured: false,
    sort_order: n,
    seo_title: null,
    seo_description: null,
    created_at: "2026-01-01T00:00:00Z",
    updated_at: "2026-01-01T00:00:00Z",
    images: [],
    specs: [],
    slabs: [],
    ...overrides,
  };
}

import { requireOwner } from "@/lib/admin/auth";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { adminCategories, adminProducts } from "@/lib/admin/queries";
import { IMPORT_FIELDS, type ImportColumn } from "@/lib/domain/product-schema";
import type { PriceMode, PriceUnit } from "@/types/catalog";

const HEADERS = IMPORT_FIELDS.map((f) => f.header);

/** Values as the owner would type them; the importer reads these back. */
const PRICE_UNIT_TEXT: Record<PriceUnit, string> = { per_1000: "1000 pieces", per_piece: "piece", per_carton: "carton" };
const PRICE_MODE_TEXT: Record<PriceMode, string> = { show: "exact", from: "from", request: "on request" };

/**
 * Exports all products in the same columns the importer accepts, with friendly
 * headings and values. ?template=1 gives a template with one example row.
 */
export async function GET(req: Request) {
  const { supabase } = await requireOwner();
  const template = new URL(req.url).searchParams.get("template") === "1";
  if (template) {
    const example: Record<ImportColumn, string | number> = {
      name: "150 ml Coffee Cup",
      category: "Paper cups",
      capacity_ml: 150,
      gsm: 210,
      wall_type: "single",
      color: "White",
      print_type: "plain",
      temperature: "hot",
      usage_tags: "coffee, tea",
      top_diameter_mm: 70,
      bottom_diameter_mm: 50,
      height_mm: 70,
      pieces_per_sleeve: 50,
      sleeves_per_carton: 40,
      moq: 1,
      moq_unit: "cartons",
      price: "410",
      price_unit: "1000 pieces",
      price_mode: "",
      is_published: "no",
      slug: "",
    };
    return csvResponse("7hills-products-template.csv", toCsv(HEADERS, [IMPORT_FIELDS.map((f) => example[f.key])]));
  }
  const [products, categories] = await Promise.all([adminProducts(supabase), adminCategories(supabase)]);
  const catName = new Map(categories.map((c) => [c.id, c.name]));
  const rows = products.map((p) =>
    IMPORT_FIELDS.map(({ key }) => {
      switch (key) {
        case "category":
          return catName.get(p.category_id) ?? "";
        case "usage_tags":
          return p.usage_tags.join(", ");
        case "price_unit":
          return PRICE_UNIT_TEXT[p.price_unit];
        case "price_mode":
          return PRICE_MODE_TEXT[p.price_mode];
        case "is_published":
          return p.is_published ? "yes" : "no";
        default:
          return p[key];
      }
    }),
  );
  const date = new Date().toISOString().slice(0, 10);
  return csvResponse(`7hills-products-${date}.csv`, toCsv(HEADERS, rows));
}

import { requireOwner } from "@/lib/admin/auth";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { adminCategories, adminProducts } from "@/lib/admin/queries";
import { IMPORT_FIELDS, type ImportColumn } from "@/lib/domain/product-schema";
import { pricePerPiece } from "@/lib/domain/price";
import { moqInPieces } from "@/lib/domain/specs";

const HEADERS = IMPORT_FIELDS.map((f) => f.header);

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
      temperature: "hot",
      usage_tags: "coffee, tea",
      top_diameter_mm: 70,
      bottom_diameter_mm: 50,
      height_mm: 70,
      moq: 2000,
      price: "0.41",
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
        case "price":
          // Per piece (prices saved per 1,000 or per carton are converted).
          return pricePerPiece(p) ?? p.price;
        case "moq":
          return moqInPieces(p) ?? p.moq;
        default:
          return p[key];
      }
    }),
  );
  const date = new Date().toISOString().slice(0, 10);
  return csvResponse(`7hills-products-${date}.csv`, toCsv(HEADERS, rows));
}

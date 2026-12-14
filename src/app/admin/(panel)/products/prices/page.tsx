import { PriceTable } from "@/components/admin/price-table";
import { AdminHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/admin/auth";
import { adminCategories, adminProducts } from "@/lib/admin/queries";
import { pricePerPiece } from "@/lib/domain/price";

export const metadata = { title: "Quick price edit" };

export default async function PricesPage() {
  const { supabase } = await requireOwner();
  const [products, categories] = await Promise.all([adminProducts(supabase), adminCategories(supabase)]);
  const cat = new Map(categories.map((c) => [c.id, c.name]));
  return (
    <>
      <AdminHeader title="Quick price edit" lead="Change many prices at once. Edited rows are highlighted; nothing is saved until you press Save." />
      <PriceTable
        rows={products.map((p) => {
          // Shown and saved per piece (prices saved per 1,000 or per carton are converted).
          const piece = pricePerPiece(p);
          return {
            id: p.id,
            name: p.name,
            category: cat.get(p.category_id) ?? "",
            is_sample: p.is_sample,
            price_mode: p.price_mode,
            price: piece ?? p.price,
            price_unit: piece != null ? ("per_piece" as const) : p.price_unit,
          };
        })}
      />
    </>
  );
}

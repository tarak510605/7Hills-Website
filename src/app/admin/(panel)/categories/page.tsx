import { CategoryManager } from "@/components/admin/category-manager";
import { AdminHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/admin/auth";
import { adminCategories, adminProducts } from "@/lib/admin/queries";

export const metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const { supabase } = await requireOwner();
  const [categories, products] = await Promise.all([adminCategories(supabase), adminProducts(supabase)]);
  const counts: Record<string, number> = {};
  for (const p of products) counts[p.category_id] = (counts[p.category_id] ?? 0) + 1;
  return (
    <>
      <AdminHeader title="Categories" lead="The main groups on your website, like Paper cups or Paper plates." />
      <CategoryManager categories={categories} counts={counts} />
    </>
  );
}

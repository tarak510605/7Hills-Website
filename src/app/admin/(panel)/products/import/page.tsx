import { Importer } from "@/components/admin/importer";
import { AdminHeader } from "@/components/admin/ui";
import { requireOwner } from "@/lib/admin/auth";
import { adminCategories, adminProducts } from "@/lib/admin/queries";

export const metadata = { title: "Import / export" };

export default async function ImportPage() {
  const { supabase } = await requireOwner();
  const [categories, products, deleted] = await Promise.all([adminCategories(supabase), adminProducts(supabase), adminProducts(supabase, { deleted: true })]);
  return (
    <>
      <AdminHeader title="Import / export" lead="Add or update many products at once from a spreadsheet. Photos are added in the product editor." />
      <Importer categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} existingSlugs={[...products, ...deleted].map((p) => p.slug)} />
    </>
  );
}

import { Plus } from "lucide-react";
import { ProductList } from "@/components/admin/product-list";
import { AdminHeader } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requireOwner } from "@/lib/admin/auth";
import { adminCategories, adminProducts } from "@/lib/admin/queries";

export const metadata = { title: "Products" };

export default async function ProductsAdminPage({ searchParams }: PageProps<"/admin/products">) {
  const { supabase } = await requireOwner();
  const sp = await searchParams;
  const [products, deleted, categories] = await Promise.all([adminProducts(supabase), adminProducts(supabase, { deleted: true }), adminCategories(supabase)]);
  const filter = typeof sp.filter === "string" ? sp.filter : "all";
  return (
    <>
      <AdminHeader
        title="Products"
        lead="Drag to change the order on the website. Hidden products are saved but not shown to visitors."
        actions={
          <ButtonLink href="/admin/products/new">
            <Plus className="size-4" aria-hidden /> Add product
          </ButtonLink>
        }
      />
      <ProductList initial={products} deleted={deleted} categories={categories} initialFilter={filter} />
    </>
  );
}

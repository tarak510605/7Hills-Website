import { notFound } from "next/navigation";
import { ProductEditor } from "@/components/admin/product-editor";
import { requireOwner } from "@/lib/admin/auth";
import { adminCategories, adminProduct, adminProducts, adminSettings } from "@/lib/admin/queries";
import { emptyProductForm, productToForm } from "@/lib/domain/product-form";

export const metadata = { title: "Edit product" };

const BASE_MATERIALS = ["PE-coated paperboard", "Double PE-coated paperboard", "PLA-coated paperboard", "Paperboard", "PP (polypropylene)", "PET"];
const BASE_COLORS = ["White", "Kraft brown", "Black", "Silver", "Clear"];

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  const isNew = id === "new";
  const [categories, all, { pub }] = await Promise.all([adminCategories(supabase), adminProducts(supabase), adminSettings(supabase)]);
  const product = isNew ? null : await adminProduct(supabase, id);
  if (!isNew && !product) notFound();

  if (!categories.length) {
    return (
      <p className="rounded-card border border-dashed border-line-strong p-8 text-center">
        Create a category first, under <a className="font-semibold text-forest underline" href="/admin/categories">Categories</a>.
      </p>
    );
  }

  const initial = product ? productToForm(product) : emptyProductForm(crypto.randomUUID(), categories[0]!.id, pub.pricing);
  const uniq = (xs: Array<string | null>) => [...new Set(xs.filter((x): x is string => Boolean(x)))].sort();
  return (
    <ProductEditor
      key={initial.id}
      initial={initial}
      categories={categories}
      isNew={isNew}
      hideAllPrices={pub.pricing.hide_all_prices}
      suggestions={{ materials: uniq([...BASE_MATERIALS, ...all.map((p) => p.material)]), colors: uniq([...BASE_COLORS, ...all.map((p) => p.color)]) }}
    />
  );
}

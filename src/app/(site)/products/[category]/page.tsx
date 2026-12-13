import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CatalogBrowser } from "@/components/catalog/catalog-browser";
import { renderCards } from "@/components/product/product-card";
import { PageHeader } from "@/components/site/breadcrumbs";
import { getCatalog, getCategory, getPublicSettings } from "@/lib/data/catalog";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  const { categories } = await getCatalog();
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[category]">): Promise<Metadata> {
  const { category } = await params;
  const c = await getCategory(category);
  if (!c) return {};
  return {
    title: `${c.name}: sizes, GSM & bulk pricing`,
    description: c.description ?? `Browse ${c.name.toLowerCase()} from 7 Hills Paper Products and request a bulk quote.`,
    alternates: { canonical: `/products/${c.slug}` },
  };
}

export default async function CategoryPage({ params }: PageProps<"/products/[category]">) {
  const { category } = await params;
  const [c, { products }, settings] = await Promise.all([getCategory(category), getCatalog(), getPublicSettings()]);
  if (!c) notFound();
  const cards = renderCards(products, settings.pricing.hide_all_prices);
  return (
    <>
      <PageHeader
        crumbs={[
          { name: "Products", href: "/products" },
          { name: c.name, href: `/products/${c.slug}` },
        ]}
        eyebrow="Catalogue"
        title={c.name}
        lead={c.description ?? undefined}
      />
      <div className="container-page">
        <CatalogBrowser products={products} fixedCategory={c.slug} cards={cards} />
      </div>
    </>
  );
}

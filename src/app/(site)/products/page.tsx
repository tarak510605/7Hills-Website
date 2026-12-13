import type { Metadata } from "next";
import { CatalogBrowser } from "@/components/catalog/catalog-browser";
import { renderCards } from "@/components/product/product-card";
import { PageHeader } from "@/components/site/breadcrumbs";
import { getCatalog, getPublicSettings } from "@/lib/data/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "All products: paper cups, paper plates & plastic cups",
  description:
    "Browse paper cups by size, GSM and wall type, plus paper plates and plastic cups. Filter instantly, compare specs and add items to your enquiry list.",
  alternates: { canonical: "/products" },
};

export default async function ProductsPage() {
  const [{ products }, settings] = await Promise.all([getCatalog(), getPublicSettings()]);
  const cards = renderCards(products, settings.pricing.hide_all_prices);
  return (
    <>
      <PageHeader
        crumbs={[{ name: "Products", href: "/products" }]}
        eyebrow="Catalogue"
        title="All products"
        lead="Filter by size, GSM, wall type and use. Add what you need to your enquiry list and we'll send you a quote."
      />
      <div className="container-page">
        <CatalogBrowser products={products} cards={cards} />
      </div>
    </>
  );
}

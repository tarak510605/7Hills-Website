import type { Metadata } from "next";
import { CupFinder } from "@/components/finder/cup-finder";
import { renderCards } from "@/components/product/product-card";
import { PageHeader } from "@/components/site/breadcrumbs";
import { getCatalog, getPublicSettings } from "@/lib/data/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Cup Finder: which paper cup do I need?",
  description: "Tell us what you serve, how much and whether it's hot or cold. We'll recommend the right cup size, GSM and wall type, and explain why.",
  alternates: { canonical: "/cup-finder" },
};

export default async function CupFinderPage() {
  const [{ products }, settings] = await Promise.all([getCatalog(), getPublicSettings()]);
  const cards = renderCards(products, settings.pricing.hide_all_prices);
  return (
    <>
      <PageHeader
        crumbs={[{ name: "Cup Finder", href: "/cup-finder" }]}
        eyebrow="Cup Finder"
        title="Find the right cup in three questions"
        lead="No jargon. Tell us what you serve and we'll explain which size, GSM and wall type suits it."
      />
      <CupFinder products={products} cards={cards} />
    </>
  );
}

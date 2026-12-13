import type { Metadata } from "next";
import { CompareView } from "@/components/compare/compare-view";
import { PageHeader } from "@/components/site/breadcrumbs";
import { getCatalog, getPublicSettings } from "@/lib/data/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Compare products",
  description: "Compare up to three cups or plates side by side: capacity, GSM, wall type, dimensions, packing and price.",
  alternates: { canonical: "/compare" },
  robots: { index: false, follow: true },
};

export default async function ComparePage() {
  const [{ products }, settings] = await Promise.all([getCatalog(), getPublicSettings()]);
  return (
    <>
      <PageHeader crumbs={[{ name: "Compare", href: "/compare" }]} eyebrow="Compare" title="Side by side" lead="Specs that differ are highlighted, so the choice is easy." />
      <CompareView products={products} hideAllPrices={settings.pricing.hide_all_prices} />
    </>
  );
}

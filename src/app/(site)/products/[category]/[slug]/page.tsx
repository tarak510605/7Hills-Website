import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductDetailView } from "@/components/product/product-detail";
import { getCatalog, getProduct, getPublicSettings, relatedProducts } from "@/lib/data/catalog";
import { formatCapacity } from "@/lib/domain/format";
import { productHref } from "@/lib/domain/specs";
import { waLink } from "@/lib/domain/whatsapp";
import { SITE_URL } from "@/lib/env";
import { JsonLd, productJsonLd } from "@/lib/seo/jsonld";

export const revalidate = 3600;
export const dynamicParams = true;

export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.map((p) => ({ category: p.category.slug, slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/products/[category]/[slug]">): Promise<Metadata> {
  const { category, slug } = await params;
  const p = await getProduct(category, slug);
  if (!p) return {};
  const auto = [
    p.short_description,
    [formatCapacity(p.capacity_ml), p.gsm ? `${p.gsm} GSM` : null].filter(Boolean).join(", "),
    "Bulk supply. Request a quote from 7 Hills Paper Products.",
  ]
    .filter(Boolean)
    .join(" ");
  return {
    title: p.seo_title || p.name,
    description: (p.seo_description || auto).slice(0, 170),
    alternates: { canonical: productHref(p) },
    openGraph: { type: "website", url: `${SITE_URL}${productHref(p)}`, images: p.images[0] ? [{ url: p.images[0].url, alt: p.images[0].alt }] : undefined },
  };
}

export default async function ProductPage({ params }: PageProps<"/products/[category]/[slug]">) {
  const { category, slug } = await params;
  const [p, { products }, settings] = await Promise.all([getProduct(category, slug), getCatalog(), getPublicSettings()]);
  if (!p) notFound();
  const wa = settings.company.whatsapp
    ? waLink(settings.company.whatsapp, `Hello 7 Hills, I have a question about ${p.name}: ${SITE_URL}${productHref(p)}`)
    : null;

  return (
    <>
      <ProductDetailView product={p} related={relatedProducts(products, p)} hideAllPrices={settings.pricing.hide_all_prices} whatsappHref={wa} />
      <JsonLd data={productJsonLd(p, settings)} />
    </>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { PrintButton } from "@/components/product/print-button";
import { SpecDiagram } from "@/components/product/spec-diagram";
import { SpecTable } from "@/components/product/product-detail";
import { fullAddress } from "@/components/site/footer";
import { getCatalog, getProduct, getPublicSettings } from "@/lib/data/catalog";
import { formatDateIST } from "@/lib/domain/format";
import { getPriceView, priceToText } from "@/lib/domain/price";
import { packRows, productHref, specRows } from "@/lib/domain/specs";
import { SITE_URL } from "@/lib/env";

export const revalidate = 3600;

export async function generateStaticParams() {
  const { products } = await getCatalog();
  return products.map((p) => ({ category: p.category.slug, slug: p.slug }));
}

export async function generateMetadata({ params }: PageProps<"/spec-sheet/[category]/[slug]">): Promise<Metadata> {
  const { category, slug } = await params;
  const p = await getProduct(category, slug);
  return { title: p ? `Spec sheet: ${p.name}` : "Spec sheet", robots: { index: false } };
}

/** A4 printable spec sheet. Visitors use "Print" → "Save as PDF" to download it. */
export default async function SpecSheetPage({ params }: PageProps<"/spec-sheet/[category]/[slug]">) {
  const { category, slug } = await params;
  const [p, settings] = await Promise.all([getProduct(category, slug), getPublicSettings()]);
  if (!p) notFound();
  const c = settings.company;
  const price = priceToText(getPriceView(p, { hideAllPrices: settings.pricing.hide_all_prices }));
  const contact = [c.phone, c.email, fullAddress(c)].filter(Boolean).join(" · ");

  return (
    <div className="mx-auto max-w-[210mm] bg-white px-[12mm] py-[12mm] text-ink print:p-0">
      <div className="no-print mb-6 flex justify-end">
        <PrintButton />
      </div>
      <header className="flex items-start justify-between border-b-2 border-forest pb-4">
        <Logo />
        <div className="text-right text-xs text-ink-muted">
          <p>Product specification</p>
          <p className="tnum">{formatDateIST(new Date().toISOString())}</p>
        </div>
      </header>

      <div className="mt-6 grid grid-cols-[1.2fr_1fr] gap-8">
        <div>
          <p className="eyebrow">{p.category.name}</p>
          <h1 className="mt-1 text-3xl font-medium">{p.name}</h1>
          {p.short_description && <p className="mt-2 text-sm text-ink-soft">{p.short_description}</p>}
          <h2 className="mt-6 text-sm font-bold uppercase tracking-wider text-ink-muted">Specifications</h2>
          <SpecTable rows={specRows(p)} caption="Specifications" />
          {packRows(p).length > 0 && (
            <>
              <h2 className="mt-6 text-sm font-bold uppercase tracking-wider text-ink-muted">Packing &amp; ordering</h2>
              <SpecTable rows={packRows(p)} caption="Packing" />
            </>
          )}
          <h2 className="mt-6 text-sm font-bold uppercase tracking-wider text-ink-muted">Price</h2>
          <p className="mt-2 text-sm font-semibold tnum">{price}</p>
          <p className="text-xs text-ink-muted">Indicative. Final price confirmed in your quote.</p>
        </div>
        <div>{p.category.kind !== "other" && <SpecDiagram product={p} />}</div>
      </div>

      <footer className="mt-10 border-t border-line pt-4 text-xs text-ink-muted">
        <p className="font-semibold text-ink">{c.name}</p>
        {contact && <p className="mt-1">{contact}</p>}
        <p className="mt-1">
          {SITE_URL}
          {productHref(p)}
        </p>
      </footer>
    </div>
  );
}

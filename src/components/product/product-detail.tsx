import { Info } from "lucide-react";
import { Breadcrumbs } from "@/components/site/breadcrumbs";
import { Chip, SampleBadge } from "@/components/ui/misc";
import { packRows, productHref, specChips, specRows } from "@/lib/domain/specs";
import type { CatalogProduct } from "@/types/catalog";
import { AddToEnquiry } from "./add-to-enquiry";
import { ProductGallery } from "./gallery";
import { PriceBlock } from "./price-block";
import { ProductActions } from "./product-actions";
import { ProductCard } from "./product-card";
import { SpecDiagram } from "./spec-diagram";

export function SpecTable({ rows, caption }: { rows: Array<{ label: string; value: string }>; caption: string }) {
  return (
    <table className="w-full text-[0.95rem]">
      <caption className="sr-only">{caption}</caption>
      <tbody>
        {rows.map((r) => (
          <tr key={r.label} className="border-b border-line last:border-0">
            <th scope="row" className="w-2/5 py-3 pr-4 text-left font-medium text-ink-muted">
              {r.label}
            </th>
            <td className="py-3 font-semibold text-ink">{r.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The product page body. Kept free of server-only code so the admin editor
 * can render it as a live preview with unsaved form values.
 */
export function ProductDetailView({
  product,
  related,
  hideAllPrices,
  whatsappHref,
  preview = false,
}: {
  product: CatalogProduct;
  related: CatalogProduct[];
  hideAllPrices: boolean;
  whatsappHref: string | null;
  preview?: boolean;
}) {
  const p = product;
  const specs = specRows(p);
  const pack = packRows(p);
  const href = productHref(p);
  const showDiagram = p.category.kind !== "other" && (p.top_diameter_mm != null || p.capacity_ml != null);

  return (
    <article className="container-page pt-8 sm:pt-12">
      {!preview && (
        <Breadcrumbs
          items={[
            { name: "Products", href: "/products" },
            { name: p.category.name, href: `/products/${p.category.slug}` },
            { name: p.name, href },
          ]}
        />
      )}

      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <ProductGallery product={p} />

        <div className="flex flex-col gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="eyebrow">{p.category.name}</p>
              {p.is_sample && <SampleBadge />}
            </div>
            <h1 className="mt-3 text-h1 text-ink">{p.name}</h1>
            {p.short_description && <p className="mt-4 text-lead text-ink-soft">{p.short_description}</p>}
            <ul className="mt-5 flex flex-wrap gap-1.5" aria-label="Key specs">
              {specChips(p).map((c) => (
                <li key={c}>
                  <Chip>{c}</Chip>
                </li>
              ))}
            </ul>
          </div>

          <PriceBlock product={p} hideAll={hideAllPrices} />

          <div className="no-print rounded-card border border-line bg-card p-5">
            <AddToEnquiry product={{ ...p, imageUrl: p.images[0]?.url ?? null }} stickyOnMobile />
          </div>

          {pack.length > 0 && (
            <section aria-labelledby="pack-title">
              <h2 id="pack-title" className="font-display text-xl">
                Packing &amp; ordering
              </h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 tnum sm:grid-cols-3">
                {pack.map((r) => (
                  <div key={r.label} className="rounded-card bg-paper-deep/60 px-4 py-3">
                    <dt className="text-xs text-ink-muted">{r.label}</dt>
                    <dd className="mt-0.5 font-semibold text-ink">{r.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          <ProductActions productId={p.id} specSheetHref={`/spec-sheet/${p.category.slug}/${p.slug}`} whatsappHref={whatsappHref} />
        </div>
      </div>

      <div className="cv-auto mt-16 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <section aria-labelledby="spec-title">
          <h2 id="spec-title" className="text-h3">
            Specifications
          </h2>
          <div className="mt-4 rounded-card border border-line bg-card px-5 py-2">
            <SpecTable rows={specs} caption={`${p.name} specifications`} />
          </div>
          {p.description && (
            <div className="prose-paper mt-8 whitespace-pre-line">
              <p>{p.description}</p>
            </div>
          )}
          <p className="mt-6 flex gap-2 text-sm text-ink-muted">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
            Need a different size, GSM or print? Mention it in your enquiry notes. Many variations are possible on request.
          </p>
        </section>
        {showDiagram && (
          <section aria-labelledby="diagram-title">
            <h2 id="diagram-title" className="text-h3">
              Dimensions
            </h2>
            <SpecDiagram product={p} className="mt-4" />
          </section>
        )}
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="cv-auto no-print mt-20">
          <h2 id="related-title" className="text-h2">
            You may also need
          </h2>
          <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {related.map((r) => (
              <li key={r.id}>
                <ProductCard product={r} hideAllPrices={hideAllPrices} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

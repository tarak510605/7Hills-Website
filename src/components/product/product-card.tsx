import Link from "next/link";
import type { ReactNode } from "react";
import { SampleBadge } from "@/components/ui/misc";
import { EMPTY_FILTERS, filterProducts } from "@/lib/domain/filter";
import { formatInt } from "@/lib/domain/format";
import { PRINT_LABEL, productHref, WALL_LABEL } from "@/lib/domain/specs";
import type { CatalogProduct } from "@/types/catalog";
import { CardActions } from "./card-actions";
import { PriceLine } from "./price-block";
import { ProductImage } from "./product-image";

/** The three numbers a buyer compares first, laid out like a carton label. */
type SpecCell = { label: string; value: string; /** Shorter label and value for narrow cards (two per row on phones). */ short?: { label: string; value: string } };

function specLabel(p: CatalogProduct): SpecCell[] {
  const rows: SpecCell[] = [];
  if (p.capacity_ml != null) rows.push({ label: "Capacity", value: `${formatInt(p.capacity_ml)} ml` });
  else if (p.top_diameter_mm != null) rows.push({ label: "Diameter", value: `${Math.round(p.top_diameter_mm / 25.4)} in` });
  rows.push(
    p.gsm != null
      ? { label: "Board", value: `${p.gsm} GSM`, short: { label: "GSM", value: String(p.gsm) } }
      : { label: "Board", value: p.material ?? "–" },
  );
  rows.push({
    label: p.wall_type ? "Wall" : "Print",
    value: p.wall_type ? WALL_LABEL[p.wall_type].replace(" wall", "") : PRINT_LABEL[p.print_type].replace(" (stock design)", ""),
  });
  return rows.slice(0, 3);
}

/**
 * Product card. Server-rendered (no hooks), so the illustration and markup
 * never re-render in the browser; only <CardActions> hydrates.
 */
export function ProductCard({ product, hideAllPrices, priority = false }: { product: CatalogProduct; hideAllPrices: boolean; priority?: boolean }) {
  const href = productHref(product);
  return (
    // @container: the card adapts to its own width (two per row on phones, wider elsewhere).
    <article className="paper-card @container flex h-full flex-col overflow-hidden" data-interactive>
      <Link href={href} className="relative block" tabIndex={-1} aria-hidden="true">
        <ProductImage product={product} priority={priority} />
      </Link>
      {(product.is_sample || product.is_featured) && (
        <div className="absolute left-3 top-3 flex gap-1.5">
          {product.is_sample && <SampleBadge />}
          {product.is_featured && <span className="rounded-control bg-hill px-2 py-0.5 text-xs font-semibold text-ink">Popular</span>}
        </div>
      )}
      <div className="flex flex-1 flex-col p-3 @[15rem]:p-4">
        <p className="text-xs text-ink-muted @[15rem]:text-sm">{product.category.name}</p>
        <h3 className="mt-0.5 text-base font-bold leading-snug text-ink @[15rem]:text-lg">
          <Link
            href={href}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none [&:focus-visible]:after:rounded-card [&:focus-visible]:after:outline-3 [&:focus-visible]:after:outline-forest"
          >
            {product.name}
          </Link>
        </h3>
        <dl className="mt-3 grid grid-cols-3 border-y border-line text-xs tnum @[15rem]:text-sm">
          {specLabel(product).map(({ label, value, short }, i) => (
            <div key={label} className={`min-w-0 py-2 ${i ? "border-l border-line pl-1.5 @[15rem]:pl-2.5" : ""}`}>
              <dt className="truncate text-[0.68rem] text-ink-muted @[15rem]:text-xs">
                {short ? (
                  <>
                    <span className="@[15rem]:hidden">{short.label}</span>
                    <span className="hidden @[15rem]:inline">{label}</span>
                  </>
                ) : (
                  label
                )}
              </dt>
              <dd className="truncate font-semibold text-ink">
                {short ? (
                  <>
                    <span className="@[15rem]:hidden">{short.value}</span>
                    <span className="hidden @[15rem]:inline">{value}</span>
                  </>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-3 flex-1">
          <PriceLine product={product} hideAll={hideAllPrices} />
        </div>
        <CardActions product={product} hideAllPrices={hideAllPrices} />
      </div>
    </article>
  );
}

/** Pre-render cards on the server so client lists (filters, Cup Finder) only show/hide/reorder them. */
export function renderCards(products: readonly CatalogProduct[], hideAllPrices: boolean): Record<string, ReactNode> {
  // Load the images of the cards that appear first (the default sort) eagerly.
  const first = new Set(filterProducts(products, EMPTY_FILTERS).slice(0, 3).map((p) => p.id));
  return Object.fromEntries(products.map((p) => [p.id, <ProductCard key={p.id} product={p} hideAllPrices={hideAllPrices} priority={first.has(p.id)} />]));
}

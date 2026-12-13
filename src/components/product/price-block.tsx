import { getPriceView } from "@/lib/domain/price";
import type { Product } from "@/types/catalog";

type PriceProduct = Pick<Product, "price_mode" | "price" | "price_unit" | "slabs">;

/** Compact price line for cards. */
export function PriceLine({ product, hideAll }: { product: PriceProduct; hideAll: boolean }) {
  const v = getPriceView(product, { hideAllPrices: hideAll });
  if (v.kind === "request") return <p className="text-sm font-semibold text-ink-soft">{v.label}</p>;
  return (
    <p className="text-sm text-ink-soft tnum">
      {v.prefix && <span className="mr-1">{v.prefix}</span>}
      <span className="text-base font-bold text-ink">{v.amount}</span> <span>{v.unit}</span>
      <span className="ml-1 text-xs text-ink-muted">({v.tax})</span>
    </p>
  );
}

/** Full price block for the product page, with optional quantity slabs. */
export function PriceBlock({ product, hideAll }: { product: PriceProduct; hideAll: boolean }) {
  const v = getPriceView(product, { hideAllPrices: hideAll });
  if (v.kind === "request") {
    return (
      <div className="rounded-card border border-line bg-paper-deep/50 p-5">
        <p className="font-display text-2xl text-ink">{v.label}</p>
        <p className="mt-1 text-sm text-ink-soft">{v.note}</p>
      </div>
    );
  }
  return (
    <div className="rounded-card border border-line bg-card p-5">
      <p className="flex flex-wrap items-baseline gap-x-2 tnum">
        {v.prefix && <span className="text-sm font-semibold uppercase tracking-wider text-ink-muted">{v.prefix}</span>}
        <span className="font-display text-4xl font-semibold text-ink">{v.amount}</span>
        <span className="text-ink-soft">{v.unit}</span>
      </p>
      <p className="mt-1 text-sm text-ink-muted">
        {v.tax}. Indicative; your final price is confirmed in the quote.
      </p>
      {v.slabs.length > 0 && (
        <table className="mt-4 w-full text-sm">
          <caption className="sr-only">Indicative price by order quantity</caption>
          <thead>
            <tr className="border-b border-line text-left text-ink-muted">
              <th scope="col" className="py-2 font-semibold">Order quantity</th>
              <th scope="col" className="py-2 text-right font-semibold">Price {v.unit}</th>
            </tr>
          </thead>
          <tbody>
            {v.slabs.map((s) => (
              <tr key={s.range} className="border-b border-line/60 last:border-0">
                <td className="py-2 text-ink-soft">{s.range}</td>
                <td className="py-2 text-right font-semibold text-ink">{s.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

"use client";

import { ArrowRight, Columns3, Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addProductToList } from "@/components/product/add-to-enquiry";
import { ProductImage } from "@/components/product/product-image";
import { Button, ButtonLink } from "@/components/ui/button";
import { COMPARE_MAX, compare, useCompare } from "@/lib/client/compare";
import { useHydrated } from "@/lib/client/local-store";
import { formatCapacity, formatInt } from "@/lib/domain/format";
import { getPriceView, priceToText, QTY_UNIT_LABEL } from "@/lib/domain/price";
import { piecesPerCarton, PRINT_LABEL, productHref, TEMP_LABEL, USAGE_LABEL, WALL_LABEL } from "@/lib/domain/specs";
import type { CatalogProduct } from "@/types/catalog";

type Row = { label: string; get: (p: CatalogProduct) => string };

export function CompareView({ products, hideAllPrices }: { products: CatalogProduct[]; hideAllPrices: boolean }) {
  const ids = useCompare();
  const hydrated = useHydrated();
  const router = useRouter();
  const [onlyDiff, setOnlyDiff] = useState(false);
  const byId = new Map(products.map((p) => [p.id, p]));
  const selected = hydrated ? ids.map((id) => byId.get(id)).filter((p): p is CatalogProduct => Boolean(p)) : [];

  const rows: Row[] = [
    { label: "Price", get: (p) => priceToText(getPriceView(p, { hideAllPrices })) },
    { label: "Type", get: (p) => p.category.name },
    { label: "Capacity", get: (p) => formatCapacity(p.capacity_ml) ?? "–" },
    { label: "Paper weight", get: (p) => (p.gsm ? `${p.gsm} GSM` : "–") },
    { label: "Wall", get: (p) => (p.wall_type ? WALL_LABEL[p.wall_type] : "–") },
    { label: "Material", get: (p) => p.material ?? "–" },
    { label: "Colour", get: (p) => p.color ?? "–" },
    { label: "Print", get: (p) => PRINT_LABEL[p.print_type] },
    { label: "Suitable for", get: (p) => (p.temperature ? TEMP_LABEL[p.temperature] : "–") },
    { label: "Typical use", get: (p) => p.usage_tags.map((t) => USAGE_LABEL[t]).join(", ") || "–" },
    { label: "Width at top / base", get: (p) => (p.top_diameter_mm ? `${p.top_diameter_mm} / ${p.bottom_diameter_mm ?? "–"} mm` : "–") },
    { label: "Height", get: (p) => (p.height_mm ? `${p.height_mm} mm` : "–") },
    { label: "Pieces per carton", get: (p) => (piecesPerCarton(p) != null ? formatInt(piecesPerCarton(p) ?? 0) : "–") },
    { label: "Minimum order", get: (p) => (p.moq ? `${formatInt(p.moq)} ${QTY_UNIT_LABEL[p.moq_unit][p.moq === 1 ? "one" : "many"]}` : "–") },
    { label: "Lead time", get: (p) => p.lead_time ?? "–" },
  ];

  if (!hydrated) return <div className="container-page h-96 animate-pulse rounded-card bg-paper-deep/50" aria-hidden />;

  if (!selected.length) {
    return (
      <div className="container-page">
        <div className="mx-auto max-w-xl rounded-card border border-dashed border-line-strong bg-card/60 px-6 py-14 text-center">
          <Columns3 className="mx-auto size-9 text-kraft-deep" aria-hidden />
          <p className="mt-4 font-display text-2xl">Nothing to compare yet</p>
          <p className="mt-2 text-ink-soft">Open a product and tap &ldquo;Compare&rdquo;. You can compare up to {COMPARE_MAX} products side by side.</p>
          <ButtonLink href="/products" className="mt-6">
            Browse products <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
      </div>
    );
  }

  const table = rows.map((r) => {
    const values = selected.map(r.get);
    return { ...r, values, differs: new Set(values).size > 1 };
  });
  const diffCount = table.filter((r) => r.differs).length;
  const shown = onlyDiff ? table.filter((r) => r.differs) : table;

  return (
    <div className="container-page">
      {selected.length > 1 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-soft">
            {diffCount === 0 ? "These products have the same specs." : `${diffCount} of ${table.length} specs differ. They're highlighted below.`}
          </p>
          <button
            type="button"
            aria-pressed={onlyDiff}
            disabled={diffCount === 0}
            onClick={() => setOnlyDiff((v) => !v)}
            className="inline-flex h-10 items-center gap-2.5 rounded-control border border-control bg-card px-3.5 text-sm font-semibold text-ink transition-colors hover:border-forest disabled:opacity-50 aria-pressed:border-forest"
          >
            <span
              aria-hidden
              className={`relative h-5 w-9 rounded-full transition-colors ${onlyDiff ? "bg-forest" : "bg-line-strong"}`}
            >
              <span className={`absolute top-0.5 size-4 rounded-full bg-card transition-[left] ${onlyDiff ? "left-[1.125rem]" : "left-0.5"}`} />
            </span>
            Show only differences
          </button>
        </div>
      )}
      <div className="relative overflow-x-auto rounded-card border border-line bg-card shadow-stack" tabIndex={0} role="region" aria-label="Comparison table">
        <table className="w-full min-w-[40rem] table-fixed border-collapse text-sm">
          <caption className="sr-only">Side-by-side comparison of {selected.length} products</caption>
          <colgroup>
            <col className="w-36 sm:w-44" />
            {selected.map((p) => (
              <col key={p.id} />
            ))}
            {selected.length < COMPARE_MAX && <col />}
          </colgroup>
          <thead>
            <tr>
              <td className="sticky left-0 z-10 bg-card" />
              {selected.map((p) => (
                <th key={p.id} scope="col" className="border-l border-line p-4 text-left align-top font-normal">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => compare.remove(p.id)}
                      className="absolute right-0 top-0 z-10 inline-flex size-8 items-center justify-center rounded-control bg-card/90 text-ink-muted shadow-stack hover:text-danger"
                      aria-label={`Remove ${p.name} from comparison`}
                    >
                      <X className="size-4" aria-hidden />
                    </button>
                    <ProductImage product={p} sizes="200px" className="rounded-card" />
                  </div>
                  <Link href={productHref(p)} className="mt-3 block font-display text-lg leading-snug text-ink hover:underline">
                    {p.name}
                  </Link>
                  <Button
                    size="sm"
                    className="mt-3 w-full"
                    onClick={() =>
                      addProductToList({ ...p, imageUrl: p.images[0]?.url ?? null }, p.moq ?? 1, p.moq_unit, () => router.push("/enquiry"))
                    }
                  >
                    <Plus className="size-4" aria-hidden /> Add to enquiry
                  </Button>
                </th>
              ))}
              {selected.length < COMPARE_MAX && (
                <td className="border-l border-line p-4 align-middle">
                  <Link
                    href="/products"
                    className="flex aspect-square flex-col items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong text-center text-sm font-semibold text-ink-muted hover:border-forest hover:text-forest"
                  >
                    <Plus className="size-6" aria-hidden /> Add a product
                  </Link>
                </td>
              )}
            </tr>
          </thead>
          <tbody>
            {shown.map(({ label, values, differs }) => {
              const hl = differs && selected.length > 1;
              return (
                <tr key={label} className={`border-t border-line ${hl ? "bg-hill-soft/60" : ""}`}>
                  <th
                    scope="row"
                    className={`sticky left-0 z-10 p-3 text-left font-medium sm:px-4 ${hl ? "bg-hill-soft text-ink" : "bg-card text-ink-muted"}`}
                  >
                    {label}
                    {hl && <span className="sr-only"> (differs)</span>}
                  </th>
                  {values.map((v, i) => (
                    <td key={selected[i]!.id} className={`border-l border-line p-3 tnum sm:px-4 ${hl ? "font-semibold text-ink" : "text-ink-soft"}`}>
                      {v}
                    </td>
                  ))}
                  {selected.length < COMPARE_MAX && <td className="border-l border-line" />}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-ink-muted">Prices exclude GST and are indicative.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button variant="outline" onClick={() => compare.clear()}>
          Clear comparison
        </Button>
      </div>
    </div>
  );
}

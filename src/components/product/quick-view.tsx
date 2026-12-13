"use client";

import { ArrowRight, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Chip } from "@/components/ui/misc";
import { packRows, productHref, specChips } from "@/lib/domain/specs";
import { t } from "@/i18n";
import type { CatalogProduct } from "@/types/catalog";
import { AddToEnquiry } from "./add-to-enquiry";
import { PriceLine } from "./price-block";
import { ProductImage } from "./product-image";

/** Native <dialog>: focus trapping, Escape to close and inert background for free. */
export function QuickView({ product, hideAllPrices, onClose }: { product: CatalogProduct; hideAllPrices: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    d.showModal();
    const onCancel = () => onClose();
    d.addEventListener("close", onCancel);
    return () => d.removeEventListener("close", onCancel);
  }, [onClose]);

  const pack = packRows(product).slice(0, 4);

  return (
    <dialog
      ref={ref}
      aria-labelledby={`qv-${product.id}`}
      className="m-auto w-[min(56rem,calc(100%-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-panel bg-card p-0 text-ink shadow-soft backdrop:bg-ink/50 backdrop:backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) ref.current?.close();
      }}
    >
      <div className="grid md:grid-cols-2">
        <ProductImage product={product} sizes="(min-width: 768px) 28rem, 90vw" className="md:rounded-l-panel" />
        <div className="flex flex-col gap-4 p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="eyebrow">{product.category.name}</p>
              <h2 id={`qv-${product.id}`} className="mt-1 text-h3">
                {product.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full hover:bg-paper-deep"
              aria-label="Close quick view"
            >
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {product.short_description && <p className="text-ink-soft">{product.short_description}</p>}
          <ul className="flex flex-wrap gap-1.5">
            {specChips(product).map((c) => (
              <li key={c}>
                <Chip>{c}</Chip>
              </li>
            ))}
          </ul>
          {pack.length > 0 && (
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-card bg-paper-deep/60 p-4 text-sm tnum">
              {pack.map((r) => (
                <div key={r.label}>
                  <dt className="text-ink-muted">{r.label}</dt>
                  <dd className="font-semibold">{r.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <PriceLine product={product} hideAll={hideAllPrices} />
          <AddToEnquiry
            compact
            product={{ ...product, imageUrl: product.images[0]?.url ?? null }}
            onAdded={() => ref.current?.close()}
          />
          <Link href={productHref(product)} className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-forest underline-offset-4 hover:underline">
            {t.cta.viewDetails} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </div>
    </dialog>
  );
}

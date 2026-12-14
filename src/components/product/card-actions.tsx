"use client";

import { Check, Eye, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useEnquiryList } from "@/lib/client/enquiry-list";
import { useHydrated } from "@/lib/client/local-store";
import { defaultOrderPieces } from "@/lib/domain/specs";
import { t } from "@/i18n";
import type { CatalogProduct } from "@/types/catalog";
import { addProductToList } from "./add-to-enquiry";
import { QuickView } from "./quick-view";

const actionClass = "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-control text-sm font-semibold transition-colors";

/**
 * The only interactive part of a product card (kept small so cards hydrate cheaply).
 * "Add to list" adds the usual minimum order in one tap; the quantity can be
 * changed in quick view or on the enquiry list. Compare lives on the product page.
 */
export function CardActions({ product, hideAllPrices }: { product: CatalogProduct; hideAllPrices: boolean }) {
  const [quick, setQuick] = useState(false);
  const router = useRouter();
  const lines = useEnquiryList();
  const hydrated = useHydrated();
  const inList = hydrated && lines.some((l) => l.productId === product.id);

  const add = () =>
    addProductToList({ ...product, imageUrl: product.images[0]?.url ?? null }, defaultOrderPieces(product), () => router.push("/enquiry"));

  return (
    <div className="relative z-10 mt-3 flex gap-2">
      {inList ? (
        <Link href="/enquiry" className={`${actionClass} bg-paper-deep text-forest hover:bg-line @max-[15rem]:text-[0.8rem]`}>
          <Check className="size-4" aria-hidden /> In your list
          <span className="sr-only">: {product.name}. View enquiry list</span>
        </Link>
      ) : (
        <button type="button" onClick={add} className={`${actionClass} bg-forest text-paper hover:bg-forest-hover @max-[15rem]:text-[0.8rem]`}>
          <Plus className="size-4" aria-hidden /> Add to list
          <span className="sr-only">: {product.name}</span>
        </button>
      )}
      {/* On a narrow card Quick view shrinks to its icon; the name stays for screen readers. */}
      <button
        type="button"
        onClick={() => setQuick(true)}
        title={t.cta.quickView}
        className={`${actionClass} text-ink-soft hover:bg-paper-deep hover:text-ink @max-[15rem]:w-9 @max-[15rem]:flex-none`}
      >
        <Eye className="size-4" aria-hidden /> <span className="@max-[15rem]:sr-only">{t.cta.quickView}</span>
        <span className="sr-only">: {product.name}</span>
      </button>
      {quick && <QuickView product={product} hideAllPrices={hideAllPrices} onClose={() => setQuick(false)} />}
    </div>
  );
}

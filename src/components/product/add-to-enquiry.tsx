"use client";

import { Check, ClipboardList, Minus, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { enquiryList, useEnquiryList } from "@/lib/client/enquiry-list";
import { useHydrated } from "@/lib/client/local-store";
import { formatInt } from "@/lib/domain/format";
import { defaultOrderPieces, moqInPieces } from "@/lib/domain/specs";
import { t } from "@/i18n";
import type { CatalogProduct } from "@/types/catalog";

export type EnquiryProduct = Pick<CatalogProduct, "id" | "slug" | "name" | "moq" | "moq_unit" | "pieces_per_sleeve" | "sleeves_per_carton"> & {
  category: Pick<CatalogProduct["category"], "slug" | "kind">;
  imageUrl: string | null;
};

const pieces = (n: number) => `${formatInt(n)} ${n === 1 ? "piece" : "pieces"}`;

/**
 * Adds (or updates) a product in the enquiry list, in pieces, and confirms it
 * with a toast. Shared by the product page, quick view, cards and compare.
 */
export function addProductToList(product: EnquiryProduct, quantity: number, onView: () => void) {
  const qty = Math.max(1, Math.floor(quantity) || 1);
  enquiryList.add({
    productId: product.id,
    slug: product.slug,
    categorySlug: product.category.slug,
    name: product.name,
    quantity: qty,
    unit: "pieces",
    imageUrl: product.imageUrl,
  });
  toast(`${product.name} added to your enquiry list (${pieces(qty)})`, {
    action: { label: t.cta.viewList, onClick: onView },
  });
}

/** − and + change the quantity by this many pieces. */
const STEP = 100;

/**
 * Quantity (in pieces) + add button. Starts at the minimum order.
 * On the product page (`stickyOnMobile`), a bottom bar with the same action
 * appears on phones once the main button has scrolled out of view.
 */
export function AddToEnquiry({
  product,
  compact = false,
  stickyOnMobile = false,
  onAdded,
}: {
  product: EnquiryProduct;
  compact?: boolean;
  stickyOnMobile?: boolean;
  onAdded?: () => void;
}) {
  const id = useId();
  const router = useRouter();
  const lines = useEnquiryList();
  const hydrated = useHydrated();
  const inList = hydrated && lines.some((l) => l.productId === product.id);

  const min = moqInPieces(product);
  const [qty, setQty] = useState<number>(defaultOrderPieces(product));
  const below = min != null && Number.isFinite(qty) && qty < min;
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [buttonOffScreen, setButtonOffScreen] = useState(false);

  useEffect(() => {
    const el = buttonRef.current;
    if (!stickyOnMobile || !el) return;
    const io = new IntersectionObserver(([e]) => setButtonOffScreen(!e!.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, [stickyOnMobile]);

  const add = () => {
    addProductToList(product, qty, () => router.push("/enquiry"));
    onAdded?.();
  };

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor={`${id}-qty`} className="text-sm font-semibold">
            Quantity (pieces)
          </label>
          <div className="flex items-center rounded-control border border-control bg-card">
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center text-ink-soft hover:text-ink disabled:opacity-40"
              onClick={() => setQty((q) => Math.max(1, (Number.isFinite(q) ? q : 0) - STEP))}
              disabled={!(qty > 1)}
              aria-label={`Decrease quantity by ${STEP}`}
            >
              <Minus className="size-4" aria-hidden />
            </button>
            <input
              id={`${id}-qty`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={Number.isFinite(qty) ? qty : ""}
              onChange={(e) => setQty(e.target.valueAsNumber)}
              className="h-11 w-28 border-x border-line bg-transparent text-center font-semibold tnum focus:outline-none"
              aria-describedby={below ? `${id}-moq` : undefined}
            />
            <button
              type="button"
              className="inline-flex size-11 items-center justify-center text-ink-soft hover:text-ink"
              onClick={() => setQty((q) => (Number.isFinite(q) ? q : 0) + STEP)}
              aria-label={`Increase quantity by ${STEP}`}
            >
              <Plus className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      </div>
      {below && min != null && (
        <p id={`${id}-moq`} className="text-sm text-hill-ink">
          The usual minimum is {pieces(min)}. You can still ask; mention it in your notes.
        </p>
      )}
      <Button ref={buttonRef} variant="primary" size={compact ? "md" : "lg"} className="w-full" onClick={add}>
        {inList ? <Check className="size-5" aria-hidden /> : <Plus className="size-5" aria-hidden />}
        {inList ? "Update enquiry list" : t.cta.addToEnquiry}
      </Button>
      {inList && !compact && (
        <p className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-soft">
          <span>This product is in your enquiry list.</span>
          <Link href="/enquiry" className="font-semibold text-forest underline underline-offset-4">
            View list and send ({lines.length})
          </Link>
        </p>
      )}
      {stickyOnMobile && buttonOffScreen && (
        <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur md:hidden">
          {inList ? (
            <Link href="/enquiry" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-control bg-forest font-semibold text-paper">
              <ClipboardList className="size-5" aria-hidden /> View enquiry list ({lines.length})
            </Link>
          ) : (
            <Button variant="primary" size="lg" className="w-full" onClick={add}>
              <Plus className="size-5" aria-hidden /> Add {qty > 0 ? pieces(qty) : ""} to enquiry list
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

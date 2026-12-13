"use client";

import { Columns3, MessageCircle, Printer } from "lucide-react";
import Link from "next/link";
import { toast } from "@/components/ui/toast";
import { COMPARE_MAX, compare, useCompare } from "@/lib/client/compare";
import { useHydrated } from "@/lib/client/local-store";
import { t } from "@/i18n";

/** Secondary actions on the product page: compare, spec sheet, WhatsApp question. */
export function ProductActions({
  productId,
  specSheetHref,
  whatsappHref,
}: {
  productId: string;
  specSheetHref: string;
  whatsappHref: string | null;
}) {
  const ids = useCompare();
  const hydrated = useHydrated();
  const comparing = hydrated && ids.includes(productId);
  const linkCls =
    "inline-flex h-10 items-center gap-2 rounded-control border border-line-strong px-4 text-sm font-semibold text-ink-soft transition-colors hover:border-forest hover:text-ink";

  return (
    <div className="no-print flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={comparing}
        onClick={() => {
          if (!compare.toggle(productId)) toast(`You can compare up to ${COMPARE_MAX} products. Remove one first.`, { tone: "info" });
        }}
        className={`${linkCls} aria-pressed:border-forest aria-pressed:bg-forest aria-pressed:text-paper`}
      >
        <Columns3 className="size-4" aria-hidden /> {comparing ? "Added to compare" : t.cta.compare}
      </button>
      <Link href={specSheetHref} className={linkCls} target="_blank">
        <Printer className="size-4" aria-hidden /> {t.cta.printSpec}
        <span className="sr-only">(opens in a new tab)</span>
      </Link>
      {whatsappHref && (
        <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className={linkCls}>
          <MessageCircle className="size-4" aria-hidden /> Ask on WhatsApp
        </a>
      )}
    </div>
  );
}

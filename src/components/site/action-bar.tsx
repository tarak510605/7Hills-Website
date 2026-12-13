"use client";

import { ClipboardList, Columns3, MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCompare } from "@/lib/client/compare";
import { useEnquiryList } from "@/lib/client/enquiry-list";
import { useHydrated } from "@/lib/client/local-store";
import { t } from "@/i18n";

/**
 * Phone-first bottom bar: the two things a mobile buyer wants at any moment,
 * their enquiry list and a human on WhatsApp. Plus a compare pill when used.
 */
export function ActionBar({ whatsappHref }: { whatsappHref: string | null }) {
  const pathname = usePathname();
  const lines = useEnquiryList();
  const compareIds = useCompare();
  const hydrated = useHydrated();
  const count = hydrated ? lines.length : 0;
  const compareCount = hydrated ? compareIds.length : 0;
  const onEnquiry = pathname.startsWith("/enquiry");
  // Product pages have their own bottom bar that adds that product (see AddToEnquiry).
  const onProduct = /^\/products\/[^/]+\/[^/]+/.test(pathname);

  return (
    <>
      {compareCount > 0 && !pathname.startsWith("/compare") && (
        <div className="no-print fixed inset-x-0 bottom-[4.75rem] z-30 flex justify-center px-4 md:bottom-6 md:justify-end md:px-6">
          <Link
            href="/compare"
            className="inline-flex h-11 items-center gap-2 rounded-control bg-ink px-5 text-sm font-semibold text-paper shadow-soft"
          >
            <Columns3 className="size-4" aria-hidden /> {t.cta.compare} ({compareCount})
          </Link>
        </div>
      )}
      {!onEnquiry && !onProduct && (
        <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-paper/95 px-3 pb-[max(0.6rem,env(safe-area-inset-bottom))] pt-2.5 backdrop-blur md:hidden">
          <div className="flex gap-2">
            {whatsappHref && (
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-control border border-forest/40 bg-card font-semibold text-forest"
              >
                <MessageCircle className="size-5" aria-hidden /> WhatsApp
              </a>
            )}
            <Link
              href="/enquiry"
              className="inline-flex h-12 flex-[1.4] items-center justify-center gap-2 rounded-control bg-forest font-semibold text-paper"
            >
              <ClipboardList className="size-5" aria-hidden />
              {count > 0 ? `Enquiry list (${count})` : t.cta.sendEnquiry}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}

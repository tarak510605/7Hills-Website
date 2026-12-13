import type { Metadata } from "next";
import { HillLines } from "@/components/brand/hill-lines";
import { SiteShell } from "@/components/site/site-shell";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

/** 404 inside the normal header and footer, so visitors can carry on from here. */
export default function NotFound() {
  return (
    <SiteShell>
      <section className="container-page py-16 sm:py-24">
        <h1 className="max-w-xl text-h1">We couldn&apos;t find that page</h1>
        <p className="mt-4 max-w-lg text-lead text-ink-soft">
          The link may be old, or the page has moved. The catalogue and the enquiry list are a good place to carry on.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <ButtonLink href="/products">Browse products</ButtonLink>
          <ButtonLink href="/" variant="outline">
            Go to the home page
          </ButtonLink>
        </div>
        <HillLines className="mt-16 block h-20 w-full max-w-3xl sm:h-28" />
      </section>
    </SiteShell>
  );
}

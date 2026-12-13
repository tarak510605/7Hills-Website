import type { Metadata } from "next";
import { EnquiryView } from "@/components/enquiry/enquiry-view";
import { PageHeader } from "@/components/site/breadcrumbs";
import { getCatalog, getPublicSettings } from "@/lib/data/catalog";
import { SITE_URL, TURNSTILE_SITE_KEY } from "@/lib/env";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Your enquiry list",
  description: "Review the products you've picked, adjust quantities and send one enquiry. We reply personally with a quote.",
  alternates: { canonical: "/enquiry" },
  robots: { index: false, follow: true },
};

export default async function EnquiryPage() {
  const [{ products }, settings] = await Promise.all([getCatalog(), getPublicSettings()]);
  const art = Object.fromEntries(products.map((p) => [p.id, { kind: p.category.kind, color: p.color }]));
  const packs = Object.fromEntries(
    products.map((p) => [p.id, { kind: p.category.kind, pieces_per_sleeve: p.pieces_per_sleeve, sleeves_per_carton: p.sleeves_per_carton }]),
  );
  return (
    <>
      <PageHeader
        crumbs={[{ name: "Enquiry list", href: "/enquiry" }]}
        eyebrow="Request a quote"
        title="Your enquiry list"
        lead="Check quantities, add a note to any line, and send it to us in one go. No payment, no account: we reply with a quote."
      />
      <EnquiryView
        whatsappNumber={settings.company.whatsapp}
        siteUrl={SITE_URL}
        turnstileSiteKey={TURNSTILE_SITE_KEY}
        availableIds={products.map((p) => p.id)}
        art={art}
        packs={packs}
      />
    </>
  );
}

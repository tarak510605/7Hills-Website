import type { Metadata } from "next";
import { LegalPage } from "@/components/site/legal";
import { getPublicSettings } from "@/lib/data/catalog";

export const metadata: Metadata = { title: "Terms of use", alternates: { canonical: "/terms" } };
export const revalidate = 3600;

export default async function TermsPage() {
  const { company } = await getPublicSettings();
  return (
    <LegalPage title="Terms of use" href="/terms" updated="10 December 2026">
      <p>By using this website you agree to these terms. If you don&apos;t agree, please don&apos;t use the site.</p>
      <h2>Catalogue information</h2>
      <p>
        We try to keep product descriptions, specifications, images and illustrations accurate. Small variations in dimensions, colour and print are normal in
        manufacturing. Illustrations are representative, not exact. Confirm any specification that is critical for you before ordering.
      </p>
      <h2>Prices</h2>
      <p>
        Any prices shown are indicative, are in Indian Rupees, and exclude GST and delivery unless stated otherwise. Prices depend on quantity, specification
        and timing. Only a written quotation from us is binding, and only for the period stated on it.
      </p>
      <h2>Enquiries are not orders</h2>
      <p>
        Sending an enquiry does not create an order or a contract. An order is confirmed only when both parties agree in writing on the products, quantities,
        price, payment and delivery terms.
      </p>
      <h2>Custom printing artwork</h2>
      <p>
        By sending artwork you confirm that you own it or have permission to use it, and you allow us to use it only to quote for and produce your order. We
        may decline artwork that is unlawful or that we cannot print well.
      </p>
      <h2>Intellectual property</h2>
      <p>The content, design, logo and illustrations on this website belong to {company.name} and may not be copied for commercial use without permission.</p>
      <h2>Liability</h2>
      <p>
        We provide this website &ldquo;as is&rdquo;. To the extent allowed by law, we are not liable for losses arising from use of the website or reliance on
        its content. Nothing here limits rights you have under Indian consumer law.
      </p>
      <h2>Governing law</h2>
      <p>
        These terms are governed by the laws of India. {/* OWNER REVIEW: add the city whose courts have jurisdiction. */}Disputes are subject to the
        jurisdiction of the competent courts{company.city ? ` at ${company.city}` : ""}.
      </p>
    </LegalPage>
  );
}

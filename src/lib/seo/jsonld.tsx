import { SITE_URL } from "@/lib/env";
import { offerPrice } from "@/lib/domain/price";
import { productHref } from "@/lib/domain/specs";
import type { PublicSettings } from "@/lib/settings/schema";
import type { CatalogProduct } from "@/types/catalog";

type Json = string | number | boolean | null | Json[] | { [k: string]: Json | undefined };

/** Renders JSON-LD safely (escapes "<" so content can never close the script tag). */
export function JsonLd({ data }: { data: Json }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }}
    />
  );
}

const clean = <T extends Record<string, Json | undefined>>(o: T): { [k: string]: Json } =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== "" && v !== null)) as { [k: string]: Json };

/** Organization + LocalBusiness. Only owner-supplied facts are included. */
export function organizationJsonLd(s: PublicSettings): Json {
  const c = s.company;
  const address =
    c.address_line || c.city
      ? clean({
          "@type": "PostalAddress",
          streetAddress: c.address_line,
          addressLocality: c.city,
          addressRegion: c.state,
          postalCode: c.pincode,
          addressCountry: "IN",
        })
      : undefined;
  return {
    "@context": "https://schema.org",
    "@graph": [
      clean({
        "@type": "Organization",
        "@id": `${SITE_URL}/#org`,
        name: c.name,
        url: SITE_URL,
        logo: `${SITE_URL}/brand/logo.svg`,
        email: c.email,
        telephone: c.phone,
      }),
      clean({
        "@type": "LocalBusiness",
        "@id": `${SITE_URL}/#business`,
        name: c.name,
        url: SITE_URL,
        image: `${SITE_URL}/opengraph-image`,
        telephone: c.phone,
        email: c.email,
        address,
        hasMap: c.map_url,
        parentOrganization: { "@id": `${SITE_URL}/#org` },
      }),
    ],
  };
}

export function productJsonLd(p: CatalogProduct, s: PublicSettings): Json {
  const url = `${SITE_URL}${productHref(p)}`;
  const price = offerPrice(p, { hideAllPrices: s.pricing.hide_all_prices });
  const props: Json[] = [];
  if (p.capacity_ml != null) props.push({ "@type": "PropertyValue", name: "Capacity", value: p.capacity_ml, unitCode: "MLT" });
  if (p.gsm != null) props.push({ "@type": "PropertyValue", name: "Paper weight (GSM)", value: p.gsm });
  if (p.wall_type) props.push({ "@type": "PropertyValue", name: "Wall type", value: p.wall_type });
  for (const sp of p.specs) props.push({ "@type": "PropertyValue", name: sp.label, value: sp.value });

  return clean({
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.short_description ?? p.description ?? undefined,
    url,
    image: p.images.length ? p.images.map((i) => i.url) : [`${url}/opengraph-image`],
    category: p.category.name,
    material: p.material ?? undefined,
    color: p.color ?? undefined,
    brand: { "@type": "Brand", name: s.company.name },
    additionalProperty: props.length ? props : undefined,
    // Offers ONLY when a concrete price is shown. Never for "Price on request".
    offers: price
      ? clean({
          "@type": "Offer",
          url,
          priceCurrency: "INR",
          price,
          availability: "https://schema.org/InStock",
          priceSpecification: {
            "@type": "UnitPriceSpecification",
            price,
            priceCurrency: "INR",
            valueAddedTaxIncluded: false,
            referenceQuantity: {
              "@type": "QuantitativeValue",
              value: p.price_unit === "per_1000" ? 1000 : 1,
              unitText: p.price_unit === "per_carton" ? "carton" : "piece",
            },
          },
          seller: { "@id": `${SITE_URL}/#org` },
        })
      : undefined,
  });
}

export function breadcrumbJsonLd(items: Array<{ name: string; href: string }>): Json {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${SITE_URL}${it.href}` })),
  };
}

export function faqJsonLd(faq: PublicSettings["faq"]): Json {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

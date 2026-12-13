import Link from "next/link";
import { HeroDieline, type HeroCup } from "@/components/home/hero-dieline";
import { HeroLineup } from "@/components/home/hero-lineup";
import { Categories, ClosingCta, Faq, Featured, FinderBand, PrintingTeaser, Process, WhyUs } from "@/components/home/sections";
import { ButtonLink } from "@/components/ui/button";
import { home } from "@/content/en/home";
import { getCatalog, getPublicSettings } from "@/lib/data/catalog";
import { formatInt } from "@/lib/domain/format";
import { productHref } from "@/lib/domain/specs";
import { waLink } from "@/lib/domain/whatsapp";
import { faqJsonLd, JsonLd } from "@/lib/seo/jsonld";
import { t } from "@/i18n";
import type { CatalogProduct } from "@/types/catalog";

export const revalidate = 3600;

/** Common trade sizes, shown only until the catalogue has cups with dimensions. */
const TYPICAL: HeroCup[] = [
  { key: "t65", label: "65 ml", name: "65 ml cup", href: null, capacity: 65, gsm: null, wall: "single", color: "White", print: "plain", top: 52, bottom: 38, height: 47 },
  { key: "t150", label: "150 ml", name: "150 ml cup", href: null, capacity: 150, gsm: null, wall: "single", color: "White", print: "printed", top: 70, bottom: 50, height: 70 },
  { key: "t250", label: "250 ml", name: "250 ml cup", href: null, capacity: 250, gsm: null, wall: "double", color: "Black", print: "plain", top: 80, bottom: 56, height: 92 },
  { key: "t350", label: "350 ml", name: "350 ml cup", href: null, capacity: 350, gsm: null, wall: "ripple", color: "Kraft brown", print: "plain", top: 90, bottom: 60, height: 112 },
];

/** Up to four paper cups with full dimensions, one per size, spread across the range. */
function heroCups(products: CatalogProduct[]): HeroCup[] {
  const bySize = new Map<number, CatalogProduct>();
  for (const p of products) {
    if (p.category.kind !== "cup" || !p.capacity_ml || !p.top_diameter_mm || !p.bottom_diameter_mm || !p.height_mm) continue;
    if (p.top_diameter_mm <= p.bottom_diameter_mm) continue;
    // Drinking cups only: wide, shallow dessert cups make an unrepresentative blank.
    if (p.height_mm < p.top_diameter_mm * 0.8) continue;
    if (!bySize.has(p.capacity_ml)) bySize.set(p.capacity_ml, p);
  }
  const sorted = [...bySize.values()].sort((a, b) => (a.capacity_ml ?? 0) - (b.capacity_ml ?? 0));
  const pick = sorted.length <= 4 ? sorted : [0, 1, 2, 3].map((i) => sorted[Math.round((i * (sorted.length - 1)) / 3)]!);
  return pick.map((p) => ({
    key: p.id,
    label: `${p.capacity_ml} ml`,
    name: p.name,
    href: productHref(p),
    capacity: p.capacity_ml ?? 0,
    gsm: p.gsm,
    wall: p.wall_type,
    color: p.color,
    print: p.print_type,
    top: p.top_diameter_mm ?? 0,
    bottom: p.bottom_diameter_mm ?? 0,
    height: p.height_mm ?? 0,
  }));
}

function span(values: number[], unit: string): string | null {
  if (!values.length) return null;
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return lo === hi ? `${formatInt(lo)} ${unit}` : `${formatInt(lo)} to ${formatInt(hi)} ${unit}`;
}

export default async function HomePage() {
  const [{ categories, products }, settings] = await Promise.all([getCatalog(), getPublicSettings()]);
  const featured = [...products.filter((p) => p.is_featured), ...products.filter((p) => !p.is_featured)].slice(0, 4);
  const wa = settings.company.whatsapp ? waLink(settings.company.whatsapp, "Hello 7 Hills, I'd like a quote.") : null;

  const fromCatalog = heroCups(products);
  const cups = fromCatalog.length >= 2 ? fromCatalog : TYPICAL;
  const paperCups = products.filter((p) => p.category.kind === "cup");
  const cupRange = span(paperCups.flatMap((p) => (p.capacity_ml ? [p.capacity_ml] : [])), "ml");
  const gsmRange = span(paperCups.flatMap((p) => (p.gsm ? [p.gsm] : [])), "GSM");
  const lead =
    cupRange && gsmRange ? home.hero.lead.replace("{cupRange}", cupRange).replace("{gsmRange}", gsmRange) : home.hero.leadFallback;

  return (
    <>
      {/* Hero: a deep-green band in the logo's colours; the cups stand on a measuring shelf
          in front of the logo's hills. Focus rings switch to the accent on green. */}
      <section
        aria-labelledby="hero-title"
        className="relative isolate overflow-hidden bg-forest text-paper [&_:focus-visible]:outline-hill"
      >
        <div className="container-page grid grid-cols-1 gap-8 py-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] lg:items-center lg:gap-12 lg:py-10">
          <div>
            <h1 id="hero-title" className="max-w-[16ch] text-display text-paper">
              {home.hero.title}
            </h1>
            <p className="mt-5 max-w-xl text-lead text-paper/80">{lead}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <ButtonLink href="/products" size="lg" variant="accent">
                {t.cta.browse}
              </ButtonLink>
              <Link
                href="/enquiry"
                className="inline-flex h-13 items-center justify-center rounded-control border border-paper/45 px-7 font-semibold text-paper transition-colors hover:border-paper hover:bg-paper/10"
              >
                {t.cta.sendEnquiry}
              </Link>
            </div>
          </div>
          <HeroLineup cups={cups} illustration={products.some((p) => p.is_sample)} />
        </div>
      </section>

      <Categories categories={categories} products={products} />
      <Featured products={featured} hideAllPrices={settings.pricing.hide_all_prices} />
      <FinderBand />
      <PrintingTeaser />
      <Process steps={settings.process} aside={<HeroDieline cups={cups} sample={products.some((p) => p.is_sample)} />} />
      <WhyUs settings={settings} />
      <Faq faq={settings.faq} />
      <ClosingCta whatsappHref={wa} />
      {settings.faq.length > 0 && <JsonLd data={faqJsonLd(settings.faq)} />}
    </>
  );
}

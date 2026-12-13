import { ChevronDown } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ProductArt } from "@/components/product/cup-art";
import { ProductCard } from "@/components/product/product-card";
import { ButtonLink } from "@/components/ui/button";
import { home } from "@/content/en/home";
import { formatInt } from "@/lib/domain/format";
import type { PublicSettings } from "@/lib/settings/schema";
import type { CatalogProduct, Category } from "@/types/catalog";
import { t } from "@/i18n";

function range(values: Array<number | null>, unit: string): string | null {
  const v = values.filter((x): x is number => x != null);
  if (!v.length) return null;
  const lo = Math.min(...v);
  const hi = Math.max(...v);
  return lo === hi ? `${formatInt(lo)} ${unit}` : `${formatInt(lo)}–${formatInt(hi)} ${unit}`;
}

/** The range as an index: each row states what's actually in the category. */
export function Categories({ categories, products }: { categories: Category[]; products: CatalogProduct[] }) {
  return (
    <section aria-labelledby="cat-title" className="container-page py-20 sm:py-24">
      <h2 id="cat-title" className="text-h2 text-ink">
        {home.categories.title}
      </h2>
      <ul className="mt-8 border-t border-ink">
        {categories.map((c) => {
          const items = products.filter((p) => p.category_id === c.id);
          const size =
            c.kind === "plate"
              ? range(items.map((p) => (p.top_diameter_mm ? Math.round(p.top_diameter_mm / 25.4) : null)), "inch")
              : range(items.map((p) => p.capacity_ml), "ml");
          const gsm = range(items.map((p) => p.gsm), "GSM");
          return (
            <li key={c.id} className="border-b border-line">
              <Link
                href={`/products/${c.slug}`}
                className="group grid grid-cols-[4.5rem_1fr] items-center gap-x-5 gap-y-2 py-5 sm:grid-cols-[6rem_1.3fr_1fr_auto] sm:gap-x-8"
              >
                <span className="row-span-2 block aspect-square overflow-hidden rounded-card bg-paper-deep sm:row-span-1">
                  <ProductArt
                    className="size-full"
                    spec={{
                      kind: c.kind,
                      color: c.kind === "plastic-cup" ? "Clear" : "White",
                      wall: c.kind === "cup" ? "ripple" : null,
                      print: "plain",
                      top: c.kind === "plate" ? 230 : 80,
                      bottom: 56,
                      height: 96,
                    }}
                  />
                </span>
                <span>
                  <span className="block font-display text-2xl text-ink underline-offset-4 group-hover:underline sm:text-3xl">{c.name}</span>
                  {c.description && <span className="mt-1 block max-w-md text-sm text-ink-soft">{c.description}</span>}
                </span>
                <dl className="flex gap-6 text-sm tnum sm:gap-8">
                  {size && (
                    <div>
                      <dt className="text-ink-muted">{c.kind === "plate" ? "Diameter" : "Sizes"}</dt>
                      <dd className="font-semibold text-ink">{size}</dd>
                    </div>
                  )}
                  {gsm && (
                    <div>
                      <dt className="text-ink-muted">Board</dt>
                      <dd className="font-semibold text-ink">{gsm}</dd>
                    </div>
                  )}
                </dl>
                <span className="hidden text-sm font-semibold text-forest tnum sm:block">{t.common.results(items.length)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function Featured({ products, hideAllPrices }: { products: CatalogProduct[]; hideAllPrices: boolean }) {
  if (!products.length) return null;
  return (
    <section aria-labelledby="feat-title" className="cv-auto container-page pb-20 sm:pb-24">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <h2 id="feat-title" className="text-h2 text-ink">
          {home.featured.title}
        </h2>
        <ButtonLink href="/products" variant="outline">
          All products
        </ButtonLink>
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {products.map((p) => (
          <li key={p.id} className="h-full">
            <ProductCard product={p} hideAllPrices={hideAllPrices} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const SERVES = [
  { key: "tea", label: "Tea" },
  { key: "coffee", label: "Coffee" },
  { key: "cold", label: "Cold drinks" },
  { key: "soup", label: "Soup" },
  { key: "ice-cream", label: "Ice cream" },
  { key: "water", label: "Water" },
] as const;

export function FinderBand() {
  return (
    <section aria-labelledby="finder-title" className="cv-auto bg-forest py-16 text-paper sm:py-20">
      <div className="container-page grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:items-end">
        <div>
          <h2 id="finder-title" className="text-h2">
            {home.finder.title}
          </h2>
          <p className="mt-4 max-w-lg text-lead text-paper/80">{home.finder.lead}</p>
        </div>
        <div>
          <p className="text-sm text-paper/75">I serve…</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {SERVES.map(({ key, label }) => (
              <li key={key}>
                <Link
                  href={`/cup-finder?serve=${key}`}
                  className="inline-flex h-12 items-center rounded-control border border-paper/35 px-5 font-semibold transition-colors hover:border-hill hover:bg-hill hover:text-ink"
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** The one material section: kraft board, the stock printed cups are often made from. */
export function PrintingTeaser() {
  return (
    <section aria-labelledby="print-title" className="cv-auto bg-kraft">
      <div className="container-page grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <h2 id="print-title" className="text-h2 text-ink">
            {home.printing.title}
          </h2>
          <p className="mt-4 max-w-lg text-lead text-ink">{home.printing.lead}</p>
          <ButtonLink href="/custom-printing" size="lg" className="mt-8">
            {home.printing.cta}
          </ButtonLink>
        </div>
        <div className="mx-auto grid w-full max-w-md grid-cols-2 items-end gap-3">
          <ProductArt spec={{ kind: "cup", color: "White", wall: "single", print: "custom", top: 80, bottom: 56, height: 96 }} className="w-full rounded-card" />
          <ProductArt spec={{ kind: "cup", color: "Kraft", wall: "double", print: "custom", top: 90, bottom: 60, height: 112 }} className="w-full rounded-card" />
        </div>
      </div>
    </section>
  );
}

/** A real sequence, so numbered. */
/** "From board to carton": the steps, beside the interactive drawing of the flat cup blank. */
export function Process({ steps, aside }: { steps: PublicSettings["process"]; aside?: ReactNode }) {
  if (!steps.length && !aside) return null;
  return (
    <section aria-labelledby="process-title" className="cv-auto container-page py-20 sm:py-24">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-start lg:gap-14">
        <div>
          <h2 id="process-title" className="text-h2 text-ink">
            {home.process.title}
          </h2>
          {aside && <p className="mt-3 max-w-md text-ink-soft">{home.process.lead}</p>}
          <ol className="mt-8 grid grid-cols-1 gap-x-8 gap-y-8 sm:grid-cols-2">
            {steps.map((s, i) => (
              <li key={s.title} className="border-t-2 border-ink pt-4">
                <span className="font-display text-4xl text-moss tnum">{i + 1}</span>
                <h3 className="mt-2 text-xl text-ink">{s.title}</h3>
                {s.body && <p className="mt-2 text-ink-soft">{s.body}</p>}
              </li>
            ))}
          </ol>
        </div>
        {aside}
      </div>
    </section>
  );
}

export function WhyUs({ settings }: { settings: PublicSettings }) {
  const { why_us, trust, company } = settings;
  if (!why_us.length && !trust.certifications.length && !trust.clients.length) return null;
  return (
    <section aria-labelledby="why-title" className="cv-auto bg-paper-deep py-20 sm:py-24">
      <div className="container-page grid gap-10 lg:grid-cols-[1fr_2fr]">
        <div>
          <h2 id="why-title" className="text-h2 text-ink">
            {home.why.title}
          </h2>
          {/* Facts render ONLY when the owner has filled them in (Admin → Settings). */}
          {(company.years_in_business != null || company.capacity_note) && (
            <dl className="mt-8 space-y-4">
              {company.years_in_business != null && (
                <div>
                  <dt className="text-sm text-ink-muted">In business</dt>
                  <dd className="font-display text-4xl text-ink tnum">{company.years_in_business}+ years</dd>
                </div>
              )}
              {company.capacity_note && (
                <div>
                  <dt className="text-sm text-ink-muted">Capacity</dt>
                  <dd className="font-display text-2xl text-ink">{company.capacity_note}</dd>
                </div>
              )}
            </dl>
          )}
        </div>
        <div>
          <ul className="grid gap-x-10 sm:grid-cols-2">
            {why_us.map((w) => (
              <li key={w.title} className="border-t border-line-strong py-5">
                <h3 className="text-xl text-ink">{w.title}</h3>
                {w.body && <p className="mt-2 text-ink-soft">{w.body}</p>}
              </li>
            ))}
          </ul>
          {trust.certifications.length > 0 && (
            <div className="mt-8">
              <h3 className="text-base font-semibold text-ink">Certifications</h3>
              <ul className="mt-3 flex flex-wrap gap-3">
                {trust.certifications.map((c) => (
                  <li key={c.name} className="rounded-card border border-line-strong bg-card px-4 py-3">
                    <p className="font-semibold">{c.name}</p>
                    {c.note && <p className="text-sm text-ink-muted">{c.note}</p>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {trust.clients.length > 0 && (
            <div className="mt-8">
              <h3 className="text-base font-semibold text-ink">Trusted by</h3>
              <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-3 font-display text-xl text-ink-soft">
                {trust.clients.map((c) => (
                  <li key={c}>{c}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function Faq({ faq }: { faq: PublicSettings["faq"] }) {
  if (!faq.length) return null;
  return (
    <section aria-labelledby="faq-title" className="cv-auto container-page grid gap-8 py-20 sm:py-24 lg:grid-cols-[1fr_2fr]">
      <h2 id="faq-title" className="text-h2 text-ink">
        {home.faq.title}
      </h2>
      <div className="divide-y divide-line border-y border-ink">
        {faq.map((f) => (
          <details key={f.q} className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
              {f.q}
              <ChevronDown className="size-5 shrink-0 text-ink-muted transition-transform duration-200 group-open:rotate-180" aria-hidden />
            </summary>
            <p className="max-w-2xl pb-6 text-ink-soft">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function ClosingCta({ whatsappHref }: { whatsappHref: string | null }) {
  return (
    <section aria-labelledby="close-title" className="cv-auto container-page">
      <div className="grid gap-8 border-t-2 border-ink pt-10 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <h2 id="close-title" className="text-h1 text-ink">
            {home.closing.title}
          </h2>
          <p className="mt-4 max-w-xl text-lead text-ink-soft">{home.closing.lead}</p>
        </div>
        <div className="flex flex-wrap gap-3 lg:justify-end">
          <ButtonLink href="/enquiry" size="lg">
            {t.cta.sendEnquiry}
          </ButtonLink>
          {whatsappHref && (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-13 items-center rounded-control border border-control px-7 font-semibold text-ink transition-colors hover:border-forest"
            >
              {t.cta.whatsapp}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

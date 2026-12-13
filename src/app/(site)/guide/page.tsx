import type { Metadata } from "next";
import Link from "next/link";
import { WallDiagram } from "@/components/guide/wall-diagram";
import { PageHeader } from "@/components/site/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/ui/motion";
import { mlToOz } from "@/lib/domain/format";
import { SITE_URL } from "@/lib/env";
import { JsonLd } from "@/lib/seo/jsonld";

export const metadata: Metadata = {
  title: "Paper cup size & GSM guide: single, double and ripple wall explained",
  description:
    "A buyer's guide to paper cup sizes in ml and oz, what GSM means, and when to choose single, double or ripple wall cups for tea, coffee, cold drinks and soup.",
  alternates: { canonical: "/guide" },
};

const SIZES = [
  { ml: 65, use: "Cutting chai, espresso, tasting", gsm: "150–180" },
  { ml: 90, use: "Small tea, office canteens", gsm: "170–190" },
  { ml: 110, use: "Tea, filter coffee", gsm: "180–210" },
  { ml: 150, use: "Regular tea and coffee", gsm: "190–220" },
  { ml: 200, use: "Coffee, hot chocolate, events", gsm: "210–240" },
  { ml: 250, use: "Takeaway coffee, soup", gsm: "230–270" },
  { ml: 350, use: "Large coffee, cold drinks", gsm: "260–300" },
  { ml: 500, use: "Cold drinks, shakes, soup", gsm: "280–320+" },
];

const WALLS = [
  {
    type: "single" as const,
    name: "Single wall",
    body: "One layer of paperboard with a thin food-grade coating inside. The most economical cup and right for small and regular hot drinks, and for cold drinks when coated on both sides.",
    best: "Tea stalls, canteens, offices, events, water and cold drinks",
  },
  {
    type: "double" as const,
    name: "Double wall",
    body: "A second paper wall wraps the cup with a small air gap between. The air insulates, so a hot cup stays comfortable to hold without a sleeve, and the cup feels sturdier and more premium.",
    best: "Takeaway coffee, large hot drinks, soup",
  },
  {
    type: "ripple" as const,
    name: "Ripple wall",
    body: "The outer wrap is fluted into ridges. It insulates like a double wall, adds grip, and has a distinctive premium look and feel.",
    best: "Cafes and specialty coffee, large hot drinks",
  },
];

export default function GuidePage() {
  return (
    <>
      <PageHeader
        crumbs={[{ name: "Size & GSM guide", href: "/guide" }]}
        eyebrow="Buyer's guide"
        title="Cup sizes, GSM and wall types, explained"
        lead="Everything you need to order the right paper cup, in plain language. Five minutes of reading can save you a carton of the wrong cups."
      />

      <div className="container-page grid grid-cols-1 gap-12 lg:grid-cols-[14rem_1fr]">
        <nav aria-label="On this page" className="hidden lg:block">
          <ul className="sticky top-28 space-y-2 border-l border-line pl-4 text-sm">
            <li><a className="text-ink-soft hover:text-ink" href="#gsm">What is GSM?</a></li>
            <li><a className="text-ink-soft hover:text-ink" href="#walls">Single, double or ripple?</a></li>
            <li><a className="text-ink-soft hover:text-ink" href="#sizes">Cup sizes in ml and oz</a></li>
            <li><a className="text-ink-soft hover:text-ink" href="#hot-cold">Hot vs cold drinks</a></li>
            <li><a className="text-ink-soft hover:text-ink" href="#ordering">Ordering tips</a></li>
          </ul>
        </nav>

        <article className="prose-paper max-w-3xl">
          <section id="gsm" aria-labelledby="gsm-h">
            <h2 id="gsm-h" className="!mt-0">What is GSM?</h2>
            <p>
              <strong>GSM means grams per square metre</strong>: the weight of the paperboard a cup is made from. A sheet of 1 m × 1 m board at 210 GSM
              weighs 210 grams. Higher GSM means thicker, stiffer board.
            </p>
            <p>Why it matters to you:</p>
            <ul>
              <li><strong>Feel:</strong> a heavier cup doesn&apos;t squash when someone grips it, which matters more as the cup gets bigger.</li>
              <li><strong>Cost:</strong> more board costs more. Choosing the lightest GSM that still feels right keeps your cost per cup down.</li>
              <li><strong>Shape:</strong> tall and large cups need heavier board to stay upright and hold their rim.</li>
            </ul>
            <p>
              Rule of thumb: the bigger the cup, the higher the GSM. A small 65 ml tea cup is fine at 150–180 GSM; a 350 ml cup usually wants 260 GSM or more.
              The table below gives typical ranges.
            </p>
          </section>

          <hr className="my-12 border-line" />

          <section id="walls" aria-labelledby="walls-h">
            <h2 id="walls-h">Single, double or ripple wall?</h2>
            <p>Wall type decides how hot the cup feels in the hand, and how premium it looks.</p>
            <div className="not-prose mt-6 grid gap-5 sm:grid-cols-3">
              {WALLS.map((w, i) => (
                <Reveal key={w.type} delay={i * 0.08} className="paper-card overflow-hidden">
                  <WallDiagram type={w.type} />
                  <div className="p-5">
                    <h3 className="font-display text-xl text-ink">{w.name}</h3>
                    <p className="mt-2 text-[0.95rem] leading-relaxed text-ink-soft">{w.body}</p>
                    <p className="mt-3 text-sm text-ink-muted">
                      <strong className="text-ink">Best for:</strong> {w.best}
                    </p>
                  </div>
                </Reveal>
              ))}
            </div>
          </section>

          <hr className="my-12 border-line" />

          <section id="sizes" aria-labelledby="sizes-h">
            <h2 id="sizes-h">Cup sizes in ml and oz</h2>
            <p>
              Cups are sold in millilitres (ml) in India and often in ounces (oz) internationally. 1 fl oz is about 29.6 ml. The capacity is usually measured
              filled to the brim, so the comfortable serving is a little less.
            </p>
            <div className="not-prose relative mt-6 overflow-x-auto rounded-card border border-line bg-card" tabIndex={0} role="region" aria-label="Cup sizes table">
              <table className="w-full min-w-[32rem] text-sm">
                <caption className="sr-only">Common paper cup sizes with typical uses and GSM</caption>
                <thead className="bg-paper-deep/60 text-left">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Capacity</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Approx.</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Typical use</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Typical GSM</th>
                  </tr>
                </thead>
                <tbody>
                  {SIZES.map((s) => (
                    <tr key={s.ml} className="border-t border-line">
                      <td className="px-4 py-3 font-semibold text-ink">{s.ml} ml</td>
                      <td className="px-4 py-3 text-ink-soft">{mlToOz(s.ml)} oz</td>
                      <td className="px-4 py-3 text-ink-soft">{s.use}</td>
                      <td className="px-4 py-3 text-ink-soft">{s.gsm}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-ink-muted">Ranges are general industry guidance; see each product page for exact specifications.</p>
          </section>

          <hr className="my-12 border-line" />

          <section id="hot-cold" aria-labelledby="hc-h">
            <h2 id="hc-h">Hot vs cold drinks</h2>
            <h3>Hot drinks</h3>
            <p>
              Paper cups for hot drinks are coated on the inside with a thin food-grade layer (commonly PE, polyethylene) that keeps liquid from soaking into
              the board. For anything above about 250 ml, or drinks served very hot, consider double or ripple wall.
            </p>
            <h3>Cold drinks</h3>
            <p>
              Cold drinks make a cup sweat on the outside. Board coated on <em>both</em> sides (&ldquo;double PE&rdquo;) stays firm. For maximum clarity, such as
              juices and shakes where you want the drink to show, a clear plastic cup is the usual choice.
            </p>
            <h3>Soup and ice cream</h3>
            <p>Soup is served very hot and held for longer: double wall is safer. Ice cream and desserts suit a wide, shallow cup that&apos;s easy to scoop from.</p>
          </section>

          <hr className="my-12 border-line" />

          <section id="ordering" aria-labelledby="ord-h">
            <h2 id="ord-h">Ordering tips</h2>
            <ol>
              <li><strong>Start with what you serve</strong>, then the serving size, then GSM and wall type. Our <Link href="/cup-finder">Cup Finder</Link> does this for you.</li>
              <li><strong>Think in cartons.</strong> Cups are packed in sleeves, and sleeves in cartons. Each product page lists pieces per sleeve and per carton.</li>
              <li><strong>Ask for a sample</strong> before committing to a large order, especially for a new size or a printed design.</li>
              <li><strong>Printed cups need lead time.</strong> Allow extra time for artwork approval and printing.</li>
              <li><strong>Prices are per 1,000 pieces, per carton or per piece.</strong> Check the unit, and remember GST is extra.</li>
            </ol>
          </section>

          <div className="not-prose mt-12 flex flex-wrap gap-3">
            <ButtonLink href="/cup-finder">Try the Cup Finder</ButtonLink>
            <ButtonLink href="/products/paper-cups" variant="outline">
              Browse paper cups
            </ButtonLink>
          </div>
        </article>
      </div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: "Cup sizes, GSM and wall types, explained",
          url: `${SITE_URL}/guide`,
          publisher: { "@id": `${SITE_URL}/#org` },
        }}
      />
    </>
  );
}

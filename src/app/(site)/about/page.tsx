import type { Metadata } from "next";
import { Process, WhyUs } from "@/components/home/sections";
import { PageHeader } from "@/components/site/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { getPublicSettings } from "@/lib/data/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "About us",
  description: "7 Hills Paper Products manufactures paper cups, paper plates and plastic cups for cafes, caterers, vendors and distributors.",
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const s = await getPublicSettings();
  const c = s.company;
  return (
    <>
      <PageHeader
        crumbs={[{ name: "About", href: "/about" }]}
        eyebrow="About us"
        title={c.name}
        lead={c.tagline || undefined}
      />
      <div className="container-page">
        <div className="prose-paper max-w-3xl">
          {c.about_story ? (
            c.about_story.split(/\n{2,}/).map((para) => <p key={para.slice(0, 40)}>{para}</p>)
          ) : (
            // Neutral, claim-free copy shown until the owner writes their story in Admin → Settings.
            <>
              <p>
                We make paper cups in a range of sizes and paper weights, along with paper plates and plastic cups, for businesses that serve food and drink
                every day: tea stalls and cafes, caterers and event companies, canteens, and the distributors who supply them.
              </p>
              <p>
                Our approach is simple: list every product with clear, checkable specifications, quote honestly for the quantity you actually need, and reply
                to every enquiry personally.
              </p>
            </>
          )}
          {c.food_safety_note && (
            <>
              <h2>Materials &amp; food contact</h2>
              <p>{c.food_safety_note}</p>
            </>
          )}
        </div>
        <hr className="my-16 border-line" />
      </div>
      <Process steps={s.process} />
      <WhyUs settings={s} />
      <div className="container-page mt-16 flex flex-wrap gap-3">
        <ButtonLink href="/products">Browse products</ButtonLink>
        <ButtonLink href="/contact" variant="outline">
          Contact us
        </ButtonLink>
      </div>
    </>
  );
}

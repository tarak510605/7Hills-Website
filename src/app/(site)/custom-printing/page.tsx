import { Brush, Clock, Layers, Palette } from "lucide-react";
import type { Metadata } from "next";
import { ProductArt } from "@/components/product/cup-art";
import { PrintForm } from "@/components/printing/print-form";
import { PageHeader } from "@/components/site/breadcrumbs";
import { Reveal, Stagger, StaggerItem } from "@/components/ui/motion";
import { getCatalog, getPublicSettings } from "@/lib/data/catalog";
import { TURNSTILE_SITE_KEY } from "@/lib/env";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Custom printed paper cups with your logo",
  description: "Get paper cups printed with your logo and brand colours. Share your artwork, cup size and quantity and we'll reply with options and a quote.",
  alternates: { canonical: "/custom-printing" },
};

const STEPS = [
  { Icon: Brush, title: "Share your artwork", body: "Send your logo or design. Rough is fine to start; we'll tell you what we need for print." },
  { Icon: Palette, title: "Choose size & colours", body: "Pick the cup and the number of print colours. We'll suggest what works best for your design." },
  { Icon: Layers, title: "Approve a proof", body: "You see how the print sits on the cup before anything is produced." },
  { Icon: Clock, title: "Production & delivery", body: "We confirm the timeline with your quote. Printed orders need more time than plain cups." },
];

const SHOWCASE = [
  { color: "White", wall: "single" as const, top: 70, bottom: 50, height: 70 },
  { color: "Kraft", wall: "double" as const, top: 80, bottom: 56, height: 92 },
  { color: "Black", wall: "ripple" as const, top: 90, bottom: 60, height: 112 },
];

export default async function CustomPrintingPage() {
  const [{ products }, settings] = await Promise.all([getCatalog(), getPublicSettings()]);
  const sizeOptions = [...new Set(products.filter((p) => p.category.kind === "cup" && p.capacity_ml).map((p) => `${p.capacity_ml} ml`))];

  return (
    <>
      <PageHeader
        crumbs={[{ name: "Custom printing", href: "/custom-printing" }]}
        eyebrow="Custom printing"
        title="Cups that carry your brand"
        lead="Every takeaway cup is seen by your customer and everyone around them. Put your logo on it."
      />

      <section aria-label="Printed cup examples" className="container-page">
        <Stagger className="grid grid-cols-3 gap-3 sm:gap-5">
          {SHOWCASE.map((s) => (
            <StaggerItem key={s.color} className="paper-card overflow-hidden">
              <ProductArt spec={{ kind: "cup", print: "custom", ...s }} className="w-full" />
            </StaggerItem>
          ))}
        </Stagger>
        <p className="mt-3 text-center text-sm text-ink-muted">Illustrations. Your design, colours and finish will be confirmed on a proof.</p>
      </section>

      <section aria-labelledby="how-title" className="container-page py-16 sm:py-24">
        <Reveal>
          <h2 id="how-title" className="text-h2">
            How it works
          </h2>
        </Reveal>
        <Stagger as="ul" className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ Icon, title, body }, i) => (
            <StaggerItem as="li" key={title}>
              <div className="flex items-center gap-3">
                <span className="flex size-11 items-center justify-center rounded-full bg-hill-soft text-hill-ink">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-semibold text-ink-muted tnum">0{i + 1}</span>
              </div>
              <h3 className="mt-4 font-display text-xl">{title}</h3>
              <p className="mt-2 text-ink-soft">{body}</p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <section aria-labelledby="form-title" className="container-page grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h2 id="form-title" className="text-h2">
            Start a print enquiry
          </h2>
          <p className="mt-4 text-lead text-ink-soft">Tell us about the job. You don&apos;t need final artwork yet. A logo file and a rough quantity are enough for a first quote.</p>
          <ul className="mt-6 space-y-2 text-ink-soft">
            <li>• Accepted files: PDF, PNG, JPG, WEBP up to 4 MB</li>
            <li>• Vector files (PDF) print sharpest</li>
            <li>• Your files are stored privately and only used for this enquiry</li>
          </ul>
        </div>
        <PrintForm turnstileSiteKey={TURNSTILE_SITE_KEY} whatsappNumber={settings.company.whatsapp} sizeOptions={sizeOptions} />
      </section>
    </>
  );
}

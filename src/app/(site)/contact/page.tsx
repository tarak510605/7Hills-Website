import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import { fullAddress } from "@/components/site/footer";
import { PageHeader } from "@/components/site/breadcrumbs";
import { ButtonLink } from "@/components/ui/button";
import { getPublicSettings } from "@/lib/data/catalog";
import { waLink } from "@/lib/domain/whatsapp";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Contact",
  description: "Call, WhatsApp or email 7 Hills Paper Products, or send an enquiry for a quote on paper cups, plates and plastic cups.",
  alternates: { canonical: "/contact" },
};

export default async function ContactPage() {
  const s = await getPublicSettings();
  const c = s.company;
  const address = fullAddress(c);
  const wa = c.whatsapp ? waLink(c.whatsapp, "Hello 7 Hills, I have an enquiry.") : null;
  const card = "paper-card flex gap-4 p-5 sm:p-6";

  return (
    <>
      <PageHeader
        crumbs={[{ name: "Contact", href: "/contact" }]}
        eyebrow="Contact"
        title="Talk to us"
        lead="The quickest way to a quote is an enquiry list, but we're happy to hear from you however suits you."
      />
      <div className="container-page grid gap-5 md:grid-cols-2">
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={`${card} group`} data-interactive>
            <MessageCircle className="size-6 shrink-0 text-forest" aria-hidden />
            <div>
              <h2 className="font-display text-xl">WhatsApp</h2>
              <p className="mt-1 text-ink-soft tnum">{c.whatsapp}</p>
              <p className="mt-2 text-sm font-semibold text-forest group-hover:underline">Start a chat →</p>
            </div>
          </a>
        )}
        {c.phone && (
          <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className={`${card} group`} data-interactive>
            <Phone className="size-6 shrink-0 text-forest" aria-hidden />
            <div>
              <h2 className="font-display text-xl">Phone</h2>
              <p className="mt-1 text-ink-soft tnum">{c.phone}</p>
              <p className="mt-2 text-sm font-semibold text-forest group-hover:underline">Call now →</p>
            </div>
          </a>
        )}
        {c.email && (
          <a href={`mailto:${c.email}`} className={`${card} group`} data-interactive>
            <Mail className="size-6 shrink-0 text-forest" aria-hidden />
            <div className="min-w-0">
              <h2 className="font-display text-xl">Email</h2>
              <p className="mt-1 break-all text-ink-soft">{c.email}</p>
            </div>
          </a>
        )}
        {address && (
          <div className={card}>
            <MapPin className="size-6 shrink-0 text-forest" aria-hidden />
            <div>
              <h2 className="font-display text-xl">Address</h2>
              <address className="mt-1 not-italic text-ink-soft">{address}</address>
              {c.map_url && (
                <a href={c.map_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline">
                  Open in Maps <ExternalLink className="size-3.5" aria-hidden />
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )}
            </div>
          </div>
        )}
        {s.hours.length > 0 && (
          <div className={card}>
            <Clock className="size-6 shrink-0 text-forest" aria-hidden />
            <div>
              <h2 className="font-display text-xl">Business hours</h2>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1 text-ink-soft">
                {s.hours.map((h) => (
                  <div key={h.label} className="contents">
                    <dt>{h.label}</dt>
                    <dd className="tnum">{h.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
        )}
        <div className="paper-card flex flex-col justify-between gap-4 bg-forest p-6 text-paper md:col-span-2 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-2xl">Need a quote?</h2>
            <p className="mt-1 text-paper/80">Build an enquiry list with exact products and quantities. It&apos;s the fastest way to an accurate price.</p>
          </div>
          <ButtonLink href="/enquiry" variant="accent">
            Send an enquiry
          </ButtonLink>
        </div>
      </div>
    </>
  );
}

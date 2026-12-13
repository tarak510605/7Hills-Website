import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Link from "next/link";
import { LogoArt } from "@/components/brand/logo";
import { HillLines } from "@/components/brand/hill-lines";
import type { PublicSettings } from "@/lib/settings/schema";
import { waLink } from "@/lib/domain/whatsapp";
import { t } from "@/i18n";

export function fullAddress(c: PublicSettings["company"]): string {
  return [c.address_line, c.city, c.state, c.pincode].filter(Boolean).join(", ");
}

export function Footer({ settings }: { settings: PublicSettings }) {
  const c = settings.company;
  const address = fullAddress(c);
  const wa = c.whatsapp ? waLink(c.whatsapp, "Hello 7 Hills, I have an enquiry.") : null;
  const year = new Date().getFullYear();

  return (
    <footer className="cv-auto no-print relative mt-24 text-paper">
      <div className="bg-forest">
        {/* The logo's two hill lines, run out into a horizon across the top of the footer */}
        <HillLines className="block h-16 w-full sm:h-24" ridge="var(--footer-ridge)" olive="var(--color-hill)" />
        <div className="container-page grid gap-12 pb-10 pt-6 md:grid-cols-12">
          <div className="md:col-span-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex rounded-card bg-paper px-3 py-2">
                <LogoArt className="h-11 w-auto" weight={1.4} />
              </span>
              <div>
                <p className="font-display text-2xl">{c.name}</p>
              </div>
            </div>
            {c.tagline && <p className="mt-4 max-w-sm text-paper/80">{c.tagline}</p>}
            <p className="mt-6 max-w-sm text-sm text-paper/70">{t.footer.pricesNote}</p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 md:col-span-4">
            <div>
              <h2 className="eyebrow !text-hill">{t.footer.explore}</h2>
              <ul className="mt-4 space-y-2.5 text-paper/85">
                <li><Link className="hover:text-paper hover:underline" href="/products">{t.nav.products}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/cup-finder">{t.nav.cupFinder}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/compare">{t.cta.compare}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/guide">{t.nav.guide}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/custom-printing">{t.nav.customPrinting}</Link></li>
              </ul>
            </div>
            <div>
              <h2 className="eyebrow !text-hill">{t.footer.company}</h2>
              <ul className="mt-4 space-y-2.5 text-paper/85">
                <li><Link className="hover:text-paper hover:underline" href="/about">{t.nav.about}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/contact">{t.nav.contact}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/enquiry">{t.nav.enquiryList}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/privacy">{t.footer.privacy}</Link></li>
                <li><Link className="hover:text-paper hover:underline" href="/terms">{t.footer.terms}</Link></li>
              </ul>
            </div>
          </nav>

          <div className="md:col-span-4">
            <h2 className="eyebrow !text-hill">{t.nav.contact}</h2>
            <ul className="mt-4 space-y-3 text-paper/85">
              {address && (
                <li className="flex gap-3">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-hill" aria-hidden />
                  <span>{address}</span>
                </li>
              )}
              {c.phone && (
                <li className="flex gap-3">
                  <Phone className="mt-0.5 size-4 shrink-0 text-hill" aria-hidden />
                  <a className="hover:underline tnum" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}>{c.phone}</a>
                </li>
              )}
              {wa && (
                <li className="flex gap-3">
                  <MessageCircle className="mt-0.5 size-4 shrink-0 text-hill" aria-hidden />
                  <a className="hover:underline" href={wa} target="_blank" rel="noopener noreferrer">WhatsApp {c.whatsapp}</a>
                </li>
              )}
              {c.email && (
                <li className="flex gap-3">
                  <Mail className="mt-0.5 size-4 shrink-0 text-hill" aria-hidden />
                  <a className="break-all hover:underline" href={`mailto:${c.email}`}>{c.email}</a>
                </li>
              )}
              {!address && !c.phone && !c.email && !wa && (
                <li>
                  <Link className="underline" href="/enquiry">Send us an enquiry</Link> and we will get back to you.
                </li>
              )}
            </ul>
            {settings.hours.length > 0 && (
              <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm text-paper/75">
                {settings.hours.map((h) => (
                  <div key={h.label} className="contents">
                    <dt>{h.label}</dt>
                    <dd className="tnum">{h.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </div>
        <div className="border-t border-paper/15">
          <div className="container-page flex flex-col gap-2 py-6 text-sm text-paper/65 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {year} {c.name}
              {c.gstin && <span className="tnum"> · GSTIN {c.gstin}</span>}
            </p>
            <p>Prices shown exclude GST</p>
          </div>
        </div>
      </div>
    </footer>
  );
}

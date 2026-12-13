import Script from "next/script";
import { ActionBar } from "@/components/site/action-bar";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { MotionProvider } from "@/components/ui/motion";
import { Toaster } from "@/components/ui/toast";
import { getPublicSettings } from "@/lib/data/catalog";
import { waLink } from "@/lib/domain/whatsapp";
import { ANALYTICS, IS_DEMO } from "@/lib/env";
import { JsonLd, organizationJsonLd } from "@/lib/seo/jsonld";

/** Header, footer, mobile action bar and toasts around every public page (and the 404 page). */
export async function SiteShell({ children }: { children: React.ReactNode }) {
  const settings = await getPublicSettings();
  const wa = settings.company.whatsapp ? waLink(settings.company.whatsapp, "Hello 7 Hills, I have an enquiry.") : null;

  return (
    <MotionProvider>
      {IS_DEMO && (
        <div className="no-print bg-ink px-4 py-2 text-center text-xs font-medium text-paper">
          Preview mode: showing the <strong className="text-hill">SAMPLE</strong> catalogue. Connect Supabase to go live.
        </div>
      )}
      <Header whatsappHref={wa} />
      <main id="main" tabIndex={-1} className="pb-24 outline-none md:pb-0">
        {children}
      </main>
      <Footer settings={settings} />
      <ActionBar whatsappHref={wa} />
      <Toaster />
      <JsonLd data={organizationJsonLd(settings)} />
      {ANALYTICS.domain && ANALYTICS.src && (
        // Optional, cookie-free analytics (e.g. Plausible). Off unless both env vars are set.
        <Script defer data-domain={ANALYTICS.domain} src={ANALYTICS.src} strategy="afterInteractive" />
      )}
    </MotionProvider>
  );
}

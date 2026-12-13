import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import { SITE_URL } from "@/lib/env";
import "./globals.css";

// next/font downloads the font at build time and serves it from our own domain
// (self-hosted: no request to Google from the visitor's browser). One variable
// family: the width axis gives condensed display type and normal-width body type.
const archivo = Archivo({
  subsets: ["latin"],
  axes: ["wdth"],
  variable: "--font-archivo",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "7 Hills Paper Products: paper cups, plates & plastic cups in bulk",
    template: "%s · 7 Hills Paper Products",
  },
  description:
    "Manufacturer of paper cups in multiple sizes and GSM, paper plates and plastic cups. Browse specs, build an enquiry list and get a quote for bulk orders.",
  applicationName: "7 Hills Paper Products",
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f5f6f1",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: the admin's theme script sets data-admin-theme on <html>
    // before React loads. This only covers <html>'s own attributes, not its children.
    <html lang="en-IN" className={archivo.variable} suppressHydrationWarning>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}

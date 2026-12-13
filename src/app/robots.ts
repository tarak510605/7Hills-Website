import type { MetadataRoute } from "next";
import { IS_DEMO, SITE_URL } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  // A preview build without Supabase must never be indexed.
  if (IS_DEMO) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api", "/enquiry", "/compare", "/spec-sheet"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

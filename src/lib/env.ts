/** Central, typed access to environment variables. */

export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "");

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/**
 * Demo mode: when Supabase isn't configured the public site renders the
 * SAMPLE catalog from src/lib/data/sample-catalog.json so the design can be
 * reviewed locally. Enquiries are validated but not stored. Never used in
 * production because the build sets the Supabase variables.
 */
export const IS_DEMO = !SUPABASE_URL || !SUPABASE_ANON_KEY;

export const TURNSTILE_SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? "";

export const ANALYTICS = {
  domain: process.env.NEXT_PUBLIC_ANALYTICS_DOMAIN ?? "",
  src: process.env.NEXT_PUBLIC_ANALYTICS_SRC ?? "",
};

export const PRODUCT_IMAGE_BUCKET = "product-images";
export const ATTACHMENT_BUCKET = "enquiry-attachments";

export function publicImageUrl(path: string): string {
  if (/^https?:\/\//.test(path) || path.startsWith("/")) return path;
  return `${SUPABASE_URL}/storage/v1/object/public/${PRODUCT_IMAGE_BUCKET}/${path
    .split("/")
    .map(encodeURIComponent)
    .join("/")}`;
}

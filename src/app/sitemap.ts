import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/data/catalog";
import { productHref } from "@/lib/domain/specs";
import { IS_DEMO, SITE_URL } from "@/lib/env";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { categories, products } = await getCatalog();
  const now = new Date();
  const pages = ["", "/products", "/cup-finder", "/guide", "/custom-printing", "/about", "/contact", "/privacy", "/terms"].map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: now,
    changeFrequency: "weekly" as const,
    priority: p === "" ? 1 : p === "/products" ? 0.9 : 0.6,
  }));
  if (IS_DEMO) return pages; // never advertise sample products
  return [
    ...pages,
    ...categories.map((c) => ({ url: `${SITE_URL}/products/${c.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 })),
    ...products.map((p) => ({
      url: `${SITE_URL}${productHref(p)}`,
      lastModified: new Date(p.updated_at),
      changeFrequency: "weekly" as const,
      priority: 0.7,
      images: p.images.slice(0, 3).map((i) => i.url),
    })),
  ];
}

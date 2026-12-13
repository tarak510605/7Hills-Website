import { getProduct } from "@/lib/data/catalog";
import { formatCapacity } from "@/lib/domain/format";
import { WALL_LABEL } from "@/lib/domain/specs";
import { brandOgImage, OG_SIZE } from "@/lib/seo/og";

export const alt = "Product from 7 Hills Paper Products";
export const size = OG_SIZE;
export const contentType = "image/png";
export const revalidate = 3600;

export default async function ProductOg({ params }: { params: Promise<{ category: string; slug: string }> }) {
  const { category, slug } = await params;
  const p = await getProduct(category, slug);
  if (!p) return brandOgImage({ eyebrow: "Product", title: "7 Hills Paper Products" });
  const detail = [formatCapacity(p.capacity_ml), p.gsm ? `${p.gsm} GSM` : null, p.wall_type ? WALL_LABEL[p.wall_type] : null].filter(Boolean).join(", ");
  return brandOgImage({ eyebrow: p.category.name, title: p.name, detail: detail || (p.short_description ?? undefined) });
}

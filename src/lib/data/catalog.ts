import "server-only";
import { cache } from "react";
import { IS_DEMO } from "@/lib/env";
import { DEFAULT_PUBLIC_SETTINGS, mergePublicSettings, type PublicSettings } from "@/lib/settings/schema";
import { publicClient } from "@/lib/supabase/public";
import type { Catalog, CatalogProduct, Category, Product } from "@/types/catalog";
import { PRODUCT_SELECT, toCategory, toProduct, withCategory } from "./rows";
import sample from "./sample-catalog.json";

/**
 * Public catalog queries. Called while statically rendering pages, then
 * cached by Next.js until an admin save calls revalidatePath('/', 'layout')
 * (or the hourly ISR fallback kicks in).
 */

/**
 * In development every page view renders on the server and would ask Supabase
 * again (a few hundred ms per page). Keep the last answer for a short time so
 * moving between pages is quick. Admin saves clear it straight away. Production
 * never uses this: pages are static there and ISR does the caching.
 */
const DEV_TTL_MS = 30_000;
const devMemo = new Map<string, { at: number; value: Promise<unknown> }>();

function memoInDev<T>(key: string, load: () => Promise<T>): Promise<T> {
  if (process.env.NODE_ENV !== "development") return load();
  const hit = devMemo.get(key);
  if (hit && Date.now() - hit.at < DEV_TTL_MS) return hit.value as Promise<T>;
  const value = load();
  devMemo.set(key, { at: Date.now(), value });
  value.catch(() => devMemo.delete(key));
  return value;
}

/** Forget cached catalogue reads (called after admin saves). */
export function clearCatalogMemo() {
  devMemo.clear();
}

function sampleCatalog(): Catalog {
  const now = new Date(0).toISOString();
  const categories = sample.categories.map((c) => toCategory(c)).filter((c): c is Category => c !== null);
  const bySlug = new Map(categories.map((c) => [c.slug, c.id]));
  const products = sample.products
    .map((p) =>
      toProduct({
        ...p,
        category_id: bySlug.get(p.category) ?? "",
        // Demo mode shows samples so the design can be reviewed; they stay flagged.
        is_published: true,
        is_sample: true,
        seo_title: null,
        seo_description: null,
        created_at: now,
        updated_at: now,
        images: [],
        specs: p.specs.map((s, i) => ({ ...s, sort_order: i })),
        slabs: p.slabs.map((s, i) => ({ ...s, sort_order: i })),
      }),
    )
    .filter((p): p is Product => p !== null);
  return { categories, products: withCategory(products, categories) };
}

export const getCatalog = cache(async (): Promise<Catalog> => {
  if (IS_DEMO) return sampleCatalog();
  return memoInDev("catalog", loadCatalog);
});

async function loadCatalog(): Promise<Catalog> {
  const db = publicClient();
  const [cats, prods] = await Promise.all([
    db.from("categories").select("id,slug,name,description,kind,sort_order").order("sort_order"),
    db.from("products").select(PRODUCT_SELECT).order("sort_order"),
  ]);
  if (cats.error) throw new Error(`Could not load categories: ${cats.error.message}`);
  if (prods.error) throw new Error(`Could not load products: ${prods.error.message}`);
  const categories = (cats.data ?? []).map(toCategory).filter((c): c is Category => c !== null);
  const products = (prods.data ?? []).map(toProduct).filter((p): p is Product => p !== null);
  return { categories, products: withCategory(products, categories) };
}

export async function getCategory(slug: string): Promise<Category | null> {
  const { categories } = await getCatalog();
  return categories.find((c) => c.slug === slug) ?? null;
}

export async function getProduct(categorySlug: string, slug: string): Promise<CatalogProduct | null> {
  const { products } = await getCatalog();
  return products.find((p) => p.slug === slug && p.category.slug === categorySlug) ?? null;
}

export function relatedProducts(all: readonly CatalogProduct[], p: CatalogProduct, n = 4): CatalogProduct[] {
  const score = (o: CatalogProduct) =>
    (o.category_id === p.category_id ? 4 : 0) +
    o.usage_tags.filter((t) => p.usage_tags.includes(t)).length +
    (p.capacity_ml && o.capacity_ml ? Math.max(0, 3 - Math.abs(o.capacity_ml - p.capacity_ml) / 50) : 0);
  return all
    .filter((o) => o.id !== p.id)
    .map((o) => ({ o, s: score(o) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, n)
    .map((x) => x.o);
}

export const getPublicSettings = cache(async (): Promise<PublicSettings> => {
  if (IS_DEMO) return DEFAULT_PUBLIC_SETTINGS;
  return memoInDev("settings", loadPublicSettings);
});

async function loadPublicSettings(): Promise<PublicSettings> {
  const { data, error } = await publicClient().from("settings").select("key,value").eq("is_public", true);
  if (error) {
    console.error("Could not load settings; using defaults");
    return DEFAULT_PUBLIC_SETTINGS;
  }
  return mergePublicSettings((data ?? []) as Array<{ key: string; value: unknown }>);
}

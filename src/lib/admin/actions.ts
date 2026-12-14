"use server";

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { ATTACHMENT_BUCKET, PRODUCT_IMAGE_BUCKET } from "@/lib/env";
import { slugify } from "@/lib/domain/format";
import { IMPORT_COLUMNS, importRowSchema, productFormSchema, type ImportColumn } from "@/lib/domain/product-schema";
import { recentTelegramChats, sendTelegram, telegramConfigured } from "@/lib/notify/telegram";
import { emailProvider } from "@/lib/notify/email";
import { notificationsSchema, PUBLIC_SETTING_SCHEMAS, type PublicSettingKey } from "@/lib/settings/schema";
import { PRICE_MODES, PRICE_UNITS } from "@/types/catalog";
import { ENQUIRY_STATUSES } from "@/types/enquiry";
import { clearCatalogMemo } from "@/lib/data/catalog";
import { ownerOrError } from "./auth";

export type ActionResult<T = undefined> =
  | ({ ok: true } & (T extends undefined ? object : { data: T }))
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

/**
 * Purge the statically generated public site so admin edits appear within
 * seconds. On Netlify, revalidatePath also purges the CDN cache for these
 * pages (supported by the OpenNext adapter).
 */
function refreshPublicSite() {
  clearCatalogMemo();
  revalidatePath("/", "layout");
}

function friendlyDbError(message: string): string {
  if (/products_slug_key|duplicate key.*slug/.test(message)) return "Another product already uses this web address. Change the 'Web address' field.";
  if (/categories_slug_key/.test(message)) return "Another category already uses this web address.";
  if (/sample_never_published/.test(message)) return "Sample products can't be published. Switch off 'Sample product' first.";
  if (/price_required_when_shown/.test(message)) return "Enter a price, or set the price display to 'Request price'.";
  if (/violates foreign key.*products_category_id_fkey|update or delete on table "categories"/.test(message))
    return "This category still has products. Move or delete them first.";
  if (/not allowed|permission denied|row-level security/i.test(message)) return "You don't have permission to do that. Please sign in again.";
  return "Something went wrong while saving. Please try again.";
}

/* ════════════════ Products ════════════════ */

export async function saveProduct(input: unknown): Promise<ActionResult<{ id: string }>> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const parsed = productFormSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[i.path.join(".")] ??= i.message;
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors };
  }
  // A filled-in price is always shown; no price reads "Price on request".
  const p = { ...parsed.data, price_mode: parsed.data.price ? ("show" as const) : ("request" as const) };
  const db = auth.supabase;

  // Work out which image files are no longer used, to delete them after saving.
  const { data: before } = await db.from("product_images").select("path").eq("product_id", p.id);
  const keep = new Set(p.images.map((i) => i.path));
  const removed = ((before ?? []) as Array<{ path: string }>).map((r) => r.path).filter((path) => !keep.has(path));

  const { error } = await db.rpc("save_product", { p });
  if (error) return { ok: false, error: friendlyDbError(error.message) };

  await removeUnusedImageFiles(db, removed);
  refreshPublicSite();
  return { ok: true, data: { id: p.id } };
}

async function removeUnusedImageFiles(db: SupabaseClient, paths: string[]) {
  if (!paths.length) return;
  // A duplicated product may share image files; only delete files nothing references.
  const { data } = await db.from("product_images").select("path").in("path", paths);
  const stillUsed = new Set(((data ?? []) as Array<{ path: string }>).map((r) => r.path));
  const orphaned = paths.filter((p) => !stillUsed.has(p));
  if (orphaned.length) await db.storage.from(PRODUCT_IMAGE_BUCKET).remove(orphaned);
}

export async function setPublished(id: string, published: boolean): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { error } = await auth.supabase.from("products").update({ is_published: published }).eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  refreshPublicSite();
  return { ok: true };
}

export async function setFeatured(id: string, featured: boolean): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { error } = await auth.supabase.from("products").update({ is_featured: featured }).eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  refreshPublicSite();
  return { ok: true };
}

/** Soft delete: the product disappears from the site but can be restored ("Undo" or Recently deleted). */
export async function deleteProduct(id: string): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { error } = await auth.supabase.from("products").update({ deleted_at: new Date().toISOString(), is_published: false }).eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  refreshPublicSite();
  return { ok: true };
}

export async function restoreProduct(id: string): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { error } = await auth.supabase.from("products").update({ deleted_at: null }).eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  refreshPublicSite();
  return { ok: true };
}

/** Permanently removes a product that is already in "Recently deleted". */
export async function purgeProduct(id: string): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const db = auth.supabase;
  const { data: imgs } = await db.from("product_images").select("path").eq("product_id", id);
  const { error } = await db.from("products").delete().eq("id", id).not("deleted_at", "is", null);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  await removeUnusedImageFiles(db, ((imgs ?? []) as Array<{ path: string }>).map((i) => i.path));
  return { ok: true };
}

export async function duplicateProduct(id: string): Promise<ActionResult<{ id: string }>> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const db = auth.supabase;
  const { data: src } = await db
    .from("products")
    .select("*, specs:product_specs(label,value,sort_order), slabs:price_slabs(min_qty,max_qty,qty_unit,price::text,sort_order), images:product_images(path,alt,width,height,sort_order)")
    .eq("id", id)
    .maybeSingle();
  if (!src) return { ok: false, error: "Product not found." };
  const s = src as Record<string, unknown> & {
    slug: string;
    name: string;
    price: number | string | null;
    specs: Array<{ label: string; value: string; sort_order: number }>;
    slabs: Array<{ min_qty: number; max_qty: number | null; qty_unit: string; price: string; sort_order: number }>;
    images: Array<{ path: string; alt: string; width: number | null; height: number | null; sort_order: number }>;
  };
  const { data: slugs } = await db.from("products").select("slug").like("slug", `${s.slug}-copy%`);
  const taken = new Set(((slugs ?? []) as Array<{ slug: string }>).map((r) => r.slug));
  let slug = `${s.slug}-copy`;
  for (let n = 2; taken.has(slug); n++) slug = `${s.slug}-copy-${n}`;

  const newId = randomUUID();
  const { error } = await db.rpc("save_product", {
    p: {
      ...s,
      id: newId,
      slug,
      name: `${s.name} (copy)`.slice(0, 120),
      price: s.price == null ? null : String(s.price),
      is_published: false,
      is_featured: false,
      sort_order: null,
      specs: [...s.specs].sort((a, b) => a.sort_order - b.sort_order),
      slabs: [...s.slabs].sort((a, b) => a.sort_order - b.sort_order),
      images: [...s.images].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ ...i, id: randomUUID() })),
    },
  });
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  return { ok: true, data: { id: newId } };
}

export async function reorderProducts(ids: string[]): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const parsed = z.array(z.uuid()).max(2000).safeParse(ids);
  if (!parsed.success) return { ok: false, error: "Invalid order." };
  const { error } = await auth.supabase.rpc("reorder_products", { p_ids: parsed.data });
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  refreshPublicSite();
  return { ok: true };
}

const priceEditSchema = z.array(
  z.object({
    id: z.uuid(),
    price_mode: z.enum(PRICE_MODES),
    price: z.string().regex(/^\d{1,10}(\.\d{1,2})?$/).nullable(),
    price_unit: z.enum(PRICE_UNITS),
  }),
);

export async function bulkUpdatePrices(rows: unknown): Promise<ActionResult<{ updated: number }>> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const parsed = priceEditSchema.safeParse(rows);
  if (!parsed.success) return { ok: false, error: "Some prices are not valid numbers." };
  let updated = 0;
  const failed: string[] = [];
  for (const r of parsed.data) {
    // A filled-in price is always shown; clearing it shows "Price on request".
    const price_mode = r.price ? "show" : "request";
    const { error } = await auth.supabase.from("products").update({ price_mode, price: r.price, price_unit: r.price_unit }).eq("id", r.id);
    if (error) failed.push(r.id);
    else updated++;
  }
  refreshPublicSite();
  if (failed.length) return { ok: false, error: `${updated} saved, ${failed.length} could not be saved. Please try again.` };
  return { ok: true, data: { updated } };
}

/**
 * Bulk import. Rows are matched to existing products by name. New products get
 * every field (blank cells take the defaults) and go live. Existing products
 * only change the cells that had a value, so a short file, e.g. just name,
 * category and price, never wipes the rest. A filled-in price is always shown.
 */
export async function importProducts(rows: unknown): Promise<ActionResult<{ created: number; updated: number }>> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const parsed = z
    .array(z.object({ data: importRowSchema, provided: z.array(z.enum(IMPORT_COLUMNS as [ImportColumn, ...ImportColumn[]])) }))
    .max(1000)
    .safeParse(rows);
  if (!parsed.success) return { ok: false, error: "The data changed or is invalid. Please re-upload the file." };
  const db = auth.supabase;
  const { data: cats } = await db.from("categories").select("id,slug");
  const catId = new Map(((cats ?? []) as Array<{ id: string; slug: string }>).map((c) => [c.slug, c.id]));
  const { data: existing } = await db.from("products").select("id,slug,name,is_sample");
  const known = (existing ?? []) as Array<{ id: string; slug: string; name: string; is_sample: boolean }>;
  const byName = new Map(known.map((p) => [p.name.trim().toLowerCase(), p]));
  const slugs = new Set(known.map((p) => p.slug));
  /** "150-ml-coffee-cup", or "-2", "-3"… when that web address is already used by another product. */
  const freeSlug = (base: string) => {
    let s = base;
    for (let n = 2; slugs.has(s); n++) s = `${base}-${n}`;
    slugs.add(s);
    return s;
  };

  let created = 0;
  let updated = 0;
  for (const { data: r, provided } of parsed.data) {
    const category_id = catId.get(r.category);
    if (!category_id) return { ok: false, error: `Unknown category "${r.category}".` };
    const { category: _category, ...fields } = r;
    void _category;
    const hit = byName.get(r.name.trim().toLowerCase());
    let error: { message: string } | null = null;
    if (hit) {
      const patch: Record<string, unknown> = { category_id };
      // The name is how rows are matched, so an update never changes it (rename in the product editor).
      for (const key of provided) if (key !== "category" && key !== "name") patch[key] = fields[key];
      // A price that's filled in is per piece and always shown.
      if (provided.includes("price")) Object.assign(patch, { price_unit: "per_piece", price_mode: "show" });
      if (provided.includes("moq")) patch.moq_unit = "pieces";
      if (hit.is_sample) patch.is_published = false;
      ({ error } = await db.from("products").update(patch).eq("id", hit.id));
    } else {
      ({ error } = await db.from("products").insert({ ...fields, slug: freeSlug(fields.slug), category_id, id: randomUUID() }));
    }
    if (error) return { ok: false, error: `Row "${r.name}": ${friendlyDbError(error.message)} (${created + updated} rows were saved before this.)` };
    if (hit) updated++;
    else created++;
  }
  refreshPublicSite();
  return { ok: true, data: { created, updated } };
}

/* ════════════════ Categories ════════════════ */

const categoryInput = z.object({
  id: z.uuid().optional(),
  name: z.string().trim().min(2, "Name is required.").max(80),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use lowercase letters, numbers and dashes."),
  description: z.string().trim().max(600).nullable(),
  kind: z.enum(["cup", "plate", "plastic-cup", "other"]),
  sort_order: z.number().int(),
});

export async function saveCategory(input: unknown): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const parsed = categoryInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Invalid category." };
  const c = { ...parsed.data, slug: parsed.data.slug || slugify(parsed.data.name), description: parsed.data.description || null };
  const { error } = c.id ? await auth.supabase.from("categories").update(c).eq("id", c.id) : await auth.supabase.from("categories").insert(c);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  refreshPublicSite();
  return { ok: true };
}

export async function deleteCategory(id: string): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { count } = await auth.supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
  if (count) return { ok: false, error: `This category still has ${count} product(s), including deleted ones. Move or permanently delete them first.` };
  const { error } = await auth.supabase.from("categories").delete().eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  refreshPublicSite();
  return { ok: true };
}

/* ════════════════ Enquiries ════════════════ */

export async function updateEnquiry(id: string, patch: { status?: string; owner_notes?: string; is_read?: boolean }): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const parsed = z
    .object({ status: z.enum(ENQUIRY_STATUSES).optional(), owner_notes: z.string().max(5000).optional(), is_read: z.boolean().optional() })
    .safeParse(patch);
  if (!parsed.success) return { ok: false, error: "Invalid update." };
  const { error } = await auth.supabase.from("enquiries").update(parsed.data).eq("id", id);
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  revalidatePath("/admin", "layout");
  return { ok: true };
}

export async function artworkUrl(path: string): Promise<ActionResult<{ url: string }>> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  const { data, error } = await auth.supabase.storage.from(ATTACHMENT_BUCKET).createSignedUrl(path, 600, { download: true });
  if (error || !data) return { ok: false, error: "Could not open the file." };
  return { ok: true, data: { url: data.signedUrl } };
}

/* ════════════════ Settings ════════════════ */

export async function saveSetting(key: string, value: unknown): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  let parsedValue: unknown;
  let isPublic = true;
  if (key === "notifications") {
    const r = notificationsSchema.safeParse(value);
    if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Invalid notification settings." };
    parsedValue = r.data;
    isPublic = false;
  } else if (key in PUBLIC_SETTING_SCHEMAS) {
    const r = PUBLIC_SETTING_SCHEMAS[key as PublicSettingKey].safeParse(value);
    if (!r.success) {
      const i = r.error.issues[0];
      return { ok: false, error: i ? `${i.path.join(" › ") || "Value"}: ${i.message}` : "Invalid value." };
    }
    parsedValue = r.data;
  } else {
    return { ok: false, error: "Unknown setting." };
  }
  const { error } = await auth.supabase.from("settings").upsert({ key, value: parsedValue, is_public: isPublic });
  if (error) return { ok: false, error: friendlyDbError(error.message) };
  if (isPublic) refreshPublicSite();
  return { ok: true };
}

export async function testTelegram(chatId: string): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  if (!telegramConfigured()) return { ok: false, error: "TELEGRAM_BOT_TOKEN is not set in Netlify environment variables." };
  const r = await sendTelegram(chatId, "✅ 7 Hills website: Telegram alerts are working. New enquiries will appear here.");
  return r.ok ? { ok: true } : { ok: false, error: `Telegram said: ${r.error}` };
}

export async function findTelegramChats(): Promise<ActionResult<Array<{ id: string; title: string }>>> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  if (!telegramConfigured()) return { ok: false, error: "TELEGRAM_BOT_TOKEN is not set in Netlify environment variables." };
  try {
    return { ok: true, data: await recentTelegramChats() };
  } catch {
    return { ok: false, error: "Could not reach Telegram." };
  }
}

export async function testEmail(to: string): Promise<ActionResult> {
  const auth = await ownerOrError();
  if ("error" in auth) return { ok: false, error: auth.error };
  if (!z.email().safeParse(to).success) return { ok: false, error: "Enter a valid email address." };
  const r = await emailProvider().send({
    to: [to],
    subject: "7 Hills website: test email",
    html: "<p>Email notifications from your website are working.</p>",
    text: "Email notifications from your website are working.",
  });
  return r.ok ? { ok: true } : { ok: false, error: r.error ?? "Email failed." };
}

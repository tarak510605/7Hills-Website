import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { PRODUCT_SELECT, toCategory, toProduct } from "@/lib/data/rows";
import { mergePublicSettings, DEFAULT_NOTIFICATION_SETTINGS, notificationsSchema, type NotificationSettings, type PublicSettings } from "@/lib/settings/schema";
import { ENQUIRY_KINDS, ENQUIRY_STATUSES, type EnquiryRecord, type EnquiryStatus } from "@/types/enquiry";
import { QTY_UNITS, type Category, type Product } from "@/types/catalog";

export interface AdminProduct extends Product {
  deleted_at: string | null;
}

export async function adminCategories(db: SupabaseClient): Promise<Category[]> {
  const { data } = await db.from("categories").select("id,slug,name,description,kind,sort_order").order("sort_order");
  return (data ?? []).map(toCategory).filter((c): c is Category => c !== null);
}

export async function adminProducts(db: SupabaseClient, opts: { deleted?: boolean } = {}): Promise<AdminProduct[]> {
  let q = db.from("products").select(`${PRODUCT_SELECT}, deleted_at`).order("sort_order").order("name");
  q = opts.deleted ? q.not("deleted_at", "is", null) : q.is("deleted_at", null);
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown[]).flatMap((row) => {
    const p = toProduct(row);
    return p ? [{ ...p, deleted_at: (row as { deleted_at: string | null }).deleted_at }] : [];
  });
}

export async function adminProduct(db: SupabaseClient, id: string): Promise<AdminProduct | null> {
  const { data } = await db.from("products").select(`${PRODUCT_SELECT}, deleted_at`).eq("id", id).maybeSingle();
  if (!data) return null;
  const p = toProduct(data);
  return p ? { ...p, deleted_at: (data as unknown as { deleted_at: string | null }).deleted_at } : null;
}

/* ── Enquiries ───────────────────────────────────────────── */

const itemRow = z.object({
  id: z.string(),
  product_id: z.string().nullable(),
  product_name: z.string(),
  product_slug: z.string().nullable(),
  quantity: z.number(),
  unit: z.enum(QTY_UNITS),
  note: z.string().nullable(),
  sort_order: z.number().catch(0),
});

const enquiryRow = z.object({
  id: z.string(),
  reference: z.string(),
  kind: z.enum(ENQUIRY_KINDS),
  status: z.enum(ENQUIRY_STATUSES),
  is_read: z.boolean(),
  name: z.string(),
  company: z.string().nullable(),
  phone: z.string(),
  email: z.string(),
  city: z.string(),
  gstin: z.string().nullable(),
  message: z.string().nullable(),
  consent_at: z.string(),
  print_cup_size: z.string().nullable(),
  print_quantity: z.string().nullable(),
  print_colors: z.string().nullable(),
  print_timeline: z.string().nullable(),
  artwork_path: z.string().nullable(),
  owner_notes: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
  items: z.array(itemRow).catch([]),
});

const ENQUIRY_SELECT = "*, items:enquiry_items(id,product_id,product_name,product_slug,quantity,unit,note,sort_order)";

export interface EnquiryFilters {
  status?: EnquiryStatus | "all";
  kind?: "catalog" | "custom_print" | "all";
  q?: string;
  page?: number;
}

export const ENQUIRY_PAGE_SIZE = 25;

export async function adminEnquiries(db: SupabaseClient, f: EnquiryFilters): Promise<{ rows: EnquiryRecord[]; total: number }> {
  const page = Math.max(1, f.page ?? 1);
  let q = db
    .from("enquiries")
    .select(ENQUIRY_SELECT, { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * ENQUIRY_PAGE_SIZE, page * ENQUIRY_PAGE_SIZE - 1);
  if (f.status && f.status !== "all") q = q.eq("status", f.status);
  if (f.kind && f.kind !== "all") q = q.eq("kind", f.kind);
  const term = f.q?.trim().replace(/[%,()]/g, " ").slice(0, 60);
  if (term) {
    const like = `%${term}%`;
    q = q.or(`reference.ilike.${like},name.ilike.${like},company.ilike.${like},phone.ilike.${like},email.ilike.${like},city.ilike.${like}`);
  }
  const { data, count, error } = await q;
  if (error) throw new Error(error.message);
  return { rows: parseEnquiries(data ?? []), total: count ?? 0 };
}

export function parseEnquiries(rows: unknown[]): EnquiryRecord[] {
  return rows.flatMap((r) => {
    const p = enquiryRow.safeParse(r);
    if (!p.success) return [];
    return [{ ...p.data, items: p.data.items.sort((a, b) => a.sort_order - b.sort_order) }];
  });
}

export async function adminEnquiry(db: SupabaseClient, id: string): Promise<EnquiryRecord | null> {
  const { data } = await db.from("enquiries").select(ENQUIRY_SELECT).eq("id", id).maybeSingle();
  return data ? (parseEnquiries([data])[0] ?? null) : null;
}

export async function unreadCount(db: SupabaseClient): Promise<number> {
  const { count } = await db.from("enquiries").select("id", { count: "exact", head: true }).eq("is_read", false);
  return count ?? 0;
}

/* ── Settings ────────────────────────────────────────────── */

export async function adminSettings(db: SupabaseClient): Promise<{ pub: PublicSettings; notifications: NotificationSettings }> {
  const { data } = await db.from("settings").select("key,value");
  const rows = (data ?? []) as Array<{ key: string; value: unknown }>;
  const n = notificationsSchema.safeParse(rows.find((r) => r.key === "notifications")?.value);
  return { pub: mergePublicSettings(rows), notifications: n.success ? n.data : DEFAULT_NOTIFICATION_SETTINGS };
}

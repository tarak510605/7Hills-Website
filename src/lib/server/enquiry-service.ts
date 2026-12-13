import "server-only";
import { formatDateTimeIST, formatInt } from "@/lib/domain/format";
import { makeReference, type CatalogEnquiry, type CustomPrintEnquiry } from "@/lib/domain/enquiry-schema";
import { QTY_UNIT_LABEL } from "@/lib/domain/price";
import { IS_DEMO, SITE_URL } from "@/lib/env";
import { emailProvider } from "@/lib/notify/email";
import { escapeTelegram, sendTelegram } from "@/lib/notify/telegram";
import { DEFAULT_NOTIFICATION_SETTINGS, notificationsSchema, type NotificationSettings } from "@/lib/settings/schema";
import { serviceClient } from "@/lib/supabase/service";
import type { QtyUnit } from "@/types/catalog";

export interface ResolvedItem {
  product_id: string | null;
  product_name: string;
  product_slug: string | null;
  category_slug: string | null;
  quantity: number;
  unit: QtyUnit;
  note: string | null;
}

type Contact = Pick<CatalogEnquiry, "name" | "company" | "phone" | "email" | "city" | "gstin" | "message">;

export interface NewEnquiry {
  kind: "catalog" | "custom_print";
  contact: Contact;
  items: ResolvedItem[];
  print?: Pick<CustomPrintEnquiry, "cupSize" | "quantity" | "colors" | "timeline">;
  artworkPath?: string | null;
}

/** Look up submitted product ids among PUBLISHED products and snapshot their names. Unknown ids are dropped. */
export async function resolveItems(items: CatalogEnquiry["items"]): Promise<ResolvedItem[]> {
  if (!items.length) return [];
  const ids = [...new Set(items.map((i) => i.productId))];
  let found = new Map<string, { name: string; slug: string; category: string | null }>();
  if (IS_DEMO) {
    const sample = (await import("@/lib/data/sample-catalog.json")).default;
    found = new Map(sample.products.map((p) => [p.id, { name: p.name, slug: p.slug, category: p.category }]));
  } else {
    const { data, error } = await serviceClient()
      .from("products")
      .select("id,name,slug,categories(slug)")
      .in("id", ids.filter((id) => /^[0-9a-f-]{36}$/i.test(id)))
      .eq("is_published", true)
      .is("deleted_at", null);
    if (error) throw new Error("Could not look up products");
    for (const row of (data ?? []) as Array<{ id: string; name: string; slug: string; categories: { slug: string } | { slug: string }[] | null }>) {
      const cat = Array.isArray(row.categories) ? row.categories[0] : row.categories;
      found.set(row.id, { name: row.name, slug: row.slug, category: cat?.slug ?? null });
    }
  }
  return items.flatMap((i) => {
    const p = found.get(i.productId);
    return p
      ? [{ product_id: i.productId, product_name: p.name, product_slug: p.slug, category_slug: p.category, quantity: i.quantity, unit: i.unit, note: i.note ?? null }]
      : [];
  });
}

export async function loadNotificationSettings(): Promise<NotificationSettings> {
  if (IS_DEMO) return DEFAULT_NOTIFICATION_SETTINGS;
  const { data } = await serviceClient().from("settings").select("value").eq("key", "notifications").maybeSingle();
  const parsed = notificationsSchema.safeParse((data as { value?: unknown } | null)?.value);
  return parsed.success ? parsed.data : DEFAULT_NOTIFICATION_SETTINGS;
}

/** Inserts the enquiry and its lines. Returns the public reference number. */
export async function saveEnquiry(e: NewEnquiry): Promise<{ id: string | null; reference: string }> {
  if (IS_DEMO) return { id: null, reference: makeReference() };
  const db = serviceClient();
  for (let attempt = 0; attempt < 4; attempt++) {
    const reference = makeReference();
    const { data, error } = await db
      .from("enquiries")
      .insert({
        reference,
        kind: e.kind,
        name: e.contact.name,
        company: e.contact.company ?? null,
        phone: e.contact.phone,
        // The column predates optional email; "" means none was given.
        email: e.contact.email ?? "",
        city: e.contact.city,
        gstin: e.contact.gstin ?? null,
        message: e.contact.message ?? null,
        consent_at: new Date().toISOString(),
        print_cup_size: e.print?.cupSize ?? null,
        print_quantity: e.print?.quantity ?? null,
        print_colors: e.print?.colors ?? null,
        print_timeline: e.print?.timeline ?? null,
        artwork_path: e.artworkPath ?? null,
      })
      .select("id")
      .single();
    if (error?.code === "23505") continue; // reference collision, try again
    if (error || !data) throw new Error("Could not save enquiry");
    const id = (data as { id: string }).id;
    if (e.items.length) {
      const { error: itemsError } = await db.from("enquiry_items").insert(
        e.items.map((it, i) => ({
          enquiry_id: id,
          product_id: it.product_id,
          product_name: it.product_name,
          product_slug: it.product_slug,
          quantity: it.quantity,
          unit: it.unit,
          note: it.note,
          sort_order: i,
        })),
      );
      if (itemsError) {
        await db.from("enquiries").delete().eq("id", id);
        throw new Error("Could not save enquiry items");
      }
    }
    return { id, reference };
  }
  throw new Error("Could not allocate a reference number");
}

/* ── Notifications ─────────────────────────────────────────── */

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

function itemLines(items: ResolvedItem[]): string[] {
  return items.map((it) => {
    const u = QTY_UNIT_LABEL[it.unit];
    return `${it.product_name} × ${formatInt(it.quantity)} ${it.quantity === 1 ? u.one : u.many}${it.note ? ` (note: ${it.note})` : ""}`;
  });
}

function shell(title: string, body: string): string {
  return `<!doctype html><html><body style="margin:0;background:#f7f1e6;font-family:Arial,Helvetica,sans-serif;color:#17271f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table role="presentation" width="100%" style="max-width:560px;background:#fffcf6;border-radius:16px;border:1px solid #ddcdb2">
<tr><td style="padding:24px 28px;border-bottom:3px solid #1f3d2c"><strong style="font-family:Georgia,serif;font-size:22px">7 Hills</strong>
<span style="font-size:11px;letter-spacing:2px;color:#535e55"> PAPER PRODUCTS</span></td></tr>
<tr><td style="padding:24px 28px"><h1 style="font-family:Georgia,serif;font-weight:normal;font-size:22px;margin:0 0 16px">${title}</h1>${body}</td></tr>
</table></td></tr></table></body></html>`;
}

function detailsTable(rows: Array<[string, string | undefined | null]>): string {
  return `<table role="presentation" style="width:100%;border-collapse:collapse;font-size:14px">${rows
    .filter(([, v]) => v)
    .map(([k, v]) => `<tr><td style="padding:6px 0;color:#535e55;width:38%;vertical-align:top">${esc(k)}</td><td style="padding:6px 0;font-weight:bold">${esc(v ?? "")}</td></tr>`)
    .join("")}</table>`;
}

export interface NotifyResult {
  ownerEmail: boolean;
  visitorEmail: boolean;
  telegram: boolean;
}

export async function notifyEnquiry(e: NewEnquiry, reference: string): Promise<NotifyResult> {
  const settings = await loadNotificationSettings();
  const mail = emailProvider();
  const lines = itemLines(e.items);
  const c = e.contact;
  const when = formatDateTimeIST(new Date().toISOString());
  const adminUrl = `${SITE_URL}/admin/enquiries`;
  const kindLabel = e.kind === "custom_print" ? "Custom print enquiry" : "Enquiry";

  const printRows: Array<[string, string | undefined | null]> = e.print
    ? [
        ["Cup size", e.print.cupSize],
        ["Quantity", e.print.quantity],
        ["Colours", e.print.colors],
        ["Timeline", e.print.timeline],
        ["Artwork", e.artworkPath ? "Attached (open in admin)" : "None"],
      ]
    : [];

  const ownerHtml = shell(
    `${kindLabel} ${esc(reference)}`,
    `${detailsTable([["Name", c.name], ["Company", c.company], ["Phone", c.phone], ["Email", c.email], ["City", c.city], ["GSTIN", c.gstin], ["Received", when], ...printRows])}
${lines.length ? `<h2 style="font-size:15px;margin:20px 0 8px">Products</h2><ol style="padding-left:18px;font-size:14px;line-height:1.6">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>` : ""}
${c.message ? `<h2 style="font-size:15px;margin:20px 0 8px">Message</h2><p style="font-size:14px;white-space:pre-line">${esc(c.message)}</p>` : ""}
<p style="margin-top:24px"><a href="${adminUrl}" style="background:#1f3d2c;color:#f7f1e6;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:bold">Open in admin</a></p>`,
  );
  const ownerText = [
    `${kindLabel} ${reference} (${when})`,
    `${c.name}${c.company ? `, ${c.company}` : ""} · ${c.phone}${c.email ? ` · ${c.email}` : ""} · ${c.city}`,
    ...printRows.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`),
    ...lines.map((l, i) => `${i + 1}. ${l}`),
    c.message ? `Message: ${c.message}` : "",
    adminUrl,
  ]
    .filter(Boolean)
    .join("\n");

  const visitorHtml = shell(
    `Thank you, ${esc(c.name.split(" ")[0] ?? c.name)}. We have your enquiry.`,
    `<p style="font-size:15px;line-height:1.6">Your reference number is <strong>${esc(reference)}</strong>. We will get back to you personally with a quote, usually by phone or WhatsApp.</p>
${lines.length ? `<h2 style="font-size:15px;margin:20px 0 8px">What you asked about</h2><ol style="padding-left:18px;font-size:14px;line-height:1.6">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ol>` : ""}
${printRows.length ? detailsTable(printRows) : ""}
<p style="font-size:13px;color:#535e55;margin-top:24px">You received this email because you sent an enquiry on ${esc(SITE_URL.replace(/^https?:\/\//, ""))}. If that wasn't you, you can ignore it.</p>`,
  );
  const visitorText = `Thank you, ${c.name}. Your reference number is ${reference}. We will get back to you personally with a quote.\n\n${lines.join("\n")}`;

  const tg = [
    `<b>New ${escapeTelegram(kindLabel.toLowerCase())}</b> · ${escapeTelegram(reference)}`,
    `${escapeTelegram(c.name)}${c.company ? `, ${escapeTelegram(c.company)}` : ""}`,
    `📞 ${escapeTelegram(c.phone)} · ${escapeTelegram(c.city)}`,
    ...lines.map((l) => `• ${escapeTelegram(l)}`),
    ...(e.print ? [`Print: ${escapeTelegram(e.print.cupSize)} · ${escapeTelegram(e.print.quantity)}`] : []),
    c.message ? `💬 ${escapeTelegram(c.message.slice(0, 500))}` : "",
    adminUrl,
  ]
    .filter(Boolean)
    .join("\n");

  const withTimeout = <T,>(p: Promise<T>, fallback: T) => Promise.race([p, new Promise<T>((r) => setTimeout(() => r(fallback), 9000))]);
  const fail = { ok: false };

  const [owner, visitor, telegram] = await Promise.all([
    settings.emails.length
      ? withTimeout(mail.send({ to: settings.emails, subject: `${kindLabel} ${reference} from ${c.name}`, html: ownerHtml, text: ownerText, replyTo: c.email || undefined }).catch(() => fail), fail)
      : Promise.resolve(fail),
    settings.send_visitor_confirmation && c.email
      ? withTimeout(mail.send({ to: [c.email], subject: `We received your enquiry (${reference})`, html: visitorHtml, text: visitorText }).catch(() => fail), fail)
      : Promise.resolve(fail),
    settings.telegram_chat_id ? withTimeout(sendTelegram(settings.telegram_chat_id, tg).catch(() => fail), fail) : Promise.resolve(fail),
  ]);

  if (!owner.ok && !telegram.ok && !IS_DEMO) console.warn(`[enquiry] ${reference}: owner was not notified (check email/Telegram settings)`);
  return { ownerEmail: owner.ok, visitorEmail: visitor.ok, telegram: telegram.ok };
}

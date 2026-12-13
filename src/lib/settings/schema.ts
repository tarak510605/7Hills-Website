import { z } from "zod";
import { PRICE_MODES, PRICE_UNITS } from "@/types/catalog";

/**
 * Site settings are stored as key → JSON rows in the `settings` table.
 * Each key has a schema and a default. Unknown or invalid values fall back
 * to defaults so a typo in the admin can never break the public site.
 *
 * Content-honesty rule: facts about the business (address, years, capacity,
 * certifications, clients) default to EMPTY and are hidden until filled in.
 */

const trimmed = (max: number) => z.string().trim().max(max);

export const companySchema = z.object({
  name: trimmed(120).min(1),
  tagline: trimmed(200),
  about_story: trimmed(4000),
  address_line: trimmed(300),
  city: trimmed(80),
  state: trimmed(80),
  pincode: trimmed(12),
  phone: trimmed(30),
  whatsapp: trimmed(30),
  email: z.union([z.literal(""), z.email().max(200)]),
  map_url: z.union([z.literal(""), z.url().max(1000)]),
  gstin: trimmed(20),
  years_in_business: z.number().int().min(0).max(200).nullable(),
  capacity_note: trimmed(300),
  food_safety_note: trimmed(600),
});

export const hoursSchema = z.array(z.object({ label: trimmed(60), value: trimmed(80) })).max(10);

export const pricingSchema = z.object({
  hide_all_prices: z.boolean(),
  default_price_mode: z.enum(PRICE_MODES),
  default_price_unit: z.enum(PRICE_UNITS),
});

export const faqSchema = z.array(z.object({ q: trimmed(200).min(1), a: trimmed(1500).min(1) })).max(30);

export const pointsSchema = z.array(z.object({ title: trimmed(100).min(1), body: trimmed(500) })).max(12);

export const trustSchema = z.object({
  certifications: z.array(z.object({ name: trimmed(120).min(1), note: trimmed(300) })).max(20),
  clients: z.array(trimmed(120).min(1)).max(40),
});

/** Private: never exposed to anonymous visitors (RLS: is_public = false). */
export const notificationsSchema = z.object({
  emails: z.array(z.email()).max(5),
  telegram_chat_id: trimmed(40),
  send_visitor_confirmation: z.boolean(),
});

export type CompanySettings = z.infer<typeof companySchema>;
export type HoursSettings = z.infer<typeof hoursSchema>;
export type PricingSettings = z.infer<typeof pricingSchema>;
export type FaqSettings = z.infer<typeof faqSchema>;
export type PointsSettings = z.infer<typeof pointsSchema>;
export type TrustSettings = z.infer<typeof trustSchema>;
export type NotificationSettings = z.infer<typeof notificationsSchema>;

export interface PublicSettings {
  company: CompanySettings;
  hours: HoursSettings;
  pricing: PricingSettings;
  faq: FaqSettings;
  why_us: PointsSettings;
  process: PointsSettings;
  trust: TrustSettings;
}

export const PUBLIC_SETTING_SCHEMAS = {
  company: companySchema,
  hours: hoursSchema,
  pricing: pricingSchema,
  faq: faqSchema,
  why_us: pointsSchema,
  process: pointsSchema,
  trust: trustSchema,
} as const;

export type PublicSettingKey = keyof typeof PUBLIC_SETTING_SCHEMAS;

export const DEFAULT_PUBLIC_SETTINGS: PublicSettings = {
  company: {
    name: "7 Hills Paper Products",
    tagline: "Paper cups, plates and plastic cups, made to spec and supplied in bulk.",
    about_story: "",
    address_line: "",
    city: "",
    state: "",
    pincode: "",
    phone: "",
    whatsapp: "",
    email: "",
    map_url: "",
    gstin: "",
    years_in_business: null,
    capacity_note: "",
    food_safety_note: "",
  },
  hours: [],
  pricing: { hide_all_prices: false, default_price_mode: "request", default_price_unit: "per_1000" },
  // OWNER REVIEW: generic, claim-free answers. Edit them in Admin → Settings → FAQ.
  faq: [
    {
      q: "What is the minimum order quantity?",
      a: "Each product page shows its minimum order. If you need a smaller trial quantity, mention it in your enquiry and we will tell you what is possible.",
    },
    {
      q: "How long does an order take?",
      a: "It depends on the product and the quantity. Plain stock items are usually quicker than custom-printed orders. Each product page shows a typical lead time, and we confirm dates with your quote.",
    },
    {
      q: "Do you deliver to my city?",
      a: "Tell us your delivery city in the enquiry. We will confirm delivery options and any charges together with your quote.",
    },
    {
      q: "Can I get samples before ordering?",
      a: "Ask for samples in your enquiry, listing the products you are considering. We will let you know what we can send and how.",
    },
    {
      q: "Can you print our logo on cups?",
      a: "Yes, we take custom printing enquiries. Share your artwork, cup size, quantity and colours on the Custom Printing page and we will reply with options.",
    },
    {
      q: "Are the prices on the website final?",
      a: "Prices shown are indicative, exclude GST and depend on quantity. We confirm the final price in your quote.",
    },
  ],
  // OWNER REVIEW: points describe how we work, not unverified claims.
  why_us: [
    {
      title: "Specs you can check",
      body: "Every product lists its capacity, GSM, wall type, dimensions and pack size, so you know exactly what you are ordering.",
    },
    {
      title: "Plain or printed",
      body: "Choose from stock designs or send us your artwork for cups printed with your brand.",
    },
    {
      title: "Priced for your volume",
      body: "Quotes are based on the quantity you actually need. Bigger, regular orders get better rates.",
    },
    {
      title: "A real person replies",
      body: "Your enquiry goes straight to us. We follow up by phone, email or WhatsApp, whichever suits you.",
    },
  ],
  // OWNER REVIEW: a general description of paper cup production.
  process: [
    { title: "Board", body: "Food-grade paperboard is selected by GSM for the cup's size and use." },
    { title: "Print", body: "Plain, stock designs or your own artwork, printed before forming." },
    { title: "Form", body: "Blanks are cut, wrapped, sealed and the base is fitted and curled at the rim." },
    { title: "Check & pack", body: "Cups are checked, counted into sleeves and packed in cartons." },
  ],
  trust: { certifications: [], clients: [] },
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  emails: [],
  telegram_chat_id: "",
  send_visitor_confirmation: true,
};

/** Parse raw settings rows into typed settings, falling back key-by-key. */
export function mergePublicSettings(rows: ReadonlyArray<{ key: string; value: unknown }>): PublicSettings {
  const out: PublicSettings = structuredClone(DEFAULT_PUBLIC_SETTINGS);
  for (const row of rows) {
    if (!(row.key in PUBLIC_SETTING_SCHEMAS)) continue;
    const key = row.key as PublicSettingKey;
    const parsed = PUBLIC_SETTING_SCHEMAS[key].safeParse(row.value);
    if (parsed.success) {
      (out as unknown as Record<PublicSettingKey, unknown>)[key] = parsed.data;
    }
  }
  return out;
}

import { z } from "zod";
import { QTY_UNITS } from "@/types/catalog";

/**
 * Validation shared by the browser forms (react-hook-form) and the server
 * route handlers. The server always re-validates; never trust the client.
 */

export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const phone = z
  .string()
  .trim()
  .min(1, "Please enter a phone number.")
  .max(20, "That phone number looks too long.")
  .refine((v) => /^[+\d][\d\s-]*$/.test(v), "Use digits only, with an optional + country code.")
  .refine((v) => {
    const digits = v.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 13;
  }, "Please enter a 10-digit mobile number (country code optional).");

const optionalText = (max: number, msg?: string) =>
  z
    .string()
    .trim()
    .max(max, msg ?? `Please keep this under ${max} characters.`)
    .optional()
    .transform((v) => (v ? v : undefined));

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name.").max(100, "Please shorten your name."),
  company: optionalText(120),
  phone,
  /** Optional: most buyers are answered by phone or WhatsApp. Given, it gets them an emailed copy. */
  email: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? v : undefined))
    .pipe(z.email("Please enter a valid email address, or leave it empty.").max(254).optional()),
  city: z.string().trim().min(2, "Which city should we deliver to?").max(80),
  gstin: z
    .string()
    .trim()
    .toUpperCase()
    .optional()
    .refine((v) => !v || GSTIN_RE.test(v), "That GSTIN doesn't look right (15 characters, e.g. 36ABCDE1234F1Z5).")
    .transform((v) => (v ? v : undefined)),
  message: optionalText(2000, "Please keep your message under 2,000 characters."),
  consent: z.literal(true, { error: "Please agree so we can contact you about this enquiry." }),
  /** Honeypot. Real people never see or fill this field. */
  website: z.string().max(0).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

export const enquiryItemSchema = z.object({
  productId: z.string().trim().min(1).max(64),
  quantity: z
    .number({ error: "Enter a quantity." })
    .int("Use whole numbers.")
    .min(1, "Quantity must be at least 1.")
    .max(100_000_000, "That quantity is too large. Mention it in your message instead."),
  unit: z.enum(QTY_UNITS),
  note: optionalText(300, "Please keep notes under 300 characters."),
});

/** Products are optional: a general enquiry just needs a message. */
export const catalogEnquirySchema = contactSchema
  .extend({
    items: z.array(enquiryItemSchema).max(50, "Please send at most 50 products in one enquiry.").default([]),
  })
  .refine((v) => v.items.length > 0 || (v.message?.length ?? 0) >= 10, {
    path: ["message"],
    message: "Add products to your list, or tell us what you need (at least a sentence).",
  });

export const customPrintSchema = contactSchema.extend({
  cupSize: z.string().trim().min(1, "Which cup size?").max(80),
  quantity: z.string().trim().min(1, "Roughly how many cups?").max(80),
  colors: optionalText(80),
  timeline: optionalText(80),
});

export type ContactInput = z.input<typeof contactSchema>;
export type CatalogEnquiryInput = z.input<typeof catalogEnquirySchema>;
export type CatalogEnquiry = z.output<typeof catalogEnquirySchema>;
export type CustomPrintInput = z.input<typeof customPrintSchema>;
export type CustomPrintEnquiry = z.output<typeof customPrintSchema>;

/* ── Artwork upload rules ─────────────────────────────────── */

/** Netlify buffers function payloads up to 6 MB (≈4.5 MB binary), so 4 MB is the safe ceiling. */
export const ARTWORK_MAX_BYTES = 4 * 1024 * 1024;
export const ARTWORK_TYPES = {
  "application/pdf": "pdf",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const;
export type ArtworkMime = keyof typeof ARTWORK_TYPES;

export function checkArtworkMeta(file: { size: number; type: string }): string | null {
  if (!(file.type in ARTWORK_TYPES)) return "Please upload a PDF, PNG, JPG or WEBP file.";
  if (file.size > ARTWORK_MAX_BYTES) return "Files must be 4 MB or smaller. Send larger files after we reply.";
  if (file.size === 0) return "That file is empty.";
  return null;
}

/** Verify the file's real type from its first bytes (don't trust the browser's label). */
export function sniffArtworkType(bytes: Uint8Array): ArtworkMime | null {
  const starts = (sig: number[], offset = 0) => sig.every((b, i) => bytes[offset + i] === b);
  if (starts([0x25, 0x50, 0x44, 0x46])) return "application/pdf"; // %PDF
  if (starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (starts([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (starts([0x52, 0x49, 0x46, 0x46]) && starts([0x57, 0x45, 0x42, 0x50], 8)) return "image/webp";
  return null;
}

/* ── Reference numbers ────────────────────────────────────── */

const REF_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // no 0/O/1/I

/** e.g. "7H-261210-K4Q9" (date in IST + 4 random characters). */
export function makeReference(now = new Date(), random: (n: number) => Uint8Array = randomBytes): string {
  const ist = new Date(now.getTime() + 5.5 * 60 * 60 * 1000);
  const yymmdd = ist.toISOString().slice(2, 10).replace(/-/g, "");
  const bytes = random(4);
  let suffix = "";
  for (const b of bytes) suffix += REF_ALPHABET[b % REF_ALPHABET.length];
  return `7H-${yymmdd}-${suffix}`;
}

function randomBytes(n: number): Uint8Array {
  const a = new Uint8Array(n);
  crypto.getRandomValues(a);
  return a;
}

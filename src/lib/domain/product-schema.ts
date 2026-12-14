import { z } from "zod";
import {
  PRICE_MODES,
  PRICE_UNITS,
  PRINT_TYPES,
  QTY_UNITS,
  TEMPERATURES,
  USAGE_TAGS,
  WALL_TYPES,
} from "@/types/catalog";
import { isValidMoney, normaliseMoneyInput, slugify } from "./format";
import { pricePerPiece } from "./price";
import { quantityInPieces } from "./specs";

/**
 * Validation for the admin product editor, the bulk import and the
 * save_product RPC. Messages are written for a non-technical owner.
 */

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const optText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} is too long (max ${max} characters).`)
    .nullable()
    .transform((v) => (v ? v : null));

const optInt = (label: string, min: number, max: number) =>
  z
    .number({ error: `${label} must be a number.` })
    .int(`${label} must be a whole number.`)
    .min(min, `${label} must be at least ${min}.`)
    .max(max, `${label} looks too large.`)
    .nullable();

const optMm = (label: string) =>
  z.number({ error: `${label} must be a number.` }).positive(`${label} must be more than 0.`).max(2000, `${label} looks too large.`).nullable();

const money = z
  .string()
  .nullable()
  .refine((v) => v === null || isValidMoney(v), "Enter a price like 180 or 1.85 (no commas or ₹ needed).");

export const slabSchema = z
  .object({
    min_qty: z.number({ error: "Enter a 'from' quantity." }).int().min(0),
    max_qty: z.number().int().min(0).nullable(),
    qty_unit: z.enum(QTY_UNITS),
    price: z.string().refine((v) => isValidMoney(v), "Enter a valid price."),
  })
  .refine((s) => s.max_qty == null || s.max_qty >= s.min_qty, { path: ["max_qty"], message: "'To' must be equal to or more than 'from'." });

export const imageSchema = z.object({
  id: z.uuid(),
  path: z.string().min(1).max(300),
  alt: z.string().trim().max(200, "Alt text is too long."),
  width: z.number().int().nullable(),
  height: z.number().int().nullable(),
});

export const productFormSchema = z
  .object({
    id: z.uuid(),
    name: z.string().trim().min(2, "Please give the product a name.").max(120, "Name is too long."),
    slug: z.string().trim().min(2, "Web address is required.").max(80).regex(SLUG_RE, "Use lowercase letters, numbers and dashes only."),
    category_id: z.string().min(1, "Choose a category."),
    short_description: optText(300, "Short description"),
    description: optText(5000, "Description"),

    capacity_ml: optInt("Capacity", 1, 10000),
    gsm: optInt("GSM", 20, 1000),
    wall_type: z.enum(WALL_TYPES).nullable(),
    material: optText(80, "Material"),
    color: optText(60, "Colour"),
    print_type: z.enum(PRINT_TYPES),
    temperature: z.enum(TEMPERATURES).nullable(),
    usage_tags: z.array(z.enum(USAGE_TAGS)),

    top_diameter_mm: optMm("Top diameter"),
    bottom_diameter_mm: optMm("Bottom diameter"),
    height_mm: optMm("Height"),

    pieces_per_sleeve: optInt("Pieces per sleeve", 1, 100000),
    sleeves_per_carton: optInt("Sleeves per carton", 1, 10000),
    moq: optInt("Minimum order", 1, 100000000),
    moq_unit: z.enum(QTY_UNITS),
    lead_time: optText(80, "Lead time"),

    price_mode: z.enum(PRICE_MODES),
    price: money,
    price_unit: z.enum(PRICE_UNITS),
    slabs: z.array(slabSchema).max(10, "Use at most 10 price slabs."),

    specs: z
      .array(z.object({ label: z.string().trim().min(1, "Label needed.").max(60), value: z.string().trim().min(1, "Value needed.").max(200) }))
      .max(30),
    images: z.array(imageSchema).max(12, "Use at most 12 images."),

    is_published: z.boolean(),
    is_sample: z.boolean(),
    is_featured: z.boolean(),
    seo_title: optText(70, "SEO title"),
    seo_description: optText(170, "SEO description"),
  })
  .refine((p) => p.price_mode === "request" || p.price !== null, {
    path: ["price"],
    message: "Enter a price, or set the price display to 'Request price'.",
  })
  .refine((p) => !(p.is_sample && p.is_published), {
    path: ["is_published"],
    message: "Sample products can't be published. Switch off 'Sample product' first (after entering real details).",
  });

export type ProductFormValues = z.input<typeof productFormSchema>;
export type ProductFormOutput = z.output<typeof productFormSchema>;

/* ── Input helpers for react-hook-form `setValueAs` ───────── */

export function toNullableNumber(v: unknown): number | null {
  if (v === "" || v == null) return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/,/g, ""));
  return Number.isFinite(n) ? n : Number.NaN;
}

export function toNullableMoney(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v);
  if (s.trim() === "") return null;
  return normaliseMoneyInput(s) ?? s;
}

/* ── Bulk import ──────────────────────────────────────────── */

/**
 * The import/export spreadsheet, in column order: only what the website shows.
 * Headings are written for the owner; `aliases` also accept older headings and
 * short forms. Only name and category are required. Rows are matched to existing
 * products by name; new products go live straight away, and a filled-in price
 * is always shown exactly.
 */
export const IMPORT_FIELDS = [
  { key: "name", header: "Product name *", aliases: ["name", "product"] },
  { key: "category", header: "Category *", aliases: ["type"] },
  { key: "capacity_ml", header: "Size (ml)", aliases: ["size", "capacity", "capacity ml", "ml"] },
  { key: "gsm", header: "Paper GSM", aliases: ["gsm", "board", "paper weight"] },
  { key: "wall_type", header: "Wall (single / double / ripple)", aliases: ["wall", "wall type"] },
  { key: "color", header: "Colour", aliases: ["color"] },
  { key: "temperature", header: "Hot or cold (hot / cold / both)", aliases: ["hot or cold", "temperature"] },
  { key: "usage_tags", header: "Good for (e.g. tea, coffee)", aliases: ["good for", "used for", "usage tags", "usage"] },
  { key: "top_diameter_mm", header: "Top width (mm)", aliases: ["top width", "top diameter", "top diameter mm"] },
  { key: "bottom_diameter_mm", header: "Base width (mm)", aliases: ["base width", "bottom width", "bottom diameter", "bottom diameter mm"] },
  { key: "height_mm", header: "Height (mm)", aliases: ["height", "height mm"] },
  { key: "moq", header: "Minimum order (pieces)", aliases: ["minimum order", "moq", "min order"] },
  { key: "price", header: "Price per piece ₹ (excl. GST)", aliases: ["price per piece", "price"] },
] as const;

export type ImportColumn = (typeof IMPORT_FIELDS)[number]["key"];
export const IMPORT_COLUMNS: readonly ImportColumn[] = IMPORT_FIELDS.map((f) => f.key);

/**
 * Columns from older spreadsheets (prices per 1,000 or per carton, quantities in
 * sleeves or cartons). They're no longer exported, but still read, so an old file
 * is converted to pieces instead of being misread (₹410 per 1,000 ≠ ₹410 per piece).
 */
const LEGACY_FIELDS = [
  { key: "price_unit", aliases: ["price per", "price unit", "price_unit"] },
  { key: "moq_unit", aliases: ["minimum order unit", "moq unit", "moq_unit"] },
  { key: "pieces_per_sleeve", aliases: ["pieces per sleeve", "pieces_per_sleeve"] },
  { key: "sleeves_per_carton", aliases: ["sleeves per carton", "sleeves_per_carton"] },
] as const;
type LegacyColumn = (typeof LEGACY_FIELDS)[number]["key"];
export type RawImportRow = Partial<Record<ImportColumn | LegacyColumn, unknown>>;

const headerKey = (h: string) =>
  h
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const HEADER_LOOKUP = new Map<string, ImportColumn | LegacyColumn>([
  ...LEGACY_FIELDS.flatMap((f) => f.aliases.map((h) => [headerKey(h), f.key] as const)),
  ...IMPORT_FIELDS.flatMap((f) => [f.header, f.key, ...f.aliases].map((h) => [headerKey(h), f.key] as const)),
]);

/** Which field a spreadsheet heading belongs to, e.g. "Size (ml)" or "capacity_ml" → capacity_ml. */
export function importColumnFor(header: string): ImportColumn | LegacyColumn | null {
  return HEADER_LOOKUP.get(headerKey(header)) ?? null;
}

/** The owner-facing heading of a field, without the hint in brackets ("Size", "Paper GSM"). */
export function importLabel(key: PropertyKey): string {
  const f = IMPORT_FIELDS.find((x) => x.key === key);
  return f ? f.header.replace(/\s*\(.*\)|\s*[*₹]/g, "") : String(key);
}

const cell = (v: unknown) => (v == null ? "" : String(v).trim());
const cellNum = (v: unknown) => {
  const s = cell(v).replace(/,/g, "");
  return s === "" ? null : Number(s);
};

/** Lenient match for a choice: "Double wall" → double, "Cartons" or "carton" → cartons. */
const choice =
  <T extends string>(allowed: readonly T[], fallback: T | null) =>
  (v: unknown): string | null => {
    const s = cell(v).toLowerCase().replace(/[\s_-]+/g, " ");
    if (!s) return fallback;
    const hit = allowed.find((a) => {
      const w = a.replace(/[_-]/g, " ");
      return s === w || s.split(" ").includes(w) || (s.length >= 3 && w.startsWith(s));
    });
    return hit ?? s;
  };

const temperature = (v: unknown) => {
  const s = cell(v).toLowerCase();
  if (/hot/.test(s) && /cold/.test(s)) return "both";
  return choice(TEMPERATURES, null)(v);
};

/** "1000 pieces", "per 1,000 pcs", "per_1000" → per_1000; "piece", "pc" → per_piece; "carton" → per_carton. */
const priceUnit = (v: unknown) => {
  const s = cell(v).toLowerCase().replace(/[,\s_]/g, "");
  if (!s) return "per_1000";
  if (s.includes("1000")) return "per_1000";
  if (s.includes("carton")) return "per_carton";
  if (/piece|pc|each|unit/.test(s)) return "per_piece";
  return s;
};

export const importRowSchema = z.object({
  slug: z.string().regex(SLUG_RE, "Invalid web address."),
  name: z.string().min(2, "Product name is required.").max(120),
  category: z.string().min(1, "Category is required."),
  capacity_ml: optInt("Size (ml)", 1, 10000),
  gsm: optInt("Paper GSM", 20, 1000),
  wall_type: z.enum(WALL_TYPES, { error: "Wall must be single, double or ripple." }).nullable(),
  color: z.string().max(60).nullable(),
  print_type: z.enum(PRINT_TYPES, { error: "Print must be plain, printed or custom." }),
  temperature: z.enum(TEMPERATURES, { error: "Hot or cold must be hot, cold or both." }).nullable(),
  usage_tags: z.array(z.enum(USAGE_TAGS, { error: `Good for must be from: ${USAGE_TAGS.join(", ")}.` })),
  top_diameter_mm: optMm("Top width"),
  bottom_diameter_mm: optMm("Base width"),
  height_mm: optMm("Height"),
  moq: optInt("Minimum order", 1, 100000000),
  // Always pieces and per piece: imports work in pieces only.
  moq_unit: z.literal("pieces"),
  price_mode: z.enum(PRICE_MODES, { error: "Show price as must be exact, from or on request." }),
  price: money,
  price_unit: z.literal("per_piece"),
  is_published: z.boolean(),
});
export type ImportRow = z.output<typeof importRowSchema>;

export interface ImportCheck {
  row: number;
  data: ImportRow | null;
  /**
   * Fields that had a value in this row. When the row updates an existing
   * product, only these change; blank cells keep the current value.
   */
  provided: ImportColumn[];
  errors: string[];
}

type CategoryRef = string | { slug: string; name: string };

/** Normalise one spreadsheet row and validate it. Row numbers are 1-based incl. header (row 2 = first data row). */
export function checkImportRow(raw: RawImportRow, rowNumber: number, categories: readonly CategoryRef[]): ImportCheck {
  const cats = categories.map((c) => (typeof c === "string" ? { slug: c, name: c } : c));
  const name = cell(raw.name);
  const catCell = cell(raw.category);
  // Category by name ("Paper cups") or by web address ("paper-cups").
  const cat = cats.find((c) => c.slug === slugify(catCell) || c.name.toLowerCase() === catCell.toLowerCase());
  const typedPrice = cell(raw.price) ? (normaliseMoneyInput(cell(raw.price)) ?? cell(raw.price)) : null;
  const provided = IMPORT_COLUMNS.filter((k) => cell(raw[k]) !== "");
  const errors: string[] = [];

  // Older files: convert a price per 1,000 / per carton, and a minimum order in sleeves / cartons, to pieces.
  const pack = { pieces_per_sleeve: cellNum(raw.pieces_per_sleeve), sleeves_per_carton: cellNum(raw.sleeves_per_carton), kind: "cup" as const };
  const oldUnit = cell(raw.price_unit) ? priceUnit(raw.price_unit) : "per_piece";
  let price = typedPrice;
  if (typedPrice && oldUnit !== "per_piece" && isValidMoney(typedPrice)) {
    price = PRICE_UNITS.includes(oldUnit as (typeof PRICE_UNITS)[number])
      ? pricePerPiece({ price: typedPrice, price_unit: oldUnit as (typeof PRICE_UNITS)[number], ...pack })
      : null;
    if (price === null) errors.push("Price: this row gives a price per carton without pack sizes. Enter the price per piece instead.");
  }
  let moq = cellNum(raw.moq);
  const oldMoqUnit = cell(raw.moq_unit) ? choice(QTY_UNITS, "pieces")(raw.moq_unit) : "pieces";
  if (moq != null && Number.isFinite(moq) && oldMoqUnit !== "pieces") {
    const pieces = QTY_UNITS.includes(oldMoqUnit as (typeof QTY_UNITS)[number]) ? quantityInPieces(moq, oldMoqUnit as (typeof QTY_UNITS)[number], pack) : null;
    if (pieces === null) errors.push(`Minimum order: given in ${oldMoqUnit} without pack sizes. Enter it in pieces instead.`);
    moq = pieces;
  }
  const candidate = {
    slug: slugify(name),
    name,
    category: cat?.slug ?? slugify(catCell),
    capacity_ml: cellNum(raw.capacity_ml),
    gsm: cellNum(raw.gsm),
    wall_type: choice(WALL_TYPES, null)(raw.wall_type),
    color: cell(raw.color) || null,
    print_type: "plain",
    temperature: temperature(raw.temperature),
    usage_tags: cell(raw.usage_tags)
      .split(/[,;|]/)
      .map((t) => t.trim().toLowerCase().replace(/\s+/g, "-"))
      .filter(Boolean),
    top_diameter_mm: cellNum(raw.top_diameter_mm),
    bottom_diameter_mm: cellNum(raw.bottom_diameter_mm),
    height_mm: cellNum(raw.height_mm),
    moq,
    moq_unit: "pieces",
    // Every price that's filled in is shown exactly; no price reads "Price on request".
    price_mode: price !== null ? "show" : "request",
    price,
    price_unit: "per_piece",
    // Imported products go live straight away (they can be hidden in the product editor).
    is_published: true,
  };
  const parsed = importRowSchema.safeParse(candidate);
  if (!parsed.success)
    for (const i of parsed.error.issues) {
      const label = i.path.length ? importLabel(i.path[0]!) : "";
      // Most messages already name their field ("Paper GSM must be a number."); prefix the rest.
      errors.push(label && !i.message.toLowerCase().includes(label.toLowerCase()) ? `${label}: ${i.message}` : i.message);
    }
  if (catCell && !cat) errors.push(`Category: "${catCell}" doesn't exist. Use one of: ${cats.map((c) => c.name).join(", ")}.`);
  return { row: rowNumber, data: parsed.success && errors.length === 0 ? parsed.data : null, provided, errors };
}

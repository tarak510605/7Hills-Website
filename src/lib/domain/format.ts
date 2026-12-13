/**
 * Formatting helpers. Money values are decimal strings and are formatted
 * with Intl's exact-decimal string support, so no float rounding occurs.
 */

const MONEY_RE = /^\d{1,10}(\.\d{1,2})?$/;

export function isValidMoney(value: string | null | undefined): value is string {
  return typeof value === "string" && MONEY_RE.test(value.trim());
}

/** Normalise user input such as "1,250.5" or "₹ 1250" to "1250.5". Returns null if invalid. */
export function normaliseMoneyInput(input: string): string | null {
  const cleaned = input.replace(/[₹,\s]/g, "").replace(/^rs\.?/i, "");
  if (cleaned === "") return null;
  return MONEY_RE.test(cleaned) ? cleaned.replace(/^0+(?=\d)/, "") : null;
}

const inrWhole = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
const inrPaise = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "125000.5" → "₹1,25,000.50"; "1200" → "₹1,200" */
export function formatINR(value: string): string {
  const v = value.trim();
  const hasPaise = /\.\d*[1-9]\d*$/.test(v);
  // Intl accepts decimal strings exactly (ES2023 Intl.NumberFormat v3).
  return (hasPaise ? inrPaise : inrWhole).format(v as `${number}`);
}

const intIN = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export function formatInt(n: number): string {
  return intIN.format(n);
}

const ML_PER_OZ = 29.5735;
/** Nearest half-ounce, as the trade names cups ("6.5 oz"). */
export function mlToOz(ml: number): number {
  return Math.round((ml / ML_PER_OZ) * 2) / 2;
}

export function formatCapacity(ml: number | null): string | null {
  if (ml == null) return null;
  return `${formatInt(ml)} ml (${mlToOz(ml)} oz)`;
}

const IST = "Asia/Kolkata";
const dateTimeIST = new Intl.DateTimeFormat("en-IN", {
  timeZone: IST,
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const dateIST = new Intl.DateTimeFormat("en-IN", { timeZone: IST, day: "numeric", month: "short", year: "numeric" });

export function formatDateTimeIST(iso: string): string {
  return `${dateTimeIST.format(new Date(iso))} IST`;
}
export function formatDateIST(iso: string): string {
  return dateIST.format(new Date(iso));
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

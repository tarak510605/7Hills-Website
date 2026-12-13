import type { EnquiryListLine } from "@/types/enquiry";
import { formatInt } from "./format";
import { QTY_UNIT_LABEL } from "./price";

/** Strip everything but digits; add India's 91 prefix to bare 10-digit numbers. */
export function waNumber(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits.replace(/^0+/, "");
  return null;
}

export function waLink(number: string, text: string): string | null {
  const n = waNumber(number);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : null;
}

export interface WaContact {
  name?: string;
  company?: string;
  city?: string;
  message?: string;
}

export function enquiryWhatsAppText(lines: readonly EnquiryListLine[], contact: WaContact = {}, siteUrl = ""): string {
  const out: string[] = ["Hello 7 Hills, I'd like a quote for:", ""];
  lines.forEach((l, i) => {
    const unit = QTY_UNIT_LABEL[l.unit];
    out.push(`${i + 1}. ${l.name} × ${formatInt(l.quantity)} ${l.quantity === 1 ? unit.one : unit.many}`);
    if (l.note.trim()) out.push(`   Note: ${l.note.trim()}`);
    if (siteUrl) out.push(`   ${siteUrl}/products/${l.categorySlug}/${l.slug}`);
  });
  const who = [contact.name, contact.company].filter(Boolean).join(", ");
  if (who || contact.city || contact.message) out.push("");
  if (who) out.push(`From: ${who}`);
  if (contact.city) out.push(`Delivery city: ${contact.city}`);
  if (contact.message) out.push(contact.message);
  return out.join("\n");
}

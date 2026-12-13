import type { QtyUnit } from "./catalog";

export const ENQUIRY_STATUSES = ["new", "contacted", "quoted", "won", "lost"] as const;
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];

export const ENQUIRY_KINDS = ["catalog", "custom_print"] as const;
export type EnquiryKind = (typeof ENQUIRY_KINDS)[number];

/** A line in the visitor's Enquiry List (browser-side only until sent). */
export interface EnquiryListLine {
  productId: string;
  slug: string;
  categorySlug: string;
  name: string;
  quantity: number;
  unit: QtyUnit;
  note: string;
  imageUrl: string | null;
  addedAt: number;
}

export interface EnquiryItemRecord {
  id: string;
  product_id: string | null;
  product_name: string;
  product_slug: string | null;
  quantity: number;
  unit: QtyUnit;
  note: string | null;
}

export interface EnquiryRecord {
  id: string;
  reference: string;
  kind: EnquiryKind;
  status: EnquiryStatus;
  is_read: boolean;
  name: string;
  company: string | null;
  phone: string;
  email: string;
  city: string;
  gstin: string | null;
  message: string | null;
  consent_at: string;
  print_cup_size: string | null;
  print_quantity: string | null;
  print_colors: string | null;
  print_timeline: string | null;
  artwork_path: string | null;
  owner_notes: string | null;
  created_at: string;
  updated_at: string;
  items: EnquiryItemRecord[];
}

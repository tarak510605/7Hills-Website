"use client";

import { z } from "zod";
import { QTY_UNITS, type QtyUnit } from "@/types/catalog";
import type { EnquiryListLine } from "@/types/enquiry";
import { createLocalStore, useLocalStore } from "./local-store";

const lineSchema = z.object({
  productId: z.string(),
  slug: z.string(),
  categorySlug: z.string(),
  name: z.string(),
  quantity: z.number().int().positive(),
  unit: z.enum(QTY_UNITS),
  note: z.string().catch(""),
  imageUrl: z.string().nullable().catch(null),
  addedAt: z.number().catch(0),
});

const listSchema = z.array(lineSchema).max(50);

const EMPTY: EnquiryListLine[] = [];

export const enquiryListStore = createLocalStore<EnquiryListLine[]>("7h:enquiry-list:v1", EMPTY, (raw) => {
  const r = listSchema.safeParse(raw);
  return r.success ? r.data : EMPTY;
});

export function useEnquiryList(): EnquiryListLine[] {
  return useLocalStore(enquiryListStore);
}

export const enquiryList = {
  /** Adds a product, or updates its quantity and unit if it's already listed. */
  add(line: Omit<EnquiryListLine, "addedAt" | "note"> & { note?: string }) {
    enquiryListStore.set((prev) => {
      const existing = prev.find((l) => l.productId === line.productId);
      if (existing) {
        return prev.map((l) =>
          l.productId === line.productId ? { ...l, quantity: line.quantity, unit: line.unit, name: line.name } : l,
        );
      }
      return [...prev, { ...line, note: line.note ?? "", addedAt: Date.now() }].slice(-50);
    });
  },
  update(productId: string, patch: Partial<Pick<EnquiryListLine, "quantity" | "unit" | "note">>) {
    enquiryListStore.set((prev) => prev.map((l) => (l.productId === productId ? { ...l, ...patch } : l)));
  },
  remove(productId: string): EnquiryListLine | undefined {
    let removed: EnquiryListLine | undefined;
    enquiryListStore.set((prev) => {
      removed = prev.find((l) => l.productId === productId);
      return prev.filter((l) => l.productId !== productId);
    });
    return removed;
  },
  restore(line: EnquiryListLine) {
    enquiryListStore.set((prev) => (prev.some((l) => l.productId === line.productId) ? prev : [...prev, line]));
  },
  clear() {
    enquiryListStore.set(EMPTY);
  },
};

export function defaultUnit(moqUnit: QtyUnit | undefined): QtyUnit {
  return moqUnit ?? "cartons";
}

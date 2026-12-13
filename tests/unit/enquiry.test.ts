import { describe, expect, it } from "vitest";
import { catalogEnquirySchema, checkArtworkMeta, customPrintSchema, makeReference, sniffArtworkType } from "@/lib/domain/enquiry-schema";
import { enquiryWhatsAppText, waLink, waNumber } from "@/lib/domain/whatsapp";

const valid = {
  name: "Asha Rao",
  company: "Rao Caterers",
  phone: "+91 98765 43210",
  email: "asha@example.com",
  city: "Tirupati",
  gstin: "",
  message: "",
  consent: true as const,
  website: "",
  items: [{ productId: "p1", quantity: 10, unit: "cartons" as const, note: "" }],
};

describe("catalogEnquirySchema", () => {
  it("accepts a normal enquiry and strips empty optionals", () => {
    const r = catalogEnquirySchema.safeParse(valid);
    expect(r.success).toBe(true);
    if (r.success) {
      expect(r.data.gstin).toBeUndefined();
      expect(r.data.items[0]?.note).toBeUndefined();
    }
  });

  it("requires consent", () => {
    expect(catalogEnquirySchema.safeParse({ ...valid, consent: false }).success).toBe(false);
  });

  it("validates phone numbers", () => {
    for (const phone of ["12345", "98765abcde", "+91 98765 43210 1234"]) {
      expect(catalogEnquirySchema.safeParse({ ...valid, phone }).success, phone).toBe(false);
    }
    for (const phone of ["9876543210", "+919876543210", "098765-43210"]) {
      expect(catalogEnquirySchema.safeParse({ ...valid, phone }).success, phone).toBe(true);
    }
  });

  it("validates and upper-cases GSTIN", () => {
    const ok = catalogEnquirySchema.safeParse({ ...valid, gstin: "36abcde1234f1z5" });
    expect(ok.success && ok.data.gstin).toBe("36ABCDE1234F1Z5");
    expect(catalogEnquirySchema.safeParse({ ...valid, gstin: "NOT-A-GSTIN" }).success).toBe(false);
  });

  it("accepts an enquiry without an email (phone is enough)", () => {
    const r = catalogEnquirySchema.safeParse({ ...valid, email: "  " });
    expect(r.success).toBe(true);
    expect(r.success && r.data.email).toBeUndefined();
  });

  it("rejects bad emails and filled honeypot", () => {
    expect(catalogEnquirySchema.safeParse({ ...valid, email: "asha@" }).success).toBe(false);
    expect(catalogEnquirySchema.safeParse({ ...valid, website: "http://spam" }).success).toBe(false);
  });

  it("rejects silly quantities", () => {
    expect(catalogEnquirySchema.safeParse({ ...valid, items: [{ ...valid.items[0], quantity: 0 }] }).success).toBe(false);
    expect(catalogEnquirySchema.safeParse({ ...valid, items: [{ ...valid.items[0], quantity: 2.5 }] }).success).toBe(false);
    expect(catalogEnquirySchema.safeParse({ ...valid, items: [{ ...valid.items[0], unit: "boxes" }] }).success).toBe(false);
  });

  it("allows a general enquiry with no items only if there's a message", () => {
    expect(catalogEnquirySchema.safeParse({ ...valid, items: [] }).success).toBe(false);
    expect(catalogEnquirySchema.safeParse({ ...valid, items: [], message: "Need 50,000 printed cups for an event" }).success).toBe(true);
  });

  it("caps the list at 50 lines", () => {
    const items = Array.from({ length: 51 }, (_, i) => ({ productId: `p${i}`, quantity: 1, unit: "pieces" as const }));
    expect(catalogEnquirySchema.safeParse({ ...valid, items }).success).toBe(false);
  });
});

describe("customPrintSchema", () => {
  it("needs cup size and quantity", () => {
    const base = { ...valid, cupSize: "150 ml", quantity: "50,000" };
    expect(customPrintSchema.safeParse(base).success).toBe(true);
    expect(customPrintSchema.safeParse({ ...base, cupSize: "" }).success).toBe(false);
  });
});

describe("artwork checks", () => {
  it("limits type and size", () => {
    expect(checkArtworkMeta({ size: 1000, type: "application/pdf" })).toBeNull();
    expect(checkArtworkMeta({ size: 1000, type: "image/svg+xml" })).toMatch(/PDF, PNG/);
    expect(checkArtworkMeta({ size: 5 * 1024 * 1024, type: "image/png" })).toMatch(/4 MB/);
    expect(checkArtworkMeta({ size: 0, type: "image/png" })).toMatch(/empty/);
  });
  it("sniffs real file types from magic bytes", () => {
    expect(sniffArtworkType(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe("application/pdf");
    expect(sniffArtworkType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(sniffArtworkType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffArtworkType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]))).toBe("image/webp");
    expect(sniffArtworkType(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });
});

describe("reference numbers", () => {
  it("encodes the IST date and avoids confusable characters", () => {
    // 2026-12-10 20:00 UTC is 2026-12-11 01:30 IST
    const ref = makeReference(new Date("2026-12-10T20:00:00Z"), () => new Uint8Array([0, 1, 2, 31]));
    expect(ref).toBe("7H-261211-234Z");
    expect(makeReference()).toMatch(/^7H-\d{6}-[2-9A-HJ-NP-Z]{4}$/);
  });
});

describe("WhatsApp", () => {
  it("normalises Indian numbers", () => {
    expect(waNumber("98765 43210")).toBe("919876543210");
    expect(waNumber("+91-98765-43210")).toBe("919876543210");
    expect(waNumber("123")).toBeNull();
  });
  it("builds a pre-filled wa.me link with the list", () => {
    const text = enquiryWhatsAppText(
      [{ productId: "p1", slug: "65ml-tea-cup", categorySlug: "paper-cups", name: "65 ml Tea Cup", quantity: 10, unit: "cartons", note: "printed", imageUrl: null, addedAt: 0 }],
      { name: "Asha", company: "Rao Caterers", city: "Tirupati" },
      "https://example.com",
    );
    expect(text).toContain("1. 65 ml Tea Cup × 10 cartons");
    expect(text).toContain("Note: printed");
    expect(text).toContain("https://example.com/products/paper-cups/65ml-tea-cup");
    expect(text).toContain("From: Asha, Rao Caterers");
    const link = waLink("9876543210", text);
    expect(link?.startsWith("https://wa.me/919876543210?text=")).toBe(true);
    expect(decodeURIComponent(link?.split("text=")[1] ?? "")).toBe(text);
  });
});

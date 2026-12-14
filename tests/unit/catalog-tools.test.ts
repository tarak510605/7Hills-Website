import { describe, expect, it } from "vitest";
import { toCsv } from "@/lib/admin/csv";
import { guidanceFor, recommendProducts } from "@/lib/domain/finder";
import { checkImportRow, importColumnFor, productFormSchema } from "@/lib/domain/product-schema";
import { emptyProductForm } from "@/lib/domain/product-form";
import { mergePublicSettings, DEFAULT_PUBLIC_SETTINGS } from "@/lib/settings/schema";
import { cups, plastic, product } from "./fixtures";

describe("Cup Finder", () => {
  const tea = product({ name: "Tea 65", capacity_ml: 65, usage_tags: ["tea"], temperature: "hot" });
  const coffeeDouble = product({ name: "Coffee 350 double", capacity_ml: 350, wall_type: "double", usage_tags: ["coffee"], temperature: "hot" });
  const cold = product({ name: "Cold 300", capacity_ml: 300, usage_tags: ["cold-drinks"], temperature: "cold" });
  const clear = product({ name: "Clear 350", category: plastic, capacity_ml: 350, usage_tags: ["juice"], temperature: "cold", wall_type: null });

  it("recommends a small tea cup for small hot tea", () => {
    const r = recommendProducts([tea, coffeeDouble, cold, clear], { serve: "tea", volume: "small", temp: "hot" });
    expect(r[0]?.product).toBe(tea);
  });
  it("never recommends cold-only or plastic cups for hot drinks", () => {
    const r = recommendProducts([cold, clear, coffeeDouble], { serve: "coffee", volume: "large", temp: "hot" });
    expect(r.map((x) => x.product)).toEqual([coffeeDouble]);
  });
  it("suggests double wall for large hot drinks and explains GSM", () => {
    const g = guidanceFor({ serve: "coffee", volume: "large", temp: "hot" });
    expect(g.wall).toBe("double");
    expect(g.notes[0]).toMatch(/grams per square metre/);
  });
});

describe("product form schema", () => {
  const base = { ...emptyProductForm("6f1c2d6e-8d2b-4c43-9d7e-1a2b3c4d5e6f", "c1", DEFAULT_PUBLIC_SETTINGS.pricing), name: "150 ml Cup", slug: "150-ml-cup" };

  it("accepts a minimal product", () => {
    expect(productFormSchema.safeParse(base).success).toBe(true);
  });
  it("needs a price unless 'request'", () => {
    const r = productFormSchema.safeParse({ ...base, price_mode: "show", price: null });
    expect(r.success).toBe(false);
  });
  it("blocks publishing a sample", () => {
    const r = productFormSchema.safeParse({ ...base, is_sample: true, is_published: true });
    expect(r.success).toBe(false);
  });
  it("rejects bad slugs and slab ranges", () => {
    expect(productFormSchema.safeParse({ ...base, slug: "Bad Slug" }).success).toBe(false);
    const slabs = [{ min_qty: 10, max_qty: 5, qty_unit: "cartons", price: "100" }];
    expect(productFormSchema.safeParse({ ...base, price_mode: "show", price: "1", slabs }).success).toBe(false);
  });
});

describe("bulk import row check", () => {
  const cats = [cups.slug, "paper-plates"];
  it("normalises friendly spreadsheet values", () => {
    const r = checkImportRow(
      { name: "150 ml Cup", category: "Paper Cups", capacity_ml: "150", gsm: "210", wall_type: "Double", usage_tags: "Tea, Coffee", price: "₹1.25" },
      2,
      cats,
    );
    expect(r.errors).toEqual([]);
    expect(r.data).toMatchObject({ slug: "150-ml-cup", category: "paper-cups", wall_type: "double", usage_tags: ["tea", "coffee"], price: "1.25", price_unit: "per_piece", price_mode: "show", is_published: true });
  });
  it("reports clear errors", () => {
    const r = checkImportRow({ name: "X", category: "mugs", gsm: "heavy" }, 5, cats);
    expect(r.data).toBeNull();
    expect(r.errors.join(" ")).toMatch(/category/i);
    expect(r.errors.join(" ")).toMatch(/gsm/i);
  });
});

describe("bulk import: friendly spreadsheet", () => {
  const cats = [{ slug: "paper-cups", name: "Paper cups" }, { slug: "paper-plates", name: "Paper plates" }];
  it("reads the friendly headings and the old technical ones", () => {
    expect(importColumnFor("Product name *")).toBe("name");
    expect(importColumnFor("Size (ml)")).toBe("capacity_ml");
    expect(importColumnFor("capacity_ml")).toBe("capacity_ml");
    expect(importColumnFor("Price per piece ₹ (excl. GST)")).toBe("price");
    expect(importColumnFor("Minimum order (pieces)")).toBe("moq");
    // Removed columns are ignored if an older file still has them.
    expect(importColumnFor("Show on website (yes / no)")).toBeNull();
    expect(importColumnFor("Show price as (exact / from / on request)")).toBeNull();
    expect(importColumnFor("Web address (leave blank for new products)")).toBeNull();
    expect(importColumnFor("Something else")).toBeNull();
  });
  it("understands values as people type them", () => {
    const r = checkImportRow(
      { name: "250 ml Ripple Cup", category: "Paper cups", wall_type: "Ripple wall", temperature: "Hot & cold", price: "3.40" },
      2,
      cats,
    );
    expect(r.errors).toEqual([]);
    expect(r.data).toMatchObject({ category: "paper-cups", wall_type: "ripple", temperature: "both", price: "3.40", price_unit: "per_piece", price_mode: "show", print_type: "plain" });
  });
  it("needs only name and category, and works out the price display", () => {
    const bare = checkImportRow({ name: "7 inch Plate", category: "paper-plates" }, 2, cats);
    expect(bare.errors).toEqual([]);
    // New products go live; with no price they show "Price on request".
    expect(bare.data).toMatchObject({ price_mode: "request", price_unit: "per_piece", moq_unit: "pieces", is_published: true, slug: "7-inch-plate" });
    const priced = checkImportRow({ name: "7 inch Plate", category: "Paper plates", price: "0.95" }, 3, cats);
    expect(priced.data).toMatchObject({ price_mode: "show", price: "0.95", price_unit: "per_piece" });
  });
  it("converts an older file's price per 1,000 and minimum order in cartons to pieces", () => {
    expect(importColumnFor("Price per (1000 pieces / piece / carton)")).toBe("price_unit");
    const r = checkImportRow(
      { name: "150 ml Coffee Cup", category: "Paper cups", price: "410", price_unit: "1000 pieces", moq: "2", moq_unit: "cartons", pieces_per_sleeve: "50", sleeves_per_carton: "20" },
      2,
      cats,
    );
    expect(r.errors).toEqual([]);
    expect(r.data).toMatchObject({ price: "0.41", price_unit: "per_piece", moq: 2000, moq_unit: "pieces" });
    const noPacks = checkImportRow({ name: "Cup", category: "Paper cups", price: "2100", price_unit: "carton" }, 3, cats);
    expect(noPacks.data).toBeNull();
    expect(noPacks.errors.join(" ")).toMatch(/price per piece/i);
  });
  it("lists only the cells that were filled, so updates leave the rest alone", () => {
    const r = checkImportRow({ name: "150 ml Coffee Cup", category: "Paper cups", price: "410", gsm: "", height_mm: "  " }, 2, cats);
    expect(r.provided.sort()).toEqual(["category", "name", "price"]);
  });
});

describe("settings merge", () => {
  it("falls back per key on invalid data", () => {
    const s = mergePublicSettings([
      { key: "faq", value: "not an array" },
      { key: "company", value: { ...DEFAULT_PUBLIC_SETTINGS.company, phone: "+91 90000 00000" } },
      { key: "unknown", value: 1 },
    ]);
    expect(s.faq).toEqual(DEFAULT_PUBLIC_SETTINGS.faq);
    expect(s.company.phone).toBe("+91 90000 00000");
  });
  it("keeps business facts empty by default (content honesty)", () => {
    const c = DEFAULT_PUBLIC_SETTINGS.company;
    expect([c.years_in_business, c.capacity_note, c.food_safety_note, c.address_line]).toEqual([null, "", "", ""]);
    expect(DEFAULT_PUBLIC_SETTINGS.trust).toEqual({ certifications: [], clients: [] });
  });
});

describe("CSV export", () => {
  it("quotes, escapes and neutralises formulas", () => {
    const csv = toCsv(["a", "b"], [["x,y", '=HYPERLINK("evil")'], ['say "hi"', null]]);
    expect(csv).toBe('﻿a,b\r\n"x,y","\'=HYPERLINK(""evil"")"\r\n"say ""hi""",');
  });
});

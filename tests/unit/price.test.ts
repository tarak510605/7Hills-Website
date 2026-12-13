import { describe, expect, it } from "vitest";
import { formatINR, normaliseMoneyInput } from "@/lib/domain/format";
import { formatSlabRange, getPriceView, getSlabViews, offerPrice, priceToText } from "@/lib/domain/price";
import type { PriceSlab } from "@/types/catalog";
import { product } from "./fixtures";

describe("formatINR", () => {
  it("uses Indian digit grouping", () => {
    expect(formatINR("125000")).toBe("₹1,25,000");
    expect(formatINR("12500000")).toBe("₹1,25,00,000");
  });
  it("shows paise only when present", () => {
    expect(formatINR("1.85")).toBe("₹1.85");
    expect(formatINR("1.5")).toBe("₹1.50");
    expect(formatINR("410.00")).toBe("₹410");
  });
  it("keeps exact decimals with no float error", () => {
    expect(formatINR("9999999999.99")).toBe("₹9,99,99,99,999.99");
  });
});

describe("normaliseMoneyInput", () => {
  it("accepts friendly input", () => {
    expect(normaliseMoneyInput("₹ 1,250.50")).toBe("1250.50");
    expect(normaliseMoneyInput("Rs. 180")).toBe("180");
    expect(normaliseMoneyInput("007")).toBe("7");
  });
  it("rejects nonsense and too many decimals", () => {
    expect(normaliseMoneyInput("abc")).toBeNull();
    expect(normaliseMoneyInput("1.234")).toBeNull();
    expect(normaliseMoneyInput("-5")).toBeNull();
    expect(normaliseMoneyInput("")).toBeNull();
  });
});

describe("getPriceView", () => {
  it("shows an exact price with unit and GST note", () => {
    const v = getPriceView(product({ price_mode: "show", price: "180", price_unit: "per_1000" }));
    expect(v).toMatchObject({ kind: "price", prefix: null, amount: "₹180", unit: "per 1,000 pcs", tax: "excl. GST" });
  });
  it("prefixes 'From' in starting-from mode", () => {
    const v = getPriceView(product({ price_mode: "from", price: "3.40", price_unit: "per_piece" }));
    expect(priceToText(v)).toBe("From ₹3.40 per piece (excl. GST)");
  });
  it("shows Price on request in request mode even if a price exists", () => {
    expect(getPriceView(product({ price_mode: "request", price: "100" })).kind).toBe("request");
  });
  it("falls back to request when the price is missing or invalid", () => {
    expect(getPriceView(product({ price_mode: "show", price: null })).kind).toBe("request");
    expect(getPriceView(product({ price_mode: "show", price: "12.345" })).kind).toBe("request");
  });
  it("respects the global hide-all switch", () => {
    expect(getPriceView(product({ price_mode: "show", price: "100" }), { hideAllPrices: true }).kind).toBe("request");
  });
  it("per carton unit label", () => {
    const v = getPriceView(product({ price_unit: "per_carton", price: "2100" }));
    expect(priceToText(v)).toBe("₹2,100 per carton (excl. GST)");
  });
});

describe("offerPrice (structured data)", () => {
  it("is null for Price on request, so no Offer is emitted", () => {
    expect(offerPrice(product({ price_mode: "request", price: "50" }))).toBeNull();
    expect(offerPrice(product({ price_mode: "show", price: "50" }), { hideAllPrices: true })).toBeNull();
  });
  it("returns the decimal string when shown", () => {
    expect(offerPrice(product({ price_mode: "from", price: "1.85" }))).toBe("1.85");
  });
});

describe("price slabs", () => {
  const slab = (min: number, max: number | null, price: string, unit: PriceSlab["qty_unit"] = "cartons"): PriceSlab => ({
    min_qty: min,
    max_qty: max,
    qty_unit: unit,
    price,
    sort_order: 0,
  });

  it("formats ranges, single values and open-ended slabs", () => {
    expect(formatSlabRange(slab(1, 9, "1"))).toBe("1 – 9 cartons");
    expect(formatSlabRange(slab(10, 10, "1"))).toBe("10 cartons");
    expect(formatSlabRange(slab(50, null, "1"))).toBe("50+ cartons");
    expect(formatSlabRange(slab(10000, 49999, "1", "pieces"))).toBe("10,000 – 49,999 pcs");
  });

  it("sorts by quantity and drops invalid slabs", () => {
    const views = getSlabViews([slab(50, null, "165"), slab(1, 9, "180"), slab(10, 5, "170"), slab(10, 49, "oops")], "per_1000");
    expect(views.map((v) => v.range)).toEqual(["1 – 9 cartons", "50+ cartons"]);
    expect(views[0]).toEqual({ range: "1 – 9 cartons", amount: "₹180", unit: "per 1,000 pcs" });
  });

  it("are included only when a price is shown", () => {
    const p = product({ slabs: [slab(1, 9, "180")] });
    const shown = getPriceView(p);
    expect(shown.kind === "price" && shown.slabs.length).toBe(1);
    expect(getPriceView({ ...p, price_mode: "request" }).kind).toBe("request");
  });
});

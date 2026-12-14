import { describe, expect, it } from "vitest";
import { defaultOrderPieces, minimumOrderText, moqInPieces, quantityInPieces } from "@/lib/domain/specs";

const cup: { kind: "cup"; pieces_per_sleeve: number | null; sleeves_per_carton: number | null } = { kind: "cup", pieces_per_sleeve: 50, sleeves_per_carton: 20 };
const moq = (moq: number | null, moq_unit: "pieces" | "sleeves" | "cartons", packs = cup) => ({ moq, moq_unit, ...packs });

describe("quantityInPieces", () => {
  it("converts sleeves and cartons using the pack sizes", () => {
    expect(quantityInPieces(1, "cartons", cup)).toBe(1000);
    expect(quantityInPieces(3, "sleeves", cup)).toBe(150);
    expect(quantityInPieces(250, "pieces", cup)).toBe(250);
  });
  it("returns null when the pack size is unknown or the quantity is invalid", () => {
    expect(quantityInPieces(2, "cartons", { ...cup, sleeves_per_carton: null })).toBeNull();
    expect(quantityInPieces(2, "sleeves", { ...cup, pieces_per_sleeve: null })).toBeNull();
    expect(quantityInPieces(Number.NaN, "cartons", cup)).toBeNull();
    expect(quantityInPieces(0, "cartons", cup)).toBeNull();
  });
});

describe("minimum order in pieces", () => {
  it("converts a minimum order saved in cartons", () => {
    expect(moqInPieces(moq(2, "cartons"))).toBe(2000);
    expect(minimumOrderText(moq(2, "cartons"))).toBe("2,000 pieces");
    expect(minimumOrderText(moq(5000, "pieces"))).toBe("5,000 pieces");
  });
  it("falls back to the saved unit when it can't be converted", () => {
    expect(minimumOrderText(moq(1, "cartons", { kind: "cup", pieces_per_sleeve: null, sleeves_per_carton: null }))).toBe("1 carton");
    expect(minimumOrderText(moq(null, "pieces"))).toBeNull();
  });
  it("starts an order at the minimum, or 1,000 pieces", () => {
    expect(defaultOrderPieces(moq(1, "cartons"))).toBe(1000);
    expect(defaultOrderPieces(moq(null, "pieces"))).toBe(1000);
    expect(defaultOrderPieces(moq(2500, "pieces"))).toBe(2500);
  });
});

import { describe, expect, it } from "vitest";
import { quantityHint, quantityInPieces } from "@/lib/domain/specs";

const cup = { kind: "cup" as const, pieces_per_sleeve: 50, sleeves_per_carton: 20 };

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

describe("quantityHint", () => {
  it("explains cartons and sleeves in cups or plates", () => {
    expect(quantityHint(1, "cartons", cup)).toBe("1 carton = 1,000 cups");
    expect(quantityHint(2, "sleeves", cup)).toBe("2 sleeves = 100 cups");
    expect(quantityHint(1, "sleeves", { kind: "plate", pieces_per_sleeve: 25, sleeves_per_carton: null })).toBe("1 sleeve = 25 plates");
  });
  it("says nothing when ordering by the piece or the pack size is unknown", () => {
    expect(quantityHint(500, "pieces", cup)).toBeNull();
    expect(quantityHint(1, "cartons", { kind: "cup", pieces_per_sleeve: null, sleeves_per_carton: null })).toBeNull();
  });
});

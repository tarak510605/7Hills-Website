import { describe, expect, it } from "vitest";
import { dieline, sidewallBounds, sidewallPath } from "@/lib/domain/dieline";

describe("cup die-line geometry", () => {
  it("unrolls a 150 ml cup (70/50/70 mm) correctly", () => {
    const d = dieline({ top: 70, bottom: 50, height: 70 });
    expect(d).not.toBeNull();
    if (!d) return;
    // slant = √(70² + 10²)
    expect(d.slant).toBeCloseTo(70.71, 2);
    // R = s·D/(D−d) = 70.71·70/20
    expect(d.outerR).toBeCloseTo(247.49, 1);
    expect(d.innerR).toBeCloseTo(d.outerR - d.slant, 6);
    // The outer arc must equal the rim circumference, the inner arc the base circumference.
    expect(d.outerR * d.angle).toBeCloseTo(Math.PI * 70, 6);
    expect(d.innerR * d.angle).toBeCloseTo(Math.PI * 50, 6);
    expect(d.discDiameter).toBe(62);
  });

  it("rejects impossible shapes", () => {
    expect(dieline({ top: 50, bottom: 50, height: 70 })).toBeNull();
    expect(dieline({ top: 40, bottom: 60, height: 70 })).toBeNull();
    expect(dieline({ top: 70, bottom: 50, height: 0 })).toBeNull();
  });

  it("produces a tweenable path with a fixed command structure", () => {
    const a = dieline({ top: 52, bottom: 38, height: 47 })!;
    const b = dieline({ top: 90, bottom: 60, height: 112 })!;
    const cmds = (p: string) => p.replace(/[^MLAZ]/g, "");
    expect(cmds(sidewallPath(a, 0, 0, 1))).toBe("MLALAZ");
    expect(cmds(sidewallPath(a, 0, 0, 1))).toBe(cmds(sidewallPath(b, 0, 0, 1)));
    const bounds = sidewallBounds(b);
    expect(bounds.maxY).toBeCloseTo(b.outerR, 6);
    expect(bounds.minX).toBeCloseTo(-bounds.maxX, 6);
  });
});

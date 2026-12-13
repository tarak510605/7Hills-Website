import { describe, expect, it } from "vitest";
import { activeFilterCount, buildFacets, EMPTY_FILTERS, filterProducts, parseFilters, serializeFilters, toggleValue, type CatalogFilters } from "@/lib/domain/filter";
import { plastic, plates, product } from "./fixtures";

const tea65 = product({ name: "65 ml Tea Cup", capacity_ml: 65, gsm: 170, usage_tags: ["tea"], is_featured: true });
const coffee250 = product({ name: "250 ml Double Wall", capacity_ml: 250, gsm: 280, wall_type: "double", usage_tags: ["coffee"], color: "Black" });
const ripple350 = product({ name: "350 ml Ripple", capacity_ml: 350, gsm: 300, wall_type: "ripple", usage_tags: ["coffee"], print_type: "printed" });
const cold300 = product({ name: "300 ml Cold Cup", capacity_ml: 300, gsm: 260, temperature: "cold", usage_tags: ["cold-drinks"] });
const plate = product({ name: "7 inch Plate", category: plates, capacity_ml: null, gsm: 300, wall_type: null, temperature: null, usage_tags: ["snacks"], top_diameter_mm: 178 });
const clear = product({ name: "Clear Cup", category: plastic, capacity_ml: 200, gsm: null, wall_type: null, temperature: "both", material: "PET", color: "Clear" });
const all = [tea65, coffee250, ripple350, cold300, plate, clear];

const f = (patch: Partial<CatalogFilters>): CatalogFilters => ({ ...EMPTY_FILTERS, ...patch });

describe("filterProducts", () => {
  it("returns everything with no filters, featured first", () => {
    const r = filterProducts(all, EMPTY_FILTERS);
    expect(r).toHaveLength(all.length);
    expect(r[0]).toBe(tea65);
  });

  it("filters by category", () => {
    expect(filterProducts(all, f({ category: ["paper-plates"] }))).toEqual([plate]);
  });

  it("ORs values within a facet and ANDs across facets", () => {
    const r = filterProducts(all, f({ wall: ["double", "ripple"], print: ["plain"] }));
    expect(r).toEqual([coffee250]);
  });

  it("filters by exact size and GSM", () => {
    expect(filterProducts(all, f({ size: [65, 350] })).map((p) => p.name).sort()).toEqual(["350 ml Ripple", "65 ml Tea Cup"]);
    expect(filterProducts(all, f({ gsm: [300] })).map((p) => p.name).sort()).toEqual(["350 ml Ripple", "7 inch Plate"]);
  });

  it("treats 'both' as matching hot and cold", () => {
    expect(filterProducts(all, f({ temp: ["cold"] })).map((p) => p.name).sort()).toEqual(["300 ml Cold Cup", "Clear Cup"]);
  });

  it("matches material and colour case-insensitively", () => {
    expect(filterProducts(all, f({ material: ["pet"] }))).toEqual([clear]);
    expect(filterProducts(all, f({ color: ["black"] }))).toEqual([coffee250]);
  });

  it("searches across name, ml, oz, GSM and use", () => {
    expect(filterProducts(all, f({ q: "250ml" }))).toEqual([coffee250]);
    expect(filterProducts(all, f({ q: "12 oz" }))).toEqual([ripple350]);
    expect(filterProducts(all, f({ q: "170 gsm" }))).toEqual([tea65]);
    expect(filterProducts(all, f({ q: "ripple coffee" }))).toEqual([ripple350]);
    expect(filterProducts(all, f({ q: "nothing-like-this" }))).toEqual([]);
  });

  it("sorts by size", () => {
    const r = filterProducts(all, f({ category: ["paper-cups"], sort: "size-desc" }));
    expect(r.map((p) => p.capacity_ml)).toEqual([350, 300, 250, 65]);
  });
});

describe("buildFacets", () => {
  it("counts against the other active filters", () => {
    const facets = buildFacets(all, f({ wall: ["double"] }));
    // Wall counts ignore the wall filter itself…
    expect(facets.wall.find((o) => o.value === "ripple")?.count).toBe(1);
    // …but other facets reflect it.
    expect(facets.size.find((o) => o.value === 250)?.count).toBe(1);
    expect(facets.size.find((o) => o.value === 65)?.count).toBe(0);
  });
  it("lists sizes ascending with oz labels", () => {
    const sizes = buildFacets(all, EMPTY_FILTERS).size;
    expect(sizes.map((s) => s.value)).toEqual([65, 200, 250, 300, 350]);
    expect(sizes[0]?.label).toBe("65 ml (2 oz)");
  });
});

describe("URL round trip", () => {
  it("serialises and parses filters", () => {
    const filters = f({ q: "tea", category: ["paper-cups"], size: [65, 150], wall: ["single"], usage: ["tea"], sort: "size-asc" });
    const parsed = parseFilters(serializeFilters(filters));
    expect(parsed).toEqual(filters);
  });
  it("ignores unknown or malicious values", () => {
    const parsed = parseFilters(new URLSearchParams("wall=steel,double&size=abc,-5,90&sort=hack&usage=tea,<script>"));
    expect(parsed.wall).toEqual(["double"]);
    expect(parsed.size).toEqual([90]);
    expect(parsed.sort).toBe("featured");
    expect(parsed.usage).toEqual(["tea"]);
  });
  it("counts active filters and toggles values", () => {
    expect(activeFilterCount(f({ q: " x ", size: [1, 2] }))).toBe(3);
    expect(toggleValue([1, 2], 2)).toEqual([1]);
    expect(toggleValue([1], 2)).toEqual([1, 2]);
  });
});

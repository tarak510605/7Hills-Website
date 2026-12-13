import type { CatalogProduct, UsageTag, WallType } from "@/types/catalog";

/**
 * Cup Finder: turns "what do you serve, how much, hot or cold" into
 * plain-language guidance and ranked product suggestions.
 * Guidance ranges are general trade rules of thumb, not 7 Hills specs.
 */

export const SERVES = ["tea", "coffee", "cold", "soup", "ice-cream", "water"] as const;
export type Serve = (typeof SERVES)[number];

export const VOLUMES = ["small", "medium", "large"] as const;
export type Volume = (typeof VOLUMES)[number];

export type Temp = "hot" | "cold";

export interface FinderInput {
  serve: Serve;
  volume: Volume;
  temp: Temp;
}

export const SERVE_LABEL: Record<Serve, string> = {
  tea: "Tea",
  coffee: "Coffee",
  cold: "Cold drinks & juice",
  soup: "Soup",
  "ice-cream": "Ice cream & desserts",
  water: "Water",
};

export const VOLUME_INFO: Record<Volume, { label: string; range: string; target: number; min: number; max: number }> = {
  small: { label: "Small", range: "up to 110 ml (a cutting chai, an espresso shot)", target: 80, min: 0, max: 110 },
  medium: { label: "Regular", range: "about 120 to 250 ml (a standard cup)", target: 190, min: 111, max: 250 },
  large: { label: "Large", range: "over 250 ml (big coffees, cold drinks, soup)", target: 330, min: 251, max: 2000 },
};

export function defaultTemp(serve: Serve): Temp {
  return serve === "cold" || serve === "ice-cream" || serve === "water" ? "cold" : "hot";
}

const SERVE_TAGS: Record<Serve, UsageTag[]> = {
  tea: ["tea"],
  coffee: ["coffee"],
  cold: ["cold-drinks", "juice"],
  soup: ["soup"],
  "ice-cream": ["ice-cream", "sweets"],
  water: ["water"],
};

export interface Guidance {
  gsm: string;
  wall: WallType;
  wallReason: string;
  notes: string[];
}

export function guidanceFor(input: FinderInput): Guidance {
  const { serve, volume, temp } = input;
  const gsm =
    serve === "ice-cream"
      ? "220–260 GSM"
      : volume === "small"
        ? "150–190 GSM"
        : volume === "medium"
          ? "190–240 GSM"
          : "240–300 GSM or more";

  let wall: WallType = "single";
  let wallReason = "A single wall cup is the economical choice and comfortable at this size.";
  if (temp === "hot" && volume === "large") {
    wall = "double";
    wallReason = "A large hot drink gets too hot to hold in a single wall. Double or ripple wall keeps hands comfortable without a sleeve.";
  } else if (serve === "soup") {
    wall = "double";
    wallReason = "Soup is served very hot and often held for longer, so an insulated double wall is the safer choice.";
  } else if (temp === "hot" && volume === "medium" && serve === "coffee") {
    wallReason = "Single wall works well for a regular coffee. Choose double or ripple wall if you want a premium feel or serve it extra hot.";
  }

  const notes: string[] = [];
  notes.push(
    `GSM is the weight of the paperboard in grams per square metre. Heavier board (higher GSM) feels firmer and holds its shape when full. For this size, ${gsm} is typical.`,
  );
  if (temp === "cold")
    notes.push("Cold drinks make the outside of a cup sweat. Look for board coated on both sides (double PE) so it stays firm, or choose a clear plastic cup.");
  if (temp === "hot") notes.push("For hot drinks, a cup coated on the inside (single PE) is standard and keeps the cup leak-free.");
  if (serve === "tea" && volume === "small") notes.push("Small tea cups move in high volumes. A lighter GSM keeps the cost per cup low without feeling flimsy.");
  if (serve === "ice-cream") notes.push("A wide, shallow cup is easier to scoop from than a tall drinking cup.");
  notes.push("Not sure? Order a carton of two options and compare. Mention it in your enquiry and we'll suggest a pair.");
  return { gsm, wall, wallReason, notes };
}

export interface Recommendation {
  product: CatalogProduct;
  score: number;
  reasons: string[];
}

export function recommendProducts(products: readonly CatalogProduct[], input: FinderInput, n = 3): Recommendation[] {
  const info = VOLUME_INFO[input.volume];
  const tags = SERVE_TAGS[input.serve];
  const guide = guidanceFor(input);

  return products
    .filter((p) => p.category.kind === "cup" || p.category.kind === "plastic-cup")
    .filter((p) => p.temperature == null || p.temperature === "both" || p.temperature === input.temp)
    .filter((p) => !(input.temp === "hot" && p.category.kind === "plastic-cup"))
    .map((p) => {
      let score = 0;
      const reasons: string[] = [];
      const tagHit = p.usage_tags.some((t) => tags.includes(t));
      if (tagHit) {
        score += 4;
        reasons.push(`Made for ${SERVE_LABEL[input.serve].toLowerCase()}`);
      }
      if (p.capacity_ml != null) {
        const inRange = p.capacity_ml >= info.min && p.capacity_ml <= info.max;
        score += inRange ? 3 : 0;
        score -= Math.abs(p.capacity_ml - info.target) / 60;
        if (inRange) reasons.push(`${p.capacity_ml} ml fits a ${info.label.toLowerCase()} serving`);
      }
      if (p.wall_type && p.wall_type === guide.wall) {
        score += 1.5;
        if (guide.wall !== "single") reasons.push(`${p.wall_type === "double" ? "Double" : "Ripple"} wall for heat comfort`);
      } else if (guide.wall === "double" && p.wall_type === "ripple") {
        score += 1.5;
        reasons.push("Ripple wall for heat comfort");
      }
      if (p.temperature === input.temp || p.temperature === "both") score += 1;
      if (p.is_featured) score += 0.25;
      return { product: p, score, reasons };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, n);
}

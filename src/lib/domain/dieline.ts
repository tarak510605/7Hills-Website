/**
 * Die-line geometry for a paper cup.
 *
 * A cup's sidewall is cut from flat board as an annular sector (a "fan"):
 * unrolling a cone frustum with top diameter D, bottom diameter d and
 * height h gives
 *   slant      s = √(h² + ((D − d)/2)²)
 *   outer R    = s · D / (D − d)        (distance from the cone apex to the rim)
 *   inner r    = R − s
 *   angle θ    = π · D / R              (so the outer arc length equals π·D)
 * plus a small glued overlap on one edge. The base is a separate disc with a
 * turn-up allowance for the bottom seal. All values are millimetres.
 */

export interface CupDims {
  top: number;
  bottom: number;
  height: number;
}

export interface Dieline {
  slant: number;
  outerR: number;
  innerR: number;
  /** Sidewall angle without the seam overlap, radians. */
  angle: number;
  /** Extra angle for the glued side seam, radians. */
  seamAngle: number;
  /** Arc length of the rim (= π·D), mm. */
  rimArc: number;
  /** Arc length at the base (= π·d), mm. */
  baseArc: number;
  /** Bottom disc diameter including the turn-up allowance, mm. */
  discDiameter: number;
}

export const SEAM_MM = 8;
export const BOTTOM_TURN_UP_MM = 6;

export function dieline({ top, bottom, height }: CupDims): Dieline | null {
  if (!(top > bottom && bottom > 0 && height > 0)) return null;
  const half = (top - bottom) / 2;
  const slant = Math.sqrt(height * height + half * half);
  const outerR = (slant * top) / (top - bottom);
  const innerR = outerR - slant;
  const angle = (Math.PI * top) / outerR;
  return {
    slant,
    outerR,
    innerR,
    angle,
    seamAngle: SEAM_MM / outerR,
    rimArc: Math.PI * top,
    baseArc: Math.PI * bottom,
    discDiameter: bottom + 2 * BOTTOM_TURN_UP_MM,
  };
}

type Pt = readonly [number, number];

/** Point on a circle around (cx, cy); angle 0 points straight down, positive to the right. */
function polar(cx: number, cy: number, r: number, a: number): Pt {
  return [cx + r * Math.sin(a), cy + r * Math.cos(a)];
}

const f = (n: number) => n.toFixed(2);

/**
 * SVG path for the sidewall blank, apex at (cx, cy), opening downward,
 * symmetric about the vertical axis. `scale` converts mm to SVG units.
 * Always the same command structure (M L A L A Z), so it can be tweened.
 */
export function sidewallPath(d: Dieline, cx: number, cy: number, scale: number): string {
  const R = d.outerR * scale;
  const r = d.innerR * scale;
  const a0 = -(d.angle + d.seamAngle) / 2;
  const a1 = (d.angle + d.seamAngle) / 2;
  const p1 = polar(cx, cy, r, a0);
  const p2 = polar(cx, cy, R, a0);
  const p3 = polar(cx, cy, R, a1);
  const p4 = polar(cx, cy, r, a1);
  return `M${f(p1[0])} ${f(p1[1])} L${f(p2[0])} ${f(p2[1])} A${f(R)} ${f(R)} 0 0 0 ${f(p3[0])} ${f(p3[1])} L${f(p4[0])} ${f(p4[1])} A${f(r)} ${f(r)} 0 0 1 ${f(p1[0])} ${f(p1[1])} Z`;
}

/** The fold line where the glued seam overlap begins (a straight radial line). */
export function seamLine(d: Dieline, cx: number, cy: number, scale: number): string {
  const a = (d.angle + d.seamAngle) / 2 - d.seamAngle;
  const p = polar(cx, cy, d.innerR * scale, a);
  const q = polar(cx, cy, d.outerR * scale, a);
  return `M${f(p[0])} ${f(p[1])} L${f(q[0])} ${f(q[1])}`;
}

/** The glued seam overlap: a thin sector along the right-hand edge. Same command structure as sidewallPath. */
export function seamFlapPath(d: Dieline, cx: number, cy: number, scale: number): string {
  const R = d.outerR * scale;
  const r = d.innerR * scale;
  const a1 = (d.angle + d.seamAngle) / 2;
  const a0 = a1 - d.seamAngle;
  const p1 = polar(cx, cy, r, a0);
  const p2 = polar(cx, cy, R, a0);
  const p3 = polar(cx, cy, R, a1);
  const p4 = polar(cx, cy, r, a1);
  return `M${f(p1[0])} ${f(p1[1])} L${f(p2[0])} ${f(p2[1])} A${f(R)} ${f(R)} 0 0 0 ${f(p3[0])} ${f(p3[1])} L${f(p4[0])} ${f(p4[1])} A${f(r)} ${f(r)} 0 0 1 ${f(p1[0])} ${f(p1[1])} Z`;
}

/** Crease line for the rolled rim, a few mm inside the outer arc. */
export function rimCreasePath(d: Dieline, cx: number, cy: number, scale: number, inset = 5): string {
  const R = (d.outerR - inset) * scale;
  const a0 = -(d.angle + d.seamAngle) / 2;
  const a1 = (d.angle + d.seamAngle) / 2;
  const p = polar(cx, cy, R, a0);
  const q = polar(cx, cy, R, a1);
  return `M${f(p[0])} ${f(p[1])} A${f(R)} ${f(R)} 0 0 0 ${f(q[0])} ${f(q[1])}`;
}

/** Bounding box of the sidewall (in mm, apex at origin, opening downward). */
export function sidewallBounds(d: Dieline): { minX: number; maxX: number; minY: number; maxY: number } {
  const half = (d.angle + d.seamAngle) / 2;
  const xs = [d.outerR * Math.sin(half), d.innerR * Math.sin(half)];
  const maxX = Math.max(...xs);
  return {
    minX: -maxX,
    maxX,
    minY: d.innerR * Math.cos(half),
    maxY: d.outerR,
  };
}

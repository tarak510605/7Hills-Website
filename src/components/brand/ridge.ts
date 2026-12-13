/**
 * The seven-peak ridge: the 7 Hills motif. One source of geometry so the
 * logo, dividers, loader and hero layers all share the same silhouette.
 */

export interface RidgeShape {
  /** Peak x positions (0–1) and heights (0 = baseline, 1 = top). */
  peaks: ReadonlyArray<readonly [number, number]>;
  /** Valley heights between consecutive peaks (length = peaks.length - 1). */
  valleys: readonly number[];
  /** Height at the left and right edges. */
  ends: readonly [number, number];
}

/** The signature silhouette: seven peaks, the fourth the tallest. */
export const SEVEN_PEAKS: RidgeShape = {
  peaks: [
    [0.075, 0.46],
    [0.205, 0.72],
    [0.33, 0.56],
    [0.475, 1],
    [0.61, 0.64],
    [0.74, 0.8],
    [0.885, 0.5],
  ],
  valleys: [0.3, 0.36, 0.33, 0.4, 0.42, 0.3],
  ends: [0.2, 0.22],
};

/** Softer background ranges for the hero parallax layers. */
export const HERO_LAYERS: RidgeShape[] = [
  {
    peaks: [[0.06, 0.55], [0.2, 0.82], [0.36, 0.62], [0.52, 0.9], [0.66, 0.7], [0.8, 0.95], [0.94, 0.6]],
    valleys: [0.42, 0.5, 0.45, 0.52, 0.5, 0.46],
    ends: [0.4, 0.45],
  },
  SEVEN_PEAKS,
  {
    peaks: [[0.1, 0.42], [0.24, 0.6], [0.4, 0.46], [0.55, 0.7], [0.7, 0.5], [0.83, 0.66], [0.97, 0.44]],
    valleys: [0.28, 0.3, 0.27, 0.33, 0.3, 0.29],
    ends: [0.25, 0.3],
  },
  {
    peaks: [[0.04, 0.3], [0.18, 0.44], [0.33, 0.34], [0.5, 0.5], [0.64, 0.36], [0.8, 0.48], [0.95, 0.32]],
    valleys: [0.2, 0.22, 0.2, 0.24, 0.22, 0.2],
    ends: [0.16, 0.18],
  },
];

/** Polyline points through ends, peaks and valleys, in a w×h box (y down). */
export function ridgePoints(shape: RidgeShape, w: number, h: number): Array<[number, number]> {
  const y = (v: number) => +(h - v * h).toFixed(2);
  const pts: Array<[number, number]> = [[0, y(shape.ends[0])]];
  shape.peaks.forEach(([px, py], i) => {
    pts.push([+(px * w).toFixed(2), y(py)]);
    const next = shape.peaks[i + 1];
    const valley = shape.valleys[i];
    if (next && valley !== undefined) pts.push([+(((px + next[0]) / 2) * w).toFixed(2), y(valley)]);
  });
  pts.push([w, y(shape.ends[1])]);
  return pts;
}

/** Open stroke path along the ridge. */
export function ridgeStroke(shape: RidgeShape, w: number, h: number): string {
  return ridgePoints(shape, w, h)
    .map(([x, yy], i) => `${i ? "L" : "M"}${x} ${yy}`)
    .join(" ");
}

/** Closed fill path (ridge down to the bottom edge). */
export function ridgeFill(shape: RidgeShape, w: number, h: number, bottom = h): string {
  return `${ridgeStroke(shape, w, h)} L${w} ${bottom} L0 ${bottom} Z`;
}

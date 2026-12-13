/**
 * The 7 Hills logo, traced as vectors from the original artwork
 * (docs/original-logo.webp) so it stays sharp at every size.
 * One source for the site header, footer, favicon, OG image and public/brand/logo.svg.
 */

/** Crop around the artwork, in the tracing's coordinate space. */
export const LOGO_VIEWBOX = { x: 24, y: 128, w: 818, h: 308 };

export const LOGO_COLORS = {
  seven: "#00903c",
  ridge: "#3b7660",
  olive: "#9db148",
  swoosh: "#d3ea1e",
  letters: "#3c6f5d",
} as const;

/** The big serif "7". */
export const SEVEN_PATH =
  "M60 135 L240 135 L240 146 C208 204 158 318 134 424 C131 434 112 438 97 431 C112 340 160 244 210 166 L84 166 C68 167 56 176 47 194 L43 192 C47 170 53 151 60 135 Z";

/** The dark mountain line, from the left edge, behind the 7, up to the tall peak and down. */
export const RIDGE_PATH =
  "M28 300 L135 284 L175 262 L215 232 L245 198 L268 200 L300 220 L322 240 L333 232 L348 228 L378 205 L400 180 L412 150 L432 135 L448 145 L462 185 L475 220 L468 245 M470 238 L492 238 L522 252 L548 268 L582 296";

/** The olive hill line running out to the right. */
export const OLIVE_PATH =
  "M178 322 L232 300 L262 290 L302 300 L335 296 L372 302 L405 322 L432 302 L458 296 L482 310 L503 335 M500 332 L525 318 L552 300 L576 290 L602 278 L632 298 L660 328 L690 330 L722 342 L762 360 L838 380 M636 335 L615 356";

/** The yellow-green swoosh under the hills. */
export const SWOOSH_PATH =
  "M234 316 C320 302 420 336 500 364 C560 384 612 370 646 344 C614 384 560 400 496 382 C420 356 320 326 234 322 Z";

/** "HILLS": serif capitals built from rectangles, plus the S as one stroke. */
export const LETTER_RECTS: ReadonlyArray<readonly [number, number, number, number]> = [
  // H
  [181, 345, 8, 85], [229, 345, 8, 85], [175, 345, 20, 3.5], [175, 426.5, 20, 3.5], [223, 345, 20, 3.5], [223, 426.5, 20, 3.5], [189, 384, 40, 4],
  // I
  [255, 345, 8, 85], [249, 345, 20, 3.5], [249, 426.5, 20, 3.5],
  // L
  [283, 345, 8, 85], [277, 345, 20, 3.5], [277, 426.5, 38, 3.5], [312, 411, 3.5, 19],
  // L
  [327, 345, 8, 85], [321, 345, 20, 3.5], [321, 426.5, 38, 3.5], [356, 411, 3.5, 19],
];
export const LETTER_S_PATH = "M389 356 C384 344 367 343 367 360 C367 382 393 385 393 408 C393 432 369 433 364 418";
export const LETTER_S_WIDTH = 7;

export const STROKE_WIDTH = 5;

/** Standalone SVG markup with the original colours (public/brand/logo.svg, scripts). */
export function logoSvgMarkup({ background }: { background?: string } = {}): string {
  const { x, y, w, h } = LOGO_VIEWBOX;
  const c = LOGO_COLORS;
  const rects = LETTER_RECTS.map(([rx, ry, rw, rh]) => `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}"/>`).join("");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="7 Hills Paper Products">`,
    background ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${background}"/>` : "",
    `<g fill="none" stroke-width="${STROKE_WIDTH}" stroke-linejoin="round" stroke-linecap="round">`,
    `<path d="${RIDGE_PATH}" stroke="${c.ridge}"/>`,
    `<path d="${OLIVE_PATH}" stroke="${c.olive}"/>`,
    `</g>`,
    `<path d="${SWOOSH_PATH}" fill="${c.swoosh}"/>`,
    `<path d="${SEVEN_PATH}" fill="${c.seven}"/>`,
    `<g fill="${c.letters}">${rects}</g>`,
    `<path d="${LETTER_S_PATH}" fill="none" stroke="${c.letters}" stroke-width="${LETTER_S_WIDTH}" stroke-linecap="butt"/>`,
    `</svg>`,
  ].join("");
}

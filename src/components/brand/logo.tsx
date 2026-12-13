import {
  LETTER_RECTS,
  LETTER_S_PATH,
  LETTER_S_WIDTH,
  LOGO_COLORS as C,
  LOGO_VIEWBOX as V,
  OLIVE_PATH,
  RIDGE_PATH,
  SEVEN_PATH,
  STROKE_WIDTH,
  SWOOSH_PATH,
} from "./logo-art";

/**
 * The 7 Hills logo artwork, vector-traced from the original.
 * Colours can be overridden with CSS variables (--logo-ridge, --logo-letters…),
 * which the admin dark theme uses. `weight` thickens the hill lines a little
 * at small sizes so they don't fade out.
 */
export function LogoArt({ className, title, weight = 1 }: { className?: string; title?: string; weight?: number }) {
  return (
    <svg
      viewBox={`${V.x} ${V.y} ${V.w} ${V.h}`}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <g fill="none" strokeWidth={STROKE_WIDTH * weight} strokeLinejoin="round" strokeLinecap="round">
        <path d={RIDGE_PATH} stroke={`var(--logo-ridge, ${C.ridge})`} />
        <path d={OLIVE_PATH} stroke={`var(--logo-olive, ${C.olive})`} />
      </g>
      <path d={SWOOSH_PATH} fill={`var(--logo-swoosh, ${C.swoosh})`} />
      <path d={SEVEN_PATH} fill={`var(--logo-seven, ${C.seven})`} />
      <g fill={`var(--logo-letters, ${C.letters})`}>
        {LETTER_RECTS.map(([x, y, w, h], i) => (
          <rect key={i} x={x} y={y} width={w} height={h} />
        ))}
      </g>
      <path d={LETTER_S_PATH} fill="none" stroke={`var(--logo-letters, ${C.letters})`} strokeWidth={LETTER_S_WIDTH} />
    </svg>
  );
}

/** Just the "7", for tight spaces (collapsed admin header). */
export function SevenGlyph({ className }: { className?: string }) {
  return (
    <svg viewBox="38 130 206 312" className={className} aria-hidden="true">
      <path d={SEVEN_PATH} fill={`var(--logo-seven, ${C.seven})`} />
    </svg>
  );
}

/** Full lockup: the logo plus "Paper Products". */
export function Logo({ compact = false, className = "" }: { compact?: boolean; className?: string }) {
  if (compact) {
    return (
      <span className={`inline-flex items-center ${className}`}>
        <SevenGlyph className="h-8 w-auto" />
        <span className="sr-only">7 Hills Paper Products</span>
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center gap-3 ${className}`}>
      <LogoArt className="h-12 w-auto sm:h-[3.25rem]" weight={1.5} />
      <span aria-hidden="true" className="hidden border-l border-line-strong pl-3 min-[390px]:block text-[0.66rem] font-semibold uppercase leading-[1.25] tracking-[0.16em] text-ink-soft">
        Paper
        <br />
        Products
      </span>
      <span className="sr-only">7 Hills Paper Products</span>
    </span>
  );
}

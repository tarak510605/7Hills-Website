import { OLIVE_PATH, RIDGE_PATH } from "./logo-art";

/** The olive line without the logo's short closing stroke, which reads as a stray mark when stretched. */
export const HORIZON_OLIVE = OLIVE_PATH.replace(/\s*M636 335 L615 356$/, "");

/**
 * The two hill lines from the 7 Hills logo, stretched into a horizon.
 * Strokes keep their width however wide the drawing is stretched.
 */
export function HillLines({
  className,
  ridge = "var(--color-forest)",
  olive = "var(--color-moss)",
}: {
  className?: string;
  ridge?: string;
  olive?: string;
}) {
  return (
    <svg viewBox="28 130 812 255" preserveAspectRatio="none" className={className} fill="none" aria-hidden="true">
      <g strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke">
        <path d={RIDGE_PATH} stroke={ridge} vectorEffect="non-scaling-stroke" />
        <path d={HORIZON_OLIVE} stroke={olive} vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

/** Loading state: the logo's ridge line draws itself. Respects reduced motion via global CSS. */
export function HillLoader({ label = "Loading" }: { label?: string }) {
  return (
    <div role="status" className="flex flex-col items-center gap-3 py-16 text-ink-muted">
      <svg viewBox="20 125 600 180" className="w-36" fill="none" aria-hidden="true">
        <path d={RIDGE_PATH} stroke="var(--color-line)" strokeWidth="6" strokeLinejoin="round" strokeLinecap="round" />
        <path
          d={RIDGE_PATH}
          pathLength={1}
          strokeDasharray="1"
          stroke="var(--color-forest)"
          strokeWidth="6"
          strokeLinejoin="round"
          strokeLinecap="round"
          className="[animation:ridge-draw_1.6s_var(--ease-paper)_infinite_alternate]"
        />
      </svg>
      <span className="text-sm">{label}…</span>
    </div>
  );
}

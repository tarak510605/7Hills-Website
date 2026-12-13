import { useId } from "react";
import { formatInt, mlToOz } from "@/lib/domain/format";
import type { CatalogProduct } from "@/types/catalog";
import { CupBody, PlateBody, cupGeometry, paletteFor, type ArtSpec } from "./cup-art";

/**
 * Parametric spec diagram. The cup is drawn to true proportions from
 * top diameter, bottom diameter and height (mm), with dimension lines.
 * Plates show diameter and depth.
 */

type DiagramProduct = Pick<
  CatalogProduct,
  "name" | "capacity_ml" | "top_diameter_mm" | "bottom_diameter_mm" | "height_mm" | "wall_type" | "color" | "print_type"
> & { category: Pick<CatalogProduct["category"], "kind"> };

const INK = "var(--color-ink)";
const DIM = "var(--color-kraft-deep)";

function DimLine({ x1, y1, x2, y2, label, side = "above", marker }: { x1: number; y1: number; x2: number; y2: number; label: string; side?: "above" | "below" | "right"; marker: string }) {
  const vertical = x1 === x2;
  const tick = 5;
  const lx = vertical ? x1 + 10 : (x1 + x2) / 2;
  const ly = vertical ? (y1 + y2) / 2 + 4 : side === "below" ? y1 + 17 : y1 - 8;
  return (
    <g stroke={DIM} strokeWidth={1.1}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} markerStart={`url(#${marker})`} markerEnd={`url(#${marker})`} />
      {vertical ? (
        <>
          <line x1={x1 - tick} y1={y1} x2={x1 + tick} y2={y1} />
          <line x1={x1 - tick} y1={y2} x2={x1 + tick} y2={y2} />
        </>
      ) : (
        <>
          <line x1={x1} y1={y1 - tick} x2={x1} y2={y1 + tick} />
          <line x1={x2} y1={y2 - tick} x2={x2} y2={y2 + tick} />
        </>
      )}
      <text
        x={lx}
        y={ly}
        textAnchor={vertical ? "start" : "middle"}
        fontSize={12.5}
        fontWeight={600}
        fill={INK}
        stroke="none"
        fontFamily="var(--font-sans)"
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {label}
      </text>
    </g>
  );
}

export function SpecDiagram({ product, className = "" }: { product: DiagramProduct; className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const p = product;
  const isPlate = p.category.kind === "plate";
  const spec: ArtSpec = {
    kind: p.category.kind,
    wall: p.wall_type,
    color: p.color,
    print: p.print_type,
    top: p.top_diameter_mm,
    bottom: p.bottom_diameter_mm,
    height: p.height_mm,
  };
  const hasDims = isPlate ? p.top_diameter_mm != null : p.top_diameter_mm != null && p.height_mm != null;
  const pal = paletteFor(p.color, p.category.kind);
  const W = 360;
  const H = 300;

  const summary = isPlate
    ? `${p.name}: diameter ${p.top_diameter_mm ?? "not specified"} mm${p.height_mm ? `, depth ${p.height_mm} mm` : ""}.`
    : `${p.name}: top diameter ${p.top_diameter_mm ?? "?"} mm, bottom diameter ${p.bottom_diameter_mm ?? "?"} mm, height ${p.height_mm ?? "?"} mm${p.capacity_ml ? `, capacity ${p.capacity_ml} ml` : ""}.`;

  return (
    <figure className={`rounded-card border border-line bg-card p-4 sm:p-6 ${className}`}>
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto w-full max-w-md" role="img" aria-label={`Dimension drawing. ${summary}`}>
        <defs>
          <marker id={`arrow${uid}`} viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M0 1 L9 5 L0 9" fill="none" stroke={DIM} strokeWidth="1.5" />
          </marker>
          <pattern id={`grid${uid}`} width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M20 0H0V20" fill="none" stroke="#efe4d0" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width={W} height={H} fill={`url(#grid${uid})`} rx={12} />

        {isPlate ? (
          (() => {
            const d = p.top_diameter_mm ?? 230;
            const r = Math.min(130, d * 0.55);
            const cx = W / 2;
            const cy = 150;
            const depth = p.height_mm;
            return (
              <>
                <PlateBody cx={cx} cy={cy} r={r} pal={pal} />
                <DimLine marker={`arrow${uid}`} x1={cx - r} y1={cy - r * 0.36 - 22} x2={cx + r} y2={cy - r * 0.36 - 22} label={`${formatInt(d)} mm across`} />
                {depth != null && (
                  <DimLine marker={`arrow${uid}`} x1={cx + r + 14} y1={cy - 4} x2={cx + r + 14} y2={cy + 4 + depth * 0.6} label={`${depth} mm`} side="right" />
                )}
                <text x={cx} y={H - 22} textAnchor="middle" fontSize={12} fill="var(--color-ink-muted)" fontFamily="var(--font-sans)">
                  About a {(d / 25.4).toFixed(0)} inch plate
                </text>
              </>
            );
          })()
        ) : (
          (() => {
            const g = cupGeometry(spec, { w: W - 60, h: H, maxW: 170, maxH: 190, cy: 150 });
            const shift = -14;
            return (
              <g transform={`translate(${shift + 30} 0)`}>
                <ellipse cx={g.cx} cy={g.baseY + 8} rx={g.botR + 26} ry={7} fill="#3c2814" opacity={0.1} />
                <CupBody g={g} spec={spec} pal={pal} ids={{ grad: `dg${uid}`, clip: `dc${uid}` }} />
                <DimLine marker={`arrow${uid}`}
                  x1={g.cx - g.topR}
                  y1={g.rimY - g.ry - 18}
                  x2={g.cx + g.topR}
                  y2={g.rimY - g.ry - 18}
                  label={p.top_diameter_mm != null ? `Top ${p.top_diameter_mm} mm wide` : "Top width not listed"}
                />
                <DimLine marker={`arrow${uid}`}
                  x1={g.cx - g.botR}
                  y1={g.baseY + 24}
                  x2={g.cx + g.botR}
                  y2={g.baseY + 24}
                  label={p.bottom_diameter_mm != null ? `Base ${p.bottom_diameter_mm} mm wide` : "Base width not listed"}
                  side="below"
                />
                <DimLine marker={`arrow${uid}`}
                  x1={g.cx + g.topR + 22}
                  y1={g.rimY}
                  x2={g.cx + g.topR + 22}
                  y2={g.baseY}
                  label={p.height_mm != null ? `${p.height_mm} mm` : "n/a"}
                  side="right"
                />
                {p.capacity_ml != null && (
                  <g>
                    <rect x={g.cx - 38} y={(g.rimY + g.baseY) / 2 - 13} width={76} height={26} rx={13} fill="var(--color-card)" stroke="var(--color-line-strong)" />
                    <text
                      x={g.cx}
                      y={(g.rimY + g.baseY) / 2 + 4.5}
                      textAnchor="middle"
                      fontSize={12.5}
                      fontWeight={700}
                      fill={INK}
                      fontFamily="var(--font-sans)"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatInt(p.capacity_ml)} ml
                    </text>
                  </g>
                )}
              </g>
            );
          })()
        )}
      </svg>
      <figcaption className="mt-3 text-center text-sm text-ink-muted">
        {hasDims ? (
          <>
            Drawn to scale from the product&apos;s specifications
            {!isPlate && p.capacity_ml != null && <>. {formatInt(p.capacity_ml)} ml is about {mlToOz(p.capacity_ml)} oz</>}
          </>
        ) : (
          <>Illustrative shape. Exact dimensions are available on request.</>
        )}
      </figcaption>
    </figure>
  );
}

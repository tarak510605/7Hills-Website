"use client";

import { m, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useId, useMemo, useState, type ReactNode } from "react";
import { dieline, rimCreasePath, seamFlapPath, seamLine, sidewallBounds, sidewallPath, type Dieline } from "@/lib/domain/dieline";
import { formatInt, mlToOz } from "@/lib/domain/format";
import { WALL_LABEL } from "@/lib/domain/specs";
import type { PrintType, WallType } from "@/types/catalog";

export interface HeroCup {
  key: string;
  label: string;
  name: string;
  href: string | null;
  capacity: number;
  gsm: number | null;
  wall: WallType | null;
  /** Finish, for the hero line-up's drawing. */
  color: string | null;
  print: PrintType;
  top: number;
  bottom: number;
  height: number;
}

const W = 640;
const H = 420;
const PAD = 28;
/** Room each side for the "… mm side" label. */
const SIDE = 84;
/** Room under the blank for the "… mm top edge" label. */
const LABEL_ROW = 34;

/**
 * The hero's one memorable thing: the flat die-line a paper cup is cut from,
 * drawn to scale from the selected product's real dimensions. Choosing a size
 * redraws the blank, so buyers see sizes as the factory does.
 */
export function HeroDieline({ cups, sample }: { cups: HeroCup[]; sample: boolean }) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [index, setIndex] = useState(Math.min(1, cups.length - 1));
  const items = useMemo(
    () => cups.map((c) => ({ cup: c, d: dieline(c) })).filter((x): x is { cup: HeroCup; d: Dieline } => x.d !== null),
    [cups],
  );

  // One scale for every size, so switching sizes shows real relative size.
  // The largest blank, its label row and the largest base disc (in a strip
  // along the bottom) must all fit without overlapping.
  const scale = useMemo(() => {
    let w = 0;
    let h = 0;
    let disc = 0;
    for (const { d } of items) {
      const b = sidewallBounds(d);
      w = Math.max(w, b.maxX - b.minX);
      h = Math.max(h, b.maxY - b.minY);
      disc = Math.max(disc, d.discDiameter);
    }
    return Math.min((W - SIDE * 2) / (w || 1), (H - PAD * 2 - LABEL_ROW) / (h + disc || 1));
  }, [items]);

  const current = items[Math.min(index, items.length - 1)];
  if (!current) return null;
  const { cup, d } = current;
  const b = sidewallBounds(d);
  const cx = W / 2;
  const cy = PAD - b.minY * scale;
  const outer = sidewallPath(d, cx, cy, scale);
  const crease = rimCreasePath(d, cx, cy, scale);
  const seam = seamLine(d, cx, cy, scale);
  const half = (d.angle + d.seamAngle) / 2;
  // Slant dimension along the left edge, offset outward.
  const off = 16;
  const nx = -Math.cos(half);
  const ny = Math.sin(half);
  const ex1 = cx + d.innerR * scale * Math.sin(-half) + nx * off;
  const ey1 = cy + d.innerR * scale * Math.cos(half) + ny * off;
  const ex2 = cx + d.outerR * scale * Math.sin(-half) + nx * off;
  const ey2 = cy + d.outerR * scale * Math.cos(half) + ny * off;
  const discR = (d.discDiameter / 2) * scale;
  const discX = W - PAD - discR;
  const discY = H - PAD - discR;
  const tween = reduce ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div className="rounded-panel border border-line bg-card">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
        <p id={`${uid}-label`} className="text-sm font-semibold text-ink">
          The flat paper a cup is made from, drawn to scale
        </p>
        <div role="radiogroup" aria-labelledby={`${uid}-label`} className="flex gap-1">
          {items.map(({ cup: c }, i) => (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={i === index}
              onClick={() => setIndex(i)}
              className="h-9 rounded-control px-3 text-sm font-semibold text-ink-soft tnum transition-colors hover:bg-paper-deep aria-checked:bg-forest aria-checked:text-paper"
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox={`0 0 ${W} ${H}`} className="block max-h-[max(15rem,calc(100svh-22rem))] w-full"
        // Cutting-mat grid as a CSS background, so it fills the whole width even
        // when the drawing is scaled down to fit a short screen.
        style={{
          backgroundImage:
            "linear-gradient(var(--dieline-grid) 1px, transparent 1px), linear-gradient(90deg, var(--dieline-grid) 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
        role="img" aria-label={`The flat paper the ${cup.name} is made from: a curved side panel ${Math.round(d.slant)} mm tall with a ${Math.round(d.rimArc)} mm top edge that rolls into the ${cup.top} mm rim, and a ${Math.round(d.discDiameter)} mm base disc.`}>
        <defs>
          <pattern id={`${uid}-glue`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="6" stroke="var(--color-moss)" strokeWidth="1.2" opacity=".5" />
          </pattern>
        </defs>

        {/* Board */}
        <m.path d={outer} animate={{ d: outer }} transition={tween} fill="#fbfbf7" />
        {/* Glued seam overlap (hatched) */}
        <m.path d={seamFlapPath(d, cx, cy, scale)} animate={{ d: seamFlapPath(d, cx, cy, scale) }} transition={tween} fill={`url(#${uid}-glue)`} />
        {/* Cut line */}
        <m.path
          d={outer}
          animate={{ d: outer, pathLength: 1 }}
          initial={reduce ? false : { pathLength: 0 }}
          transition={{ d: tween, pathLength: { duration: 1.4, ease: [0.22, 1, 0.36, 1], delay: 0.15 } }}
          fill="none"
          stroke="var(--color-moss)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        {/* Crease lines: rolled rim and seam fold */}
        <m.path d={crease} animate={{ d: crease }} transition={tween} fill="none" stroke="var(--color-hill-ink)" strokeWidth="1.2" strokeDasharray="6 5" />
        <m.path d={seam} animate={{ d: seam }} transition={tween} fill="none" stroke="var(--color-hill-ink)" strokeWidth="1.2" strokeDasharray="6 5" />

        {/* Slant (sidewall height along the board) */}
        <g stroke="var(--color-ink-muted)" strokeWidth="1">
          <line x1={ex1} y1={ey1} x2={ex2} y2={ey2} />
          <line x1={ex1 - nx * 5} y1={ey1 - ny * 5} x2={ex1 + nx * 5} y2={ey1 + ny * 5} />
          <line x1={ex2 - nx * 5} y1={ey2 - ny * 5} x2={ex2 + nx * 5} y2={ey2 + ny * 5} />
        </g>
        <text
          x={(ex1 + ex2) / 2 + nx * 12}
          y={(ey1 + ey2) / 2 + ny * 12}
          textAnchor="end"
          fontSize="13"
          fontWeight="600"
          fill="var(--color-ink)"
          className="dieline-dim"
          style={{ fontVariantNumeric: "tabular-nums" }}
        >
          <tspan x={(ex1 + ex2) / 2 + nx * 12} dy="-0.2em">{Math.round(d.slant)} mm</tspan>
          <tspan x={(ex1 + ex2) / 2 + nx * 12} dy="1.2em">side</tspan>
        </text>

        {/* Length of the top edge, which rolls into the rim */}
        <text x={cx} y={cy + d.outerR * scale + 22} textAnchor="middle" fontSize="13" fontWeight="600" fill="var(--color-ink)" className="dieline-dim" style={{ fontVariantNumeric: "tabular-nums" }}>
          {Math.round(d.rimArc)} mm top edge, rolls into a {cup.top} mm wide rim
        </text>

        {/* Base disc with turn-up fold */}
        <g>
          <circle cx={discX} cy={discY} r={discR} fill="#fbfbf7" stroke="var(--color-moss)" strokeWidth="2" />
          <circle cx={discX} cy={discY} r={(cup.bottom / 2) * scale} fill="none" stroke="var(--color-hill-ink)" strokeWidth="1.2" strokeDasharray="5 4" />
          <text x={discX} textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-ink)" className="dieline-disc" style={{ fontVariantNumeric: "tabular-nums" }}>
            <tspan x={discX} y={discY - 3}>Base</tspan>
            <tspan x={discX} y={discY + 12}>{Math.round(d.discDiameter)} mm</tspan>
          </text>
        </g>

        {/* Key */}
        <g fontSize="11.5" fill="var(--color-ink-soft)" className="dieline-key">
          <rect x={PAD} y={H - 75} width={22} height={10} fill={`url(#${uid}-glue)`} stroke="var(--color-moss)" strokeWidth=".8" />
          <text x={PAD + 30} y={H - 66}>
            glued overlap
          </text>
          <line x1={PAD} y1={H - 46} x2={PAD + 22} y2={H - 46} stroke="var(--color-moss)" strokeWidth="2" />
          <text x={PAD + 30} y={H - 42}>
            cut line
          </text>
          <line x1={PAD} y1={H - 22} x2={PAD + 22} y2={H - 22} stroke="var(--color-hill-ink)" strokeWidth="1.2" strokeDasharray="6 5" />
          <text x={PAD + 30} y={H - 18}>
            fold line
          </text>
        </g>
      </svg>

      <dl className="grid grid-cols-2 border-t border-line sm:grid-cols-4">
        {(
          [
          ["Capacity", `${formatInt(cup.capacity)} ml (${mlToOz(cup.capacity)} oz)`],
          ["Board", cup.gsm ? `${cup.gsm} GSM` : "On request"],
          ["Wall", cup.wall ? WALL_LABEL[cup.wall] : "–"],
          [
            "Size",
            <>
              {cup.top} mm wide
              <br />
              {cup.height} mm tall
            </>,
          ],
          ] satisfies Array<[string, ReactNode]>
        ).map(([k, v], i) => (
          <div key={k} className={`px-4 py-3 sm:px-5 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""} border-line`}>
            <dt className="text-xs text-ink-muted">{k}</dt>
            <dd className="mt-0.5 font-semibold text-ink tnum">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-line px-4 py-3 text-sm text-ink-soft sm:px-5">
        {cup.href ? (
          <Link href={cup.href} className="font-semibold text-forest underline underline-offset-4">
            See the {cup.name}
          </Link>
        ) : (
          <>Typical trade size, for illustration.</>
        )}
        {sample && cup.href && <span className="text-ink-muted"> (sample product)</span>}
      </p>
    </div>
  );
}

"use client";

import { m, useReducedMotion } from "framer-motion";
import Link from "next/link";
import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { HORIZON_OLIVE } from "@/components/brand/hill-lines";
import { RIDGE_PATH } from "@/components/brand/logo-art";
import { CupBody, paletteFor, type CupGeometry } from "@/components/product/cup-art";
import { formatInt, mlToOz } from "@/lib/domain/format";
import { WALL_LABEL } from "@/lib/domain/specs";
import type { HeroCup } from "./hero-dieline";

const W = 720;
const H = 360;
/** The shelf the cups stand on. */
const SHELF_Y = 288;
const GAP = 34;
const SIDE = 26;
/** Room above the tallest cup for the lift and the height mark. */
const HEADROOM = 54;
const LIFT = 14;

/**
 * The hero's one memorable thing: the cups stand on a measuring shelf, drawn
 * to their true relative sizes from the catalogue's own dimensions. They rise
 * into place once on load; choosing a cup lifts it and shows its specs.
 */
export function HeroLineup({ cups, illustration }: { cups: HeroCup[]; illustration: boolean }) {
  const reduce = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const [index, setIndex] = useState(Math.min(1, cups.length - 1));
  const [focused, setFocused] = useState<number | null>(null);
  const refs = useRef<Array<SVGGElement | null>>([]);

  // One scale for every cup so their sizes compare truthfully.
  const sumTops = cups.reduce((s, c) => s + c.top, 0);
  const maxH = Math.max(...cups.map((c) => c.height));
  const scale = Math.min((W - SIDE * 2 - GAP * (cups.length - 1)) / sumTops, (SHELF_Y - HEADROOM) / maxH);
  const groupW = sumTops * scale + GAP * (cups.length - 1);
  let x = (W - groupW) / 2;
  const placed = cups.map((c) => {
    const topR = (c.top / 2) * scale;
    const cx = x + topR;
    x += topR * 2 + GAP;
    const botR = (c.bottom / 2) * scale;
    const ry = topR * 0.17;
    const bry = ry * (botR / topR);
    const g: CupGeometry = { cx, rimY: SHELF_Y - bry - c.height * scale, baseY: SHELF_Y - bry, topR, botR, ry, scale };
    return { cup: c, g };
  });

  const current = placed[index]!;
  const select = (i: number, focus = false) => {
    setIndex(i);
    if (focus) refs.current[i]?.focus();
  };
  const onKey = (e: KeyboardEvent, i: number) => {
    const n = placed.length;
    const next: Record<string, number> = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 };
    if (e.key in next) {
      e.preventDefault();
      select(next[e.key]!, true);
    }
  };

  // Ruler ticks along the shelf under the cups: every centimetre, longer every 5 cm (true scale).
  const rulerL = (W - groupW) / 2 - 12;
  const rulerR = W - rulerL;
  const ticks: Array<{ x: number; major: boolean }> = [];
  for (let mm = 0, i = 0; rulerL + mm * scale <= rulerR; mm += 10, i++) ticks.push({ x: rulerL + mm * scale, major: i % 5 === 0 });

  const { cup, g } = current;
  const hx = g.cx + g.topR + 14;

  return (
    <div className="min-w-0">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="block max-h-[max(14rem,calc(100svh-22rem))] w-full"
        role="radiogroup"
        aria-label="Cup sizes, drawn to scale"
      >
        {/* The logo's hills as a horizon behind the cups (stretched; strokes keep their width) */}
        <svg x={0} y={40} width={W} height={SHELF_Y - 44} viewBox="28 130 812 250" preserveAspectRatio="none" aria-hidden="true">
          <g fill="none" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round">
            <path d={RIDGE_PATH} stroke="var(--hero-ridge)" vectorEffect="non-scaling-stroke" />
            <path d={HORIZON_OLIVE} stroke="var(--hero-olive)" vectorEffect="non-scaling-stroke" />
          </g>
        </svg>

        {/* Shelf with a centimetre ruler */}
        <line x1={rulerL} y1={SHELF_Y} x2={rulerR} y2={SHELF_Y} stroke="var(--color-hill)" strokeWidth="1.5" />
        <g stroke="var(--hero-tick)" strokeWidth="1">
          {ticks.map((t, i) => (
            <line key={i} x1={t.x} y1={SHELF_Y} x2={t.x} y2={SHELF_Y + (t.major ? 9 : 5)} />
          ))}
        </g>

        {placed.map(({ cup: c, g: cg }, i) => {
          const selected = i === index;
          const pal = paletteFor(c.color, "cup");
          return (
            <g
              key={c.key}
              ref={(el) => {
                refs.current[i] = el;
              }}
              role="radio"
              aria-checked={selected}
              aria-label={c.name.includes(`${c.capacity} ml`) ? c.name : `${c.name}, ${c.capacity} ml`}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(i)}
              onKeyDown={(e) => onKey(e, i)}
              // Outline only for keyboard focus (:focus-visible), not after a click or tap.
              onFocus={(e) => setFocused(e.currentTarget.matches(":focus-visible") ? i : null)}
              onBlur={() => setFocused(null)}
              className="cursor-pointer outline-none"
            >
              {/* Contact shadow on the shelf */}
              <ellipse cx={cg.cx} cy={SHELF_Y} rx={cg.botR + 10} ry={4} fill="#000" opacity={0.28} />
              <m.g
                initial={reduce ? false : { y: 46, opacity: 0 }}
                animate={{ y: selected ? -LIFT : 0, opacity: 1 }}
                transition={
                  reduce
                    ? { duration: 0 }
                    : { y: { type: "spring", stiffness: 260, damping: 22, delay: 0.15 + i * 0.12 }, opacity: { duration: 0.35, delay: 0.15 + i * 0.12 } }
                }
              >
                <CupBody g={cg} spec={{ kind: "cup", wall: c.wall, color: c.color, print: c.print, top: c.top, bottom: c.bottom, height: c.height }} pal={pal} ids={{ grad: `hg${uid}${i}`, clip: `hc${uid}${i}` }} />
              </m.g>
              {/* Hit area, so the gaps between narrow cups still select */}
              <rect x={cg.cx - cg.topR - GAP / 2} y={cg.rimY - 20} width={cg.topR * 2 + GAP} height={SHELF_Y - cg.rimY + 60} fill="transparent" />
              {focused === i && (
                <rect
                  x={cg.cx - cg.topR - 10}
                  y={cg.rimY - LIFT - 12}
                  width={cg.topR * 2 + 20}
                  height={SHELF_Y - cg.rimY + LIFT + 56}
                  rx={6}
                  fill="none"
                  stroke="var(--color-hill)"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                />
              )}
              <text
                x={cg.cx}
                y={SHELF_Y + 30}
                textAnchor="middle"
                fontSize="17"
                fontWeight="700"
                className="lineup-ml"
                fill={selected ? "var(--color-hill)" : "var(--color-paper)"}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {formatInt(c.capacity)} ml
              </text>
              <text x={cg.cx} y={SHELF_Y + 50} textAnchor="middle" fontSize="12.5" className="lineup-oz" fill="var(--hero-muted)" style={{ fontVariantNumeric: "tabular-nums" }}>
                {mlToOz(c.capacity)} oz
              </text>
            </g>
          );
        })}

        {/* Height mark beside the chosen cup */}
        <m.g
          key={cup.key}
          initial={reduce ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: reduce ? 0 : 0.2 }}
          aria-hidden="true"
        >
          <g stroke="var(--color-hill)" strokeWidth="1">
            <line x1={hx} y1={g.rimY - LIFT} x2={hx} y2={g.baseY - LIFT} />
            <line x1={hx - 4} y1={g.rimY - LIFT} x2={hx + 4} y2={g.rimY - LIFT} />
            <line x1={hx - 4} y1={g.baseY - LIFT} x2={hx + 4} y2={g.baseY - LIFT} />
          </g>
          <text
            x={hx + 8}
            y={(g.rimY + g.baseY) / 2 - LIFT + 4}
            fontSize="12.5"
            fontWeight="600"
            className="lineup-oz"
            fill="var(--color-hill)"
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {cup.height} mm
          </text>
        </m.g>
      </svg>

      {/* Specs of the chosen cup */}
      <div className="mt-3 rounded-panel border border-paper/15 bg-paper/[0.06]" aria-live="polite">
        <dl className="grid grid-cols-2 sm:grid-cols-4">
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
            <div key={k} className={`px-4 py-2.5 ${i % 2 ? "border-l" : ""} ${i > 1 ? "border-t sm:border-t-0" : ""} ${i === 2 ? "sm:border-l" : ""} border-paper/15`}>
              <dt className="text-xs text-paper/70">{k}</dt>
              <dd className="mt-0.5 text-sm font-semibold text-paper tnum">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-paper/15 px-4 py-2.5 text-sm text-paper/75">
          {cup.href ? (
            <Link href={cup.href} className="font-semibold text-hill underline underline-offset-4">
              See the {cup.name}
            </Link>
          ) : (
            <>Typical trade sizes, for illustration.</>
          )}
          {illustration && cup.href && <span> (sample product)</span>}
        </p>
      </div>
    </div>
  );
}

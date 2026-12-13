import { useId } from "react";
import type { Category, PrintType, WallType } from "@/types/catalog";
import { SEVEN_PEAKS, ridgeStroke } from "@/components/brand/ridge";

/**
 * Parametric product illustrations, drawn from real product data.
 * Used as on-brand placeholders when a product has no photo, and as the
 * base of the spec diagram. Pure SVG, server-renderable, no images.
 */

export interface ArtSpec {
  kind: Category["kind"];
  wall: WallType | null;
  color: string | null;
  print: PrintType;
  top: number | null;
  bottom: number | null;
  height: number | null;
}

interface Palette {
  body: string;
  shade: string;
  light: string;
  rim: string;
  clear: boolean;
}

export function paletteFor(color: string | null, kind: Category["kind"]): Palette {
  const c = (color ?? "").toLowerCase();
  if (kind === "plastic-cup" || c.includes("clear") || c.includes("transparent"))
    return { body: "#e6eef0", shade: "#b8c9cc", light: "#ffffff", rim: "#cfdcde", clear: true };
  if (c.includes("kraft") || c.includes("brown"))
    return { body: "#c9a47a", shade: "#a27e57", light: "#dcbf9b", rim: "#b8946b", clear: false };
  if (c.includes("black"))
    return { body: "#2c2f2c", shade: "#1a1c1a", light: "#454945", rim: "#3a3d3a", clear: false };
  if (c.includes("silver") || c.includes("grey") || c.includes("gray"))
    return { body: "#dcdcd7", shade: "#b5b5af", light: "#f3f3ef", rim: "#c9c9c3", clear: false };
  if (c.includes("green"))
    return { body: "#5b7f4b", shade: "#45643a", light: "#7a9c69", rim: "#4f7041", clear: false };
  return { body: "#fbf8f1", shade: "#e2d8c6", light: "#ffffff", rim: "#efe6d6", clear: false };
}

export interface CupGeometry {
  cx: number;
  rimY: number;
  baseY: number;
  topR: number;
  botR: number;
  ry: number;
  scale: number;
}

export function cupGeometry(spec: Pick<ArtSpec, "top" | "bottom" | "height">, box: { w: number; h: number; maxW: number; maxH: number; cy?: number }): CupGeometry {
  const T = spec.top ?? 72;
  const B = spec.bottom ?? Math.round(T * 0.7);
  const H = spec.height ?? Math.round(T * 1.05);
  const scale = Math.min(box.maxH / H, box.maxW / T);
  const cx = box.w / 2;
  const total = H * scale;
  const cy = box.cy ?? box.h / 2;
  const rimY = cy - total / 2;
  return { cx, rimY, baseY: rimY + total, topR: (T / 2) * scale, botR: (B / 2) * scale, ry: (T / 2) * scale * 0.17, scale };
}

function CupBody({ g, spec, pal, ids }: { g: CupGeometry; spec: ArtSpec; pal: Palette; ids: { grad: string; clip: string } }) {
  const { cx, rimY, baseY, topR, botR, ry } = g;
  const bry = ry * (botR / topR);
  const body = `M${cx - topR} ${rimY} L${cx - botR} ${baseY} A${botR} ${bry} 0 0 0 ${cx + botR} ${baseY} L${cx + topR} ${rimY} Z`;
  const bandTop = rimY + (baseY - rimY) * 0.34;
  const bandBot = rimY + (baseY - rimY) * 0.7;
  const rAt = (y: number) => topR - (topR - botR) * ((y - rimY) / (baseY - rimY));
  const ridgeW = rAt(bandTop) * 2;

  return (
    <g>
      <defs>
        <linearGradient id={ids.grad} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={pal.shade} />
          <stop offset=".35" stopColor={pal.light} />
          <stop offset=".62" stopColor={pal.body} />
          <stop offset="1" stopColor={pal.shade} />
        </linearGradient>
        <clipPath id={ids.clip}>
          <path d={body} />
        </clipPath>
      </defs>

      {spec.wall === "double" && (
        <path
          d={`M${cx - topR - 2.5} ${rimY + 6} L${cx - botR - 2} ${baseY - 1} A${botR + 2} ${bry} 0 0 0 ${cx + botR + 2} ${baseY - 1} L${cx + topR + 2.5} ${rimY + 6} Z`}
          fill={pal.shade}
          opacity={0.9}
        />
      )}

      <path d={body} fill={`url(#${ids.grad})`} opacity={pal.clear ? 0.55 : 1} stroke={pal.clear ? "#9fb4b8" : "none"} strokeWidth={pal.clear ? 0.8 : 0} />

      <g clipPath={`url(#${ids.clip})`}>
        {spec.wall === "ripple" &&
          Array.from({ length: 15 }, (_, i) => {
            const t = (i + 0.5) / 15;
            const x1 = cx - topR + t * topR * 2;
            const x2 = cx - botR + t * botR * 2;
            return <path key={i} d={`M${x1} ${rimY + 5} L${x2} ${baseY}`} stroke={pal.shade} strokeWidth={1.6} opacity={0.55} />;
          })}
        {spec.print === "printed" && (
          <g>
            <rect x={cx - topR} y={bandTop} width={topR * 2} height={bandBot - bandTop} fill="var(--color-forest)" opacity={0.92} />
            <path
              d={ridgeStroke(SEVEN_PEAKS, ridgeW, (bandBot - bandTop) * 0.6)}
              transform={`translate(${cx - ridgeW / 2} ${bandTop + (bandBot - bandTop) * 0.2})`}
              fill="none"
              stroke="var(--color-hill)"
              strokeWidth={1.6}
              strokeLinejoin="round"
            />
          </g>
        )}
        {spec.print === "custom" && (
          <g>
            <rect
              x={cx - rAt(bandTop) * 0.62}
              y={bandTop}
              width={rAt(bandTop) * 1.24}
              height={bandBot - bandTop}
              rx={4}
              fill="none"
              stroke="var(--color-hill-ink)"
              strokeDasharray="3 3"
              strokeWidth={1.2}
            />
            <text
              x={cx}
              y={(bandTop + bandBot) / 2 + 3}
              textAnchor="middle"
              fontSize={Math.max(7, topR * 0.22)}
              fontWeight={700}
              letterSpacing=".08em"
              fill="var(--color-hill-ink)"
              fontFamily="var(--font-sans)"
            >
              YOUR LOGO
            </text>
          </g>
        )}
        {pal.clear && (
          <path d={`M${cx - topR * 0.55} ${rimY + 8} L${cx - botR * 0.55} ${baseY - 6}`} stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.8} />
        )}
      </g>

      {/* Rim */}
      <ellipse cx={cx} cy={rimY} rx={topR + 1.5} ry={ry + 1.2} fill={pal.rim} opacity={pal.clear ? 0.7 : 1} />
      <ellipse cx={cx} cy={rimY + 0.8} rx={topR - 1.6} ry={Math.max(1, ry - 1.6)} fill={pal.clear ? "#f5fafa" : pal.shade} opacity={pal.clear ? 0.6 : 0.55} />
    </g>
  );
}

function PlateBody({ cx, cy, r, pal }: { cx: number; cy: number; r: number; pal: Palette }) {
  const ry = r * 0.36;
  return (
    <g>
      <ellipse cx={cx} cy={cy + 4} rx={r} ry={ry} fill={pal.shade} />
      <ellipse cx={cx} cy={cy} rx={r} ry={ry} fill={pal.body} />
      <ellipse cx={cx} cy={cy} rx={r * 0.98} ry={ry * 0.97} fill="none" stroke={pal.light} strokeWidth={1.2} />
      <ellipse cx={cx} cy={cy + ry * 0.06} rx={r * 0.7} ry={ry * 0.68} fill={pal.shade} opacity={0.35} />
      <ellipse cx={cx} cy={cy + ry * 0.1} rx={r * 0.66} ry={ry * 0.62} fill={pal.body} />
      {Array.from({ length: 28 }, (_, i) => {
        const a = (i / 28) * Math.PI * 2;
        return (
          <line
            key={i}
            x1={cx + Math.cos(a) * r * 0.74}
            y1={cy + Math.sin(a) * ry * 0.74}
            x2={cx + Math.cos(a) * r * 0.95}
            y2={cy + Math.sin(a) * ry * 0.95}
            stroke={pal.shade}
            strokeWidth={0.9}
            opacity={0.6}
          />
        );
      })}
    </g>
  );
}

/** Square product illustration used in cards and galleries without photos. */
export function ProductArt({ spec, className, title }: { spec: ArtSpec; className?: string; title?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const pal = paletteFor(spec.color, spec.kind);
  const W = 240;
  const H = 240;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <defs>
        <radialGradient id={`bg${uid}`} cx=".5" cy=".42" r=".7">
          <stop offset="0" stopColor="#f1f2ec" />
          <stop offset="1" stopColor="#e4e7dd" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#bg${uid})`} />
      {/* faint ridge horizon */}
      <path d={ridgeStroke(SEVEN_PEAKS, W, 40)} transform={`translate(0 ${H * 0.6})`} fill="none" stroke="#d3d8ca" strokeWidth={1.4} strokeLinejoin="round" />
      {spec.kind === "plate" ? (
        <>
          <ellipse cx={W / 2} cy={H * 0.66} rx={88} ry={16} fill="#3c2814" opacity={0.1} />
          <PlateBody cx={W / 2} cy={H * 0.55} r={84} pal={pal} />
        </>
      ) : (
        (() => {
          const g = cupGeometry(spec, { w: W, h: H, maxW: 120, maxH: 140, cy: H * 0.5 });
          return (
            <>
              <ellipse cx={W / 2} cy={g.baseY + 6} rx={g.botR + 22} ry={7} fill="#3c2814" opacity={0.12} />
              <CupBody g={g} spec={spec} pal={pal} ids={{ grad: `g${uid}`, clip: `c${uid}` }} />
            </>
          );
        })()
      )}
    </svg>
  );
}

export { CupBody, PlateBody };

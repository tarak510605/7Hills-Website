import { ImageResponse } from "next/og";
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
} from "@/components/brand/logo-art";

export const OG_SIZE = { width: 1200, height: 630 };

/** Open Graph card: board-white, the real logo, a large condensed title. */
export function brandOgImage({ eyebrow, title, detail }: { eyebrow: string; title: string; detail?: string }) {
  const logoH = 120;
  const logoW = Math.round((logoH * V.w) / V.h);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f5f6f1", padding: "64px 80px", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <svg width={logoW} height={logoH} viewBox={`${V.x} ${V.y} ${V.w} ${V.h}`}>
            <path d={RIDGE_PATH} fill="none" stroke={C.ridge} strokeWidth={STROKE_WIDTH} strokeLinejoin="round" strokeLinecap="round" />
            <path d={OLIVE_PATH} fill="none" stroke={C.olive} strokeWidth={STROKE_WIDTH} strokeLinejoin="round" strokeLinecap="round" />
            <path d={SWOOSH_PATH} fill={C.swoosh} />
            <path d={SEVEN_PATH} fill={C.seven} />
            {LETTER_RECTS.map(([x, y, w, h], i) => (
              <rect key={i} x={x} y={y} width={w} height={h} fill={C.letters} />
            ))}
            <path d={LETTER_S_PATH} fill="none" stroke={C.letters} strokeWidth={LETTER_S_WIDTH} />
          </svg>
          <div style={{ display: "flex", borderLeft: "2px solid #b9beb1", paddingLeft: 24, fontSize: 26, letterSpacing: 4, textTransform: "uppercase", color: "#4a554e", fontWeight: 700 }}>
            Paper Products
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 26, color: "#55600f", fontWeight: 700 }}>{eyebrow}</div>
          <div style={{ marginTop: 10, fontSize: 70, lineHeight: 1.04, color: "#17201b", fontWeight: 800, letterSpacing: -1, maxWidth: 1000 }}>{title}</div>
          {detail && <div style={{ marginTop: 18, fontSize: 30, color: "#4a554e" }}>{detail}</div>}
        </div>
        <div style={{ display: "flex", height: 10, background: "#1f4d33", borderTop: "4px solid #d2da3a", margin: "0 -80px -64px" }} />
      </div>
    ),
    OG_SIZE,
  );
}

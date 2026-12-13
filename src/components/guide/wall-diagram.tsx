import type { WallType } from "@/types/catalog";

/** Cross-section of a cup wall: single, double (air gap) or ripple (fluted outer wrap). */
export function WallDiagram({ type }: { type: WallType }) {
  const board = "var(--color-kraft)";
  const coat = "var(--color-moss)";
  const label = { fontSize: 11, fill: "var(--color-ink-soft)", fontFamily: "var(--font-sans)" } as const;
  return (
    <svg viewBox="0 0 220 150" className="w-full" role="img" aria-label={`Cross-section of a ${type} wall cup`}>
      <rect width="220" height="150" rx="6" fill="var(--color-paper-deep)" />
      {/* drink side */}
      <rect x="16" y="20" width="44" height="110" rx="4" fill="var(--color-card)" />
      <text x="38" y="78" textAnchor="middle" {...label}>
        drink
      </text>
      {/* inner board + PE coating, with a leader line to its label */}
      <rect x="64" y="20" width="3" height="110" fill={coat} />
      <rect x="67" y="20" width="10" height="110" fill={board} />
      <line x1="65.5" y1="20" x2="65.5" y2="12" stroke={coat} strokeWidth="1" />
      {type === "double" && (
        <>
          <text x="101" y="78" textAnchor="middle" {...label}>
            air
          </text>
          <rect x="122" y="20" width="10" height="110" fill={board} />
        </>
      )}
      {type === "ripple" && (
        <>
          <path
            d={`M90 20 ${Array.from({ length: 11 }, (_, i) => `Q ${i % 2 ? 84 : 110} ${25 + i * 10} 90 ${30 + i * 10}`).join(" ")}`}
            fill="none"
            stroke={board}
            strokeWidth="6"
          />
          <rect x="110" y="20" width="4" height="110" fill={board} opacity=".6" />
        </>
      )}
      <text x="72" y="145" textAnchor="middle" {...label}>
        board
      </text>
      <text x="66" y="10" textAnchor="middle" {...label} fill="var(--color-hill-ink)">
        PE coating
      </text>
      <text x={type === "single" ? 150 : 170} y="78" textAnchor="middle" {...label}>
        your hand
      </text>
    </svg>
  );
}

import type { ReactNode } from "react";

export function Chip({ children, tone = "paper" }: { children: ReactNode; tone?: "paper" | "forest" | "hill" }) {
  const tones = {
    paper: "bg-paper-deep/80 text-ink-soft border-line",
    forest: "bg-forest text-paper border-forest",
    hill: "bg-hill-soft text-hill-ink border-hill/40",
  } as const;
  return (
    <span className={`inline-flex items-center rounded-control border px-2 py-0.5 text-xs font-semibold tnum ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  lead,
  align = "left",
  as: H = "h2",
  id,
}: {
  eyebrow?: string;
  title: ReactNode;
  lead?: ReactNode;
  align?: "left" | "center";
  as?: "h1" | "h2";
  id?: string;
}) {
  return (
    <div className={`max-w-2xl ${align === "center" ? "mx-auto text-center" : ""}`}>
      {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
      <H id={id} className={`${H === "h1" ? "text-h1" : "text-h2"} font-medium text-ink`}>
        {title}
      </H>
      {lead && <p className="mt-4 text-lead text-ink-soft">{lead}</p>}
    </div>
  );
}

export function SampleBadge() {
  return (
    <span className="inline-flex items-center rounded-control border border-dashed border-hill-ink/70 bg-warning-soft px-2 py-0.5 text-xs font-semibold text-hill-ink">
      Sample
    </span>
  );
}

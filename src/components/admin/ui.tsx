import type { ReactNode } from "react";

export function AdminHeader({ title, lead, actions }: { title: ReactNode; lead?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl">{title}</h1>
        {lead && <p className="mt-2 max-w-2xl text-ink-soft">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Panel({ title, description, children, id }: { title?: ReactNode; description?: ReactNode; children: ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-card border border-line bg-card p-5 sm:p-6">
      {title && <h2 className="font-display text-xl">{title}</h2>}
      {description && <p className="mt-1 text-sm text-ink-muted">{description}</p>}
      <div className={title || description ? "mt-5" : ""}>{children}</div>
    </section>
  );
}

const STATUS_TONE: Record<string, string> = {
  new: "bg-hill text-ink",
  contacted: "bg-[#dbe7f3] text-[#1f3a55]",
  quoted: "bg-[#e7def3] text-[#3d2a55]",
  won: "bg-[#d8ead9] text-[#1f4a29]",
  lost: "bg-paper-deep text-ink-muted",
  published: "bg-[#d8ead9] text-[#1f4a29]",
  draft: "bg-paper-deep text-ink-soft",
  sample: "bg-warning-soft text-hill-ink border border-dashed border-hill-ink/60",
};

/** Sentence case ("custom print" → "Custom print"), matching the rest of the site. */
const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function StatusPill({ status, children }: { status: string; children?: ReactNode }) {
  const label = children ?? status;
  return (
    <span className={`inline-flex items-center rounded-control px-2 py-0.5 text-xs font-bold ${STATUS_TONE[status] ?? "bg-paper-deep"}`}>
      {typeof label === "string" ? sentence(label) : label}
    </span>
  );
}

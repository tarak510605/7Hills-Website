import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { breadcrumbJsonLd, JsonLd } from "@/lib/seo/jsonld";

export function Breadcrumbs({ items }: { items: Array<{ name: string; href: string }> }) {
  const all = [{ name: "Home", href: "/" }, ...items];
  return (
    <>
      <nav aria-label="Breadcrumb" className="no-print text-sm text-ink-muted">
        <ol className="flex flex-wrap items-center gap-1">
          {all.map((it, i) => (
            <li key={it.href} className="inline-flex items-center gap-1">
              {i > 0 && <ChevronRight className="size-3.5" aria-hidden />}
              {i === all.length - 1 ? (
                <span aria-current="page" className="text-ink-soft">
                  {it.name}
                </span>
              ) : (
                <Link href={it.href} className="hover:text-ink hover:underline">
                  {it.name}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <JsonLd data={breadcrumbJsonLd(all)} />
    </>
  );
}

/** Standard page header used by inner pages. (`eyebrow` is accepted but not shown: the breadcrumb already says where you are.) */
export function PageHeader({
  title,
  lead,
  crumbs,
  children,
}: {
  /** Accepted for older call sites; not rendered. */
  eyebrow?: string;
  title: React.ReactNode;
  lead?: React.ReactNode;
  crumbs: Array<{ name: string; href: string }>;
  children?: React.ReactNode;
}) {
  return (
    <header className="container-page pb-10 pt-8 sm:pb-14 sm:pt-12">
      <Breadcrumbs items={crumbs} />
      <h1 className="mt-8 max-w-3xl text-h1 text-ink">{title}</h1>
      {lead && <p className="mt-4 max-w-2xl text-lead text-ink-soft">{lead}</p>}
      {children}
    </header>
  );
}

import type { ReactNode } from "react";
import { PageHeader } from "./breadcrumbs";

/** LAUNCH CHECKLIST: set to true once the owner or a lawyer has reviewed the legal pages. */
export const LEGAL_REVIEWED = false;

/** Layout for legal pages, with a visible "draft" notice until reviewed. */
export function LegalPage({ title, href, updated, children }: { title: string; href: string; updated: string; children: ReactNode }) {
  return (
    <>
      <PageHeader crumbs={[{ name: title, href }]} title={title} lead={`Last updated: ${updated}`} />
      <div className="container-page">
        {!LEGAL_REVIEWED && (
        <div className="mb-10 max-w-3xl rounded-card border border-dashed border-hill-ink/50 bg-warning-soft p-4 text-sm text-ink">
          <strong>Draft for review.</strong> This page is a sensible starting point, not legal advice. The business owner or a lawyer should review it before
          launch.
        </div>
        )}
        <div className="prose-paper max-w-3xl">{children}</div>
      </div>
    </>
  );
}

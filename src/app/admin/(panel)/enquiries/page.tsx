import { Download, Search } from "lucide-react";
import Link from "next/link";
import { AdminHeader, StatusPill } from "@/components/admin/ui";
import { controlClass } from "@/components/ui/field";
import { requireOwner } from "@/lib/admin/auth";
import { adminEnquiries, ENQUIRY_PAGE_SIZE } from "@/lib/admin/queries";
import { formatDateTimeIST } from "@/lib/domain/format";
import { ENQUIRY_STATUSES, type EnquiryStatus } from "@/types/enquiry";

export const metadata = { title: "Enquiries" };

const STATUS_LABEL: Record<EnquiryStatus | "all", string> = { all: "All", new: "New", contacted: "Contacted", quoted: "Quoted", won: "Won", lost: "Lost" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  const { supabase } = await requireOwner();
  const sp = await searchParams;
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const status = (ENQUIRY_STATUSES as readonly string[]).includes(str("status") ?? "") ? (str("status") as EnquiryStatus) : "all";
  const kind = str("kind") === "catalog" || str("kind") === "custom_print" ? (str("kind") as "catalog" | "custom_print") : "all";
  const q = str("q") ?? "";
  const page = Math.max(1, Number(str("page")) || 1);
  const { rows, total } = await adminEnquiries(supabase, { status, kind, q, page });
  const pages = Math.max(1, Math.ceil(total / ENQUIRY_PAGE_SIZE));

  const qs = (patch: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    const merged = { status: status === "all" ? undefined : status, kind: kind === "all" ? undefined : kind, q: q || undefined, page: undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "" && v !== "all") p.set(k, String(v));
    const s = p.toString();
    return s ? `?${s}` : "";
  };

  return (
    <>
      <AdminHeader
        title="Enquiries"
        lead="Every enquiry from the website. Click one to see details, reply, and track its progress."
        actions={
          <a href={`/admin/enquiries/export${qs({})}`} className="inline-flex h-11 items-center gap-2 rounded-control border border-line-strong px-5 font-semibold">
            <Download className="size-4" aria-hidden /> Export CSV
          </a>
        }
      />

      <div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <form className="relative flex-1" action="/admin/enquiries">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
          <label htmlFor="enq-q" className="sr-only">
            Search enquiries
          </label>
          <input id="enq-q" name="q" type="search" defaultValue={q} placeholder="Search name, company, phone, reference…" className={`${controlClass} pl-10`} />
          {status !== "all" && <input type="hidden" name="status" value={status} />}
          {kind !== "all" && <input type="hidden" name="kind" value={kind} />}
        </form>
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1 rounded-control border border-line bg-card p-1">
          {(["all", ...ENQUIRY_STATUSES] as const).map((s) => (
            <Link
              key={s}
              href={`/admin/enquiries${qs({ status: s })}`}
              aria-current={status === s ? "page" : undefined}
              className="rounded-[4px] px-3 py-1.5 text-sm font-semibold text-ink-soft aria-[current=page]:bg-forest aria-[current=page]:text-paper"
            >
              {STATUS_LABEL[s]}
            </Link>
          ))}
        </nav>
        <nav aria-label="Filter by type" className="flex gap-1 rounded-control border border-line bg-card p-1">
          {(
            [
              ["all", "All types"],
              ["catalog", "Catalogue"],
              ["custom_print", "Printing"],
            ] as const
          ).map(([k, label]) => (
            <Link
              key={k}
              href={`/admin/enquiries${qs({ kind: k })}`}
              aria-current={kind === k ? "page" : undefined}
              className="rounded-[4px] px-3 py-1.5 text-sm font-semibold text-ink-soft aria-[current=page]:bg-forest aria-[current=page]:text-paper"
            >
              {label}
            </Link>
          ))}
        </nav>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-card border border-dashed border-line-strong p-12 text-center text-ink-muted">
          {q || status !== "all" || kind !== "all" ? "No enquiries match these filters." : "No enquiries yet. When a visitor sends one, it will appear here and you'll be notified."}
        </div>
      ) : (
        <div className="relative overflow-x-auto rounded-card border border-line bg-card" tabIndex={0} role="region" aria-label="Enquiries table">
          <table className="w-full min-w-[44rem] text-sm">
            <caption className="sr-only">Enquiries, newest first</caption>
            <thead className="bg-paper-deep/60 text-left">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">From</th>
                <th scope="col" className="px-4 py-3 font-semibold">What</th>
                <th scope="col" className="px-4 py-3 font-semibold">Received</th>
                <th scope="col" className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} className={`border-t border-line hover:bg-paper-deep/40 ${e.is_read ? "" : "bg-hill-soft/30"}`}>
                  <td className="px-4 py-3">
                    <Link href={`/admin/enquiries/${e.id}`} className={`hover:underline ${e.is_read ? "font-medium" : "font-bold"}`}>
                      {!e.is_read && <span className="mr-2 inline-block size-2 rounded-full bg-hill align-middle" aria-hidden />}
                      {e.name}
                      {!e.is_read && <span className="sr-only"> (unread)</span>}
                    </Link>
                    <span className="block text-ink-muted">
                      {[e.company, e.city].filter(Boolean).join(" · ")} · <span className="tnum">{e.reference}</span>
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">
                    {e.kind === "custom_print"
                      ? `Custom print · ${e.print_cup_size ?? ""} · ${e.print_quantity ?? ""}`
                      : e.items.length
                        ? `${e.items.length} product${e.items.length === 1 ? "" : "s"}: ${e.items.slice(0, 2).map((i) => i.product_name).join(", ")}${e.items.length > 2 ? "…" : ""}`
                        : "General message"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-muted tnum">{formatDateTimeIST(e.created_at)}</td>
                  <td className="px-4 py-3">
                    <StatusPill status={e.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-5 flex items-center justify-between text-sm">
          <span className="text-ink-muted tnum">
            Page {page} of {pages} · {total} enquiries
          </span>
          <div className="flex gap-2">
            {page > 1 && (
              <Link className="rounded-control border border-line-strong px-4 py-2 font-semibold" href={`/admin/enquiries${qs({ page: page - 1 })}`}>
                Previous
              </Link>
            )}
            {page < pages && (
              <Link className="rounded-control border border-line-strong px-4 py-2 font-semibold" href={`/admin/enquiries${qs({ page: page + 1 })}`}>
                Next
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EnquiryActions } from "@/components/admin/enquiry-detail";
import { Panel, StatusPill } from "@/components/admin/ui";
import { requireOwner } from "@/lib/admin/auth";
import { adminEnquiry } from "@/lib/admin/queries";
import { formatDateTimeIST, formatInt } from "@/lib/domain/format";
import { QTY_UNIT_LABEL } from "@/lib/domain/price";

export const metadata = { title: "Enquiry" };

export default async function EnquiryPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  const { id } = await params;
  const { supabase } = await requireOwner();
  const e = await adminEnquiry(supabase, id);
  if (!e) notFound();

  const rows: Array<[string, string | null]> = [
    ["Name", e.name],
    ["Company", e.company],
    ["Phone", e.phone],
    ["Email", e.email],
    ["Delivery city", e.city],
    ["GSTIN", e.gstin],
    ["Received", formatDateTimeIST(e.created_at)],
    ["Consent given", formatDateTimeIST(e.consent_at)],
  ];
  const printRows: Array<[string, string | null]> = [
    ["Cup size", e.print_cup_size],
    ["Quantity", e.print_quantity],
    ["Colours", e.print_colors],
    ["Timeline", e.print_timeline],
  ];

  return (
    <>
      <Link href="/admin/enquiries" className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-forest hover:underline">
        <ArrowLeft className="size-4" aria-hidden /> All enquiries
      </Link>
      <header className="mb-8 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl sm:text-4xl">{e.name}</h1>
        <StatusPill status={e.status} />
        <span className="text-ink-muted tnum">{e.reference}</span>
        {e.kind === "custom_print" && <StatusPill status="sample">Custom print</StatusPill>}
      </header>

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
          {e.kind === "custom_print" ? (
            <Panel title="Print job">
              <dl className="grid gap-3 sm:grid-cols-2">
                {printRows.map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-sm text-ink-muted">{k}</dt>
                    <dd className="font-semibold">{v || "—"}</dd>
                  </div>
                ))}
                <div>
                  <dt className="text-sm text-ink-muted">Artwork</dt>
                  <dd className="font-semibold">{e.artwork_path ? "Attached (download on the right)" : "None"}</dd>
                </div>
              </dl>
            </Panel>
          ) : (
            <Panel title={`Products (${e.items.length})`}>
              {e.items.length === 0 ? (
                <p className="text-ink-muted">No products: this is a general enquiry. See the message below.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="text-left text-ink-muted">
                    <tr>
                      <th scope="col" className="pb-2 font-medium">Product</th>
                      <th scope="col" className="pb-2 text-right font-medium">Quantity</th>
                    </tr>
                  </thead>
                  <tbody>
                    {e.items.map((it) => (
                      <tr key={it.id} className="border-t border-line align-top">
                        <td className="py-3">
                          <span className="font-semibold">{it.product_name}</span>
                          {!it.product_id && <span className="ml-2 text-xs text-ink-muted">(product since deleted)</span>}
                          {it.note && <span className="mt-1 block text-ink-soft">Note: {it.note}</span>}
                        </td>
                        <td className="py-3 text-right font-semibold tnum">
                          {formatInt(it.quantity)} {it.quantity === 1 ? QTY_UNIT_LABEL[it.unit].one : QTY_UNIT_LABEL[it.unit].many}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Panel>
          )}
          {e.message && (
            <Panel title="Message">
              <p className="whitespace-pre-line">{e.message}</p>
            </Panel>
          )}
          <Panel title="Contact details">
            <dl className="grid gap-3 sm:grid-cols-2">
              {rows.map(([k, v]) => (
                <div key={k}>
                  <dt className="text-sm text-ink-muted">{k}</dt>
                  <dd className="break-words font-semibold">{v || "—"}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        </div>
        <Panel title="Follow up">
          <EnquiryActions enquiry={e} />
        </Panel>
      </div>
    </>
  );
}

import { requireOwner } from "@/lib/admin/auth";
import { csvResponse, toCsv } from "@/lib/admin/csv";
import { parseEnquiries } from "@/lib/admin/queries";
import { formatDateTimeIST } from "@/lib/domain/format";
import { QTY_UNIT_LABEL } from "@/lib/domain/price";
import { ENQUIRY_STATUSES } from "@/types/enquiry";

/** CSV of enquiries, honouring the inbox's status/type filters. */
export async function GET(req: Request) {
  const { supabase } = await requireOwner();
  const sp = new URL(req.url).searchParams;
  let q = supabase
    .from("enquiries")
    .select("*, items:enquiry_items(id,product_id,product_name,product_slug,quantity,unit,note,sort_order)")
    .order("created_at", { ascending: false })
    .limit(5000);
  const status = sp.get("status");
  if (status && (ENQUIRY_STATUSES as readonly string[]).includes(status)) q = q.eq("status", status);
  const kind = sp.get("kind");
  if (kind === "catalog" || kind === "custom_print") q = q.eq("kind", kind);
  const { data } = await q;
  const rows = parseEnquiries(data ?? []).map((e) => [
    e.reference,
    formatDateTimeIST(e.created_at),
    e.status,
    e.kind === "custom_print" ? "Custom print" : "Catalogue",
    e.name,
    e.company,
    e.phone,
    e.email,
    e.city,
    e.gstin,
    e.items.map((i) => `${i.product_name} × ${i.quantity} ${QTY_UNIT_LABEL[i.unit].many}${i.note ? ` (${i.note})` : ""}`).join("; "),
    [e.print_cup_size, e.print_quantity, e.print_colors, e.print_timeline].filter(Boolean).join(" · "),
    e.message,
    e.owner_notes,
  ]);
  const header = ["Reference", "Received (IST)", "Status", "Type", "Name", "Company", "Phone", "Email", "City", "GSTIN", "Products", "Print details", "Message", "Your notes"];
  return csvResponse(`7hills-enquiries-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(header, rows));
}

import { AlertTriangle, ArrowRight, CheckCircle2, Circle, Plus } from "lucide-react";
import Link from "next/link";
import { AdminHeader, Panel, StatusPill } from "@/components/admin/ui";
import { ButtonLink } from "@/components/ui/button";
import { requireOwner } from "@/lib/admin/auth";
import { adminEnquiries, adminProducts, adminSettings } from "@/lib/admin/queries";
import { formatDateTimeIST } from "@/lib/domain/format";
import { telegramConfigured } from "@/lib/notify/telegram";
import { turnstileEnabled } from "@/lib/server/guard";

export const metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const { supabase } = await requireOwner();
  const [products, { rows: recent, total }, { pub, notifications }] = await Promise.all([
    adminProducts(supabase),
    adminEnquiries(supabase, { page: 1 }),
    adminSettings(supabase),
  ]);
  const published = products.filter((p) => p.is_published).length;
  const samples = products.filter((p) => p.is_sample).length;
  const unread = recent.filter((e) => !e.is_read).length;

  const checklist = [
    { done: products.some((p) => !p.is_sample && p.is_published), label: "Publish your first real product", href: "/admin/products/new" },
    { done: Boolean(pub.company.phone || pub.company.whatsapp), label: "Add your phone and WhatsApp number", href: "/admin/settings#company" },
    { done: Boolean(pub.company.address_line), label: "Add your business address", href: "/admin/settings#company" },
    { done: notifications.emails.length > 0 && Boolean(process.env.RESEND_API_KEY), label: "Get enquiry alerts by email", href: "/admin/settings#notifications" },
    { done: Boolean(notifications.telegram_chat_id) && telegramConfigured(), label: "Get enquiry alerts on Telegram", href: "/admin/settings#notifications" },
    { done: turnstileEnabled(), label: "Spam protection (Turnstile) switched on", href: "/admin/settings#notifications" },
  ];

  return (
    <>
      <AdminHeader
        title="Welcome back"
        lead="Here's what's happening on your website."
        actions={
          <ButtonLink href="/admin/products/new">
            <Plus className="size-4" aria-hidden /> Add product
          </ButtonLink>
        }
      />

      {samples > 0 && (
        <div className="mb-6 flex gap-3 rounded-card border border-dashed border-hill-ink/60 bg-warning-soft p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-hill-ink" aria-hidden />
          <p>
            <strong>{samples} sample products</strong> are in your catalogue for design preview. They can never be published. Edit them with your real details
            and switch off “Sample product”, or delete them.{" "}
            <Link href="/admin/products?filter=sample" className="font-semibold underline">
              Review samples
            </Link>
          </p>
        </div>
      )}

      <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Unread enquiries", value: unread, href: "/admin/enquiries?status=new" },
          { label: "Total enquiries", value: total, href: "/admin/enquiries" },
          { label: "Published products", value: published, href: "/admin/products" },
          { label: "Drafts (hidden)", value: products.length - published, href: "/admin/products?filter=draft" },
        ].map((s) => (
          <Link key={s.label} href={s.href} className="rounded-card border border-line bg-card p-5 transition-colors hover:border-forest">
            <dt className="text-sm text-ink-muted">{s.label}</dt>
            <dd className="mt-1 font-display text-4xl tnum">{s.value}</dd>
          </Link>
        ))}
      </dl>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Panel title="Latest enquiries">
          {recent.length === 0 ? (
            <p className="text-ink-muted">No enquiries yet. They&apos;ll appear here as soon as someone sends one.</p>
          ) : (
            <ul className="divide-y divide-line">
              {recent.slice(0, 6).map((e) => (
                <li key={e.id}>
                  <Link href={`/admin/enquiries/${e.id}`} className="flex items-center gap-3 py-3 hover:bg-paper-deep/50">
                    {!e.is_read && <span className="size-2 shrink-0 rounded-full bg-hill" aria-label="Unread" />}
                    <div className="min-w-0 flex-1">
                      <p className={`truncate ${e.is_read ? "" : "font-bold"}`}>
                        {e.name}
                        {e.company ? ` · ${e.company}` : ""}
                      </p>
                      <p className="truncate text-sm text-ink-muted">
                        {e.reference} · {e.kind === "custom_print" ? "Custom print" : `${e.items.length} product${e.items.length === 1 ? "" : "s"}`} ·{" "}
                        {formatDateTimeIST(e.created_at)}
                      </p>
                    </div>
                    <StatusPill status={e.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link href="/admin/enquiries" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-forest hover:underline">
            All enquiries <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Panel>

        <Panel title="Launch checklist" description="Finish these to get the most from your website.">
          <ul className="space-y-2">
            {checklist.map((c) => (
              <li key={c.label}>
                <Link href={c.href} className="flex items-center gap-3 rounded-control px-2 py-2 hover:bg-paper-deep">
                  {c.done ? <CheckCircle2 className="size-5 text-success" aria-hidden /> : <Circle className="size-5 text-ink-muted" aria-hidden />}
                  <span className={c.done ? "text-ink-muted line-through" : ""}>{c.label}</span>
                  <span className="sr-only">{c.done ? "(done)" : "(to do)"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      </div>
    </>
  );
}

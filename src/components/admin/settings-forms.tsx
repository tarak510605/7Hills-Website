"use client";

import { ArrowDown, ArrowUp, Loader2, Plus, Save, Send, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { findTelegramChats, saveSetting, testEmail, testTelegram } from "@/lib/admin/actions";
import { PRICE_UNIT_LABEL } from "@/lib/domain/price";
import type { NotificationSettings, PublicSettings } from "@/lib/settings/schema";
import { browserClient } from "@/lib/supabase/browser";
import { PRICE_UNITS, type PriceMode, type PriceUnit } from "@/types/catalog";
import { Panel } from "./ui";

function useSaver(key: string) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const save = async (value: unknown) => {
    setBusy(true);
    const r = await saveSetting(key, value);
    setBusy(false);
    if (!r.ok) return toast(r.error, { tone: "error" });
    toast("Saved. The website updates within a few seconds.");
    router.refresh();
  };
  return { busy, save };
}

function SaveButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <Button size="sm" onClick={onClick} disabled={busy} className="mt-5">
      {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Save className="size-4" aria-hidden />} Save
    </Button>
  );
}

/** Editable list of two-field rows with add / remove / move. */
function PairList<T extends Record<string, string>>({
  items,
  onChange,
  fields,
  empty,
  addLabel,
  max,
}: {
  items: T[];
  onChange: (items: T[]) => void;
  fields: Array<{ key: keyof T & string; label: string; multiline?: boolean; placeholder?: string }>;
  empty: T;
  addLabel: string;
  max: number;
}) {
  const move = (i: number, d: -1 | 1) => {
    const next = [...items];
    const [x] = next.splice(i, 1);
    if (x) next.splice(i + d, 0, x);
    onChange(next);
  };
  return (
    <div className="space-y-3">
      {items.map((item, i) => (
        <div key={i} className="flex gap-2 rounded-card border border-line p-3">
          <div className="grid flex-1 gap-3">
            {fields.map((f) => {
              const id = `${f.key}-${i}-${addLabel.replace(/\W/g, "")}`;
              const props = {
                id,
                value: item[f.key] ?? "",
                placeholder: f.placeholder,
                onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onChange(items.map((x, j) => (j === i ? { ...x, [f.key]: e.target.value } : x))),
              };
              return (
                <Field key={f.key} label={f.label} htmlFor={id}>
                  {f.multiline ? <Textarea rows={2} {...props} /> : <Input {...props} />}
                </Field>
              );
            })}
          </div>
          <div className="flex flex-col gap-1">
            <button type="button" disabled={i === 0} onClick={() => move(i, -1)} className="inline-flex size-9 items-center justify-center rounded-full hover:bg-paper-deep disabled:opacity-30" aria-label={`Move item ${i + 1} up`}>
              <ArrowUp className="size-4" aria-hidden />
            </button>
            <button type="button" disabled={i === items.length - 1} onClick={() => move(i, 1)} className="inline-flex size-9 items-center justify-center rounded-full hover:bg-paper-deep disabled:opacity-30" aria-label={`Move item ${i + 1} down`}>
              <ArrowDown className="size-4" aria-hidden />
            </button>
            <button type="button" onClick={() => onChange(items.filter((_, j) => j !== i))} className="inline-flex size-9 items-center justify-center rounded-full text-danger hover:bg-danger-soft" aria-label={`Remove item ${i + 1}`}>
              <Trash2 className="size-4" aria-hidden />
            </button>
          </div>
        </div>
      ))}
      {items.length < max && (
        <Button variant="ghost" size="sm" onClick={() => onChange([...items, { ...empty }])}>
          <Plus className="size-4" aria-hidden /> {addLabel}
        </Button>
      )}
    </div>
  );
}

function CompanyForm({ initial }: { initial: PublicSettings["company"] }) {
  const [v, setV] = useState(initial);
  const { busy, save } = useSaver("company");
  const f = (key: keyof typeof v, label: string, opts: { hint?: ReactNode; type?: string; multiline?: boolean; wide?: boolean; placeholder?: string } = {}) => {
    const id = `co-${key}`;
    const value = v[key] == null ? "" : String(v[key]);
    const onChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setV((s) => ({ ...s, [key]: key === "years_in_business" ? (e.target.value === "" ? null : Number(e.target.value)) : e.target.value }));
    return (
      <Field label={label} htmlFor={id} hint={opts.hint} className={opts.wide ? "sm:col-span-2" : ""}>
        {opts.multiline ? <Textarea id={id} rows={5} value={value} onChange={onChange} placeholder={opts.placeholder} /> : <Input id={id} type={opts.type} value={value} onChange={onChange} placeholder={opts.placeholder} />}
      </Field>
    );
  };
  return (
    <Panel id="company" title="Company details" description="Shown in the footer, Contact page, emails and to Google. Anything left empty is simply hidden.">
      <div className="grid gap-5 sm:grid-cols-2">
        {f("name", "Company name")}
        {f("tagline", "Tagline", { hint: "One line under your logo in the footer." })}
        {f("phone", "Phone", { type: "tel", placeholder: "+91 98xxxxxxxx" })}
        {f("whatsapp", "WhatsApp number", { type: "tel", hint: "Powers every WhatsApp button on the site. Include country code, e.g. +91 98…" })}
        {f("email", "Public email", { type: "email" })}
        {f("gstin", "GSTIN", { hint: "Shown in the footer if filled." })}
        {f("address_line", "Street address", { wide: true })}
        {f("city", "City")}
        {f("state", "State")}
        {f("pincode", "PIN code")}
        {f("map_url", "Google Maps link", { type: "url", hint: "Open your business in Google Maps → Share → Copy link." })}
        {f("about_story", "About us story", { multiline: true, wide: true, hint: "Shown on the About page. Separate paragraphs with a blank line." })}
      </div>
      <h3 className="mt-8 font-display text-lg">Facts about your business</h3>
      <p className="text-sm text-ink-muted">Only fill these in if they&apos;re true and you can back them up. Empty fields are never shown.</p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        {f("years_in_business", "Years in business", { type: "number" })}
        {f("capacity_note", "Production capacity", { placeholder: "e.g. 5 lakh cups a day" })}
        {f("food_safety_note", "Food-contact / materials note", { multiline: true, wide: true, hint: "Shown on the About page, e.g. the board and coating you use. Avoid claims you can't certify." })}
      </div>
      <SaveButton busy={busy} onClick={() => void save(v)} />
    </Panel>
  );
}

function HoursForm({ initial }: { initial: PublicSettings["hours"] }) {
  const [v, setV] = useState(initial);
  const { busy, save } = useSaver("hours");
  return (
    <Panel id="hours" title="Business hours" description="Shown on the Contact page and footer.">
      <PairList
        items={v}
        onChange={setV}
        fields={[
          { key: "label", label: "Days", placeholder: "Mon – Sat" },
          { key: "value", label: "Hours", placeholder: "9:30 am – 7:00 pm" },
        ]}
        empty={{ label: "", value: "" }}
        addLabel="Add hours"
        max={10}
      />
      <SaveButton busy={busy} onClick={() => void save(v.filter((h) => h.label || h.value))} />
    </Panel>
  );
}

function PricingForm({ initial }: { initial: PublicSettings["pricing"] }) {
  const [v, setV] = useState(initial);
  const { busy, save } = useSaver("pricing");
  return (
    <Panel id="pricing" title="Price display" description="Defaults for new products, and a master switch.">
      <label className="flex items-start gap-3">
        <input type="checkbox" className="mt-1 size-5 accent-forest" checked={v.hide_all_prices} onChange={(e) => setV({ ...v, hide_all_prices: e.target.checked })} />
        <span>
          <span className="font-semibold">Hide all prices on the website</span>
          <span className="block text-sm text-ink-muted">Every product shows “Price on request”, whatever its own setting.</span>
        </span>
      </label>
      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        <Field label="Default price display for new products" htmlFor="pr-mode">
          <Select id="pr-mode" value={v.default_price_mode} onChange={(e) => setV({ ...v, default_price_mode: e.target.value as PriceMode })}>
            <option value="show">Show price</option>
            <option value="from">Starting from</option>
            <option value="request">Request price</option>
          </Select>
        </Field>
        <Field label="Default price unit" htmlFor="pr-unit">
          <Select id="pr-unit" value={v.default_price_unit} onChange={(e) => setV({ ...v, default_price_unit: e.target.value as PriceUnit })}>
            {PRICE_UNITS.map((u) => (
              <option key={u} value={u}>
                {PRICE_UNIT_LABEL[u]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <SaveButton busy={busy} onClick={() => void save(v)} />
    </Panel>
  );
}

function PointsForm({ k, title, description, initial, addLabel }: { k: "why_us" | "process"; title: string; description: string; initial: PublicSettings["why_us"]; addLabel: string }) {
  const [v, setV] = useState(initial);
  const { busy, save } = useSaver(k);
  return (
    <Panel id={k} title={title} description={description}>
      <PairList items={v} onChange={setV} fields={[{ key: "title", label: "Heading" }, { key: "body", label: "Text", multiline: true }]} empty={{ title: "", body: "" }} addLabel={addLabel} max={12} />
      <SaveButton busy={busy} onClick={() => void save(v.filter((p) => p.title.trim()))} />
    </Panel>
  );
}

function FaqForm({ initial }: { initial: PublicSettings["faq"] }) {
  const [v, setV] = useState(initial);
  const { busy, save } = useSaver("faq");
  return (
    <Panel id="faq" title="Home page FAQ" description="Questions buyers often ask: minimum order, lead time, delivery, samples.">
      <PairList items={v} onChange={setV} fields={[{ key: "q", label: "Question" }, { key: "a", label: "Answer", multiline: true }]} empty={{ q: "", a: "" }} addLabel="Add question" max={30} />
      <SaveButton busy={busy} onClick={() => void save(v.filter((x) => x.q.trim() && x.a.trim()))} />
    </Panel>
  );
}

function TrustForm({ initial }: { initial: PublicSettings["trust"] }) {
  const [certs, setCerts] = useState(initial.certifications);
  const [clients, setClients] = useState(initial.clients.join("\n"));
  const { busy, save } = useSaver("trust");
  return (
    <Panel id="trust" title="Certifications & clients" description="Hidden until you add them. Only list certifications you hold and clients who agreed to be named.">
      <h3 className="mb-3 text-sm font-semibold">Certifications</h3>
      <PairList items={certs} onChange={setCerts} fields={[{ key: "name", label: "Certification", placeholder: "e.g. ISO 9001:2015" }, { key: "note", label: "Note (optional)" }]} empty={{ name: "", note: "" }} addLabel="Add certification" max={20} />
      <Field label="Clients (one per line)" htmlFor="trust-clients" className="mt-6">
        <Textarea id="trust-clients" rows={4} value={clients} onChange={(e) => setClients(e.target.value)} />
      </Field>
      <SaveButton
        busy={busy}
        onClick={() =>
          void save({
            certifications: certs.filter((c) => c.name.trim()),
            clients: clients
              .split("\n")
              .map((c) => c.trim())
              .filter(Boolean),
          })
        }
      />
    </Panel>
  );
}

function NotificationsForm({ initial, status }: { initial: NotificationSettings; status: { email: boolean; telegram: boolean; turnstile: boolean } }) {
  const [emails, setEmails] = useState(initial.emails.join(", "));
  const [chatId, setChatId] = useState(initial.telegram_chat_id);
  const [visitor, setVisitor] = useState(initial.send_visitor_confirmation);
  const [chats, setChats] = useState<Array<{ id: string; title: string }> | null>(null);
  const [testing, setTesting] = useState<string | null>(null);
  const { busy, save } = useSaver("notifications");
  const list = emails
    .split(/[,\s]+/)
    .map((e) => e.trim())
    .filter(Boolean);

  const run = async (what: string, fn: () => Promise<{ ok: boolean; error?: string }>, okMsg: string) => {
    setTesting(what);
    const r = await fn();
    setTesting(null);
    toast(r.ok ? okMsg : (r.error ?? "Failed"), { tone: r.ok ? "success" : "error" });
  };

  const dot = (on: boolean) => <span className={`inline-block size-2.5 rounded-full ${on ? "bg-success" : "bg-danger"}`} aria-hidden />;

  return (
    <Panel id="notifications" title="Enquiry alerts" description="How you hear about new enquiries. Private: never shown on the website.">
      <ul className="mb-6 grid gap-2 text-sm sm:grid-cols-3">
        <li className="flex items-center gap-2">{dot(status.email)} Email service {status.email ? "connected" : "not set up"}</li>
        <li className="flex items-center gap-2">{dot(status.telegram)} Telegram bot {status.telegram ? "connected" : "not set up"}</li>
        <li className="flex items-center gap-2">{dot(status.turnstile)} Spam protection {status.turnstile ? "on" : "off"}</li>
      </ul>
      <div className="grid gap-5">
        <Field label="Send new enquiries to these emails" htmlFor="n-emails" hint="Separate several addresses with commas (max 5).">
          <div className="flex gap-2">
            <Input id="n-emails" value={emails} onChange={(e) => setEmails(e.target.value)} placeholder="you@example.com" />
            <Button variant="outline" size="sm" className="h-auto" disabled={!list[0] || testing !== null} onClick={() => void run("email", () => testEmail(list[0] ?? ""), `Test email sent to ${list[0]}`)}>
              {testing === "email" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} Test
            </Button>
          </div>
        </Field>
        <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 accent-forest" checked={visitor} onChange={(e) => setVisitor(e.target.checked)} />
          <span>
            <span className="font-semibold">Email visitors a confirmation</span>
            <span className="block text-sm text-ink-muted">They receive their reference number and a copy of what they asked for.</span>
          </span>
        </label>
        <Field label="Telegram chat ID" htmlFor="n-chat" hint="Open your bot in Telegram, send it “hi”, then click “Find my chat”.">
          <div className="flex flex-wrap gap-2">
            <Input id="n-chat" value={chatId} onChange={(e) => setChatId(e.target.value)} className="flex-1" />
            <Button
              variant="outline"
              size="sm"
              className="h-auto"
              disabled={testing !== null}
              onClick={async () => {
                setTesting("find");
                const r = await findTelegramChats();
                setTesting(null);
                if (!r.ok) return toast(r.error, { tone: "error" });
                setChats(r.data);
                if (!r.data.length) toast("No messages found. Send your bot a message in Telegram first.", { tone: "info" });
              }}
            >
              {testing === "find" && <Loader2 className="size-4 animate-spin" aria-hidden />} Find my chat
            </Button>
            <Button variant="outline" size="sm" className="h-auto" disabled={!chatId || testing !== null} onClick={() => void run("tg", () => testTelegram(chatId), "Test message sent to Telegram")}>
              {testing === "tg" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />} Test
            </Button>
          </div>
        </Field>
        {chats && chats.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {chats.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setChatId(c.id)} className="rounded-control border border-line-strong px-3 py-1.5 text-sm hover:border-forest">
                  Use “{c.title}” ({c.id})
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <SaveButton busy={busy} onClick={() => void save({ emails: list, telegram_chat_id: chatId.trim(), send_visitor_confirmation: visitor })} />
    </Panel>
  );
}

function PasswordForm() {
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (pw.length < 10) return toast("Use at least 10 characters.", { tone: "error" });
    if (pw !== pw2) return toast("The two passwords don't match.", { tone: "error" });
    setBusy(true);
    const { error } = await browserClient().auth.updateUser({ password: pw });
    setBusy(false);
    if (error) return toast(error.message, { tone: "error" });
    setPw("");
    setPw2("");
    toast("Password changed");
  };
  return (
    <Panel id="password" title="Change password">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="New password" htmlFor="pw1" hint="At least 10 characters.">
          <Input id="pw1" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} />
        </Field>
        <Field label="Repeat new password" htmlFor="pw2">
          <Input id="pw2" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} />
        </Field>
      </div>
      <SaveButton busy={busy} onClick={() => void submit()} />
    </Panel>
  );
}

export function SettingsForms({
  pub,
  notifications,
  status,
}: {
  pub: PublicSettings;
  notifications: NotificationSettings;
  status: { email: boolean; telegram: boolean; turnstile: boolean };
}) {
  const sections = [
    ["company", "Company"],
    ["notifications", "Alerts"],
    ["pricing", "Prices"],
    ["hours", "Hours"],
    ["faq", "FAQ"],
    ["why_us", "Why us"],
    ["process", "How we make it"],
    ["trust", "Certifications"],
    ["password", "Password"],
  ] as const;
  return (
    <div className="grid gap-8 xl:grid-cols-[12rem_1fr]">
      <nav aria-label="Settings sections" className="hidden xl:block">
        <ul className="sticky top-8 space-y-1 text-sm">
          {sections.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="block rounded-lg px-3 py-1.5 text-ink-soft hover:bg-paper-deep hover:text-ink">
                {label}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="max-w-3xl space-y-6">
        <CompanyForm initial={pub.company} />
        <NotificationsForm initial={notifications} status={status} />
        <PricingForm initial={pub.pricing} />
        <HoursForm initial={pub.hours} />
        <FaqForm initial={pub.faq} />
        <PointsForm k="why_us" title="Why 7 Hills" description="Short reasons to buy from you, shown on the home and About pages." initial={pub.why_us} addLabel="Add point" />
        <PointsForm k="process" title="How we make it" description="The steps shown in the home page “From board to carton” section." initial={pub.process} addLabel="Add step" />
        <TrustForm initial={pub.trust} />
        <PasswordForm />
      </div>
    </div>
  );
}

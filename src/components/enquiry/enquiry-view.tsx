"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, Loader2, MessageCircle, Trash2, WifiOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { ProductArt } from "@/components/product/cup-art";
import { ContactFields, type ContactKey } from "@/components/forms/contact-fields";
import { Turnstile } from "@/components/forms/turnstile";
import { Button, ButtonLink } from "@/components/ui/button";
import { controlClass } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { enquiryList, useEnquiryList } from "@/lib/client/enquiry-list";
import { useHydrated } from "@/lib/client/local-store";
import { contactSchema } from "@/lib/domain/enquiry-schema";
import { QTY_UNIT_LABEL } from "@/lib/domain/price";
import { quantityHint, type PackInfo } from "@/lib/domain/specs";
import { enquiryWhatsAppText, waLink } from "@/lib/domain/whatsapp";
import { QTY_UNITS, type QtyUnit } from "@/types/catalog";

type FormIn = z.input<typeof contactSchema>;
type FormOut = z.output<typeof contactSchema>;

const DRAFT_KEY = "7h:contact-draft:v1";
const DRAFT_FIELDS = ["name", "company", "phone", "email", "city", "gstin"] as const;

export interface EnquiryViewProps {
  whatsappNumber: string;
  siteUrl: string;
  turnstileSiteKey: string;
  /** Ids of products currently published, to flag stale list lines. */
  availableIds: string[];
  /** Placeholder art per product id when a line has no image. */
  art: Record<string, { kind: "cup" | "plate" | "plastic-cup" | "other"; color: string | null }>;
  /** Pack sizes per product id, to explain quantities ("2 cartons = 1,000 cups"). */
  packs: Record<string, PackInfo>;
}

export function EnquiryView({ whatsappNumber, siteUrl, turnstileSiteKey, availableIds, art, packs }: EnquiryViewProps) {
  const lines = useEnquiryList();
  const hydrated = useHydrated();
  const [token, setToken] = useState<string | undefined>();
  const [resetKey, setResetKey] = useState(0);
  const [serverError, setServerError] = useState<{ message: string; offline?: boolean } | null>(null);
  const [done, setDone] = useState<{ reference: string; emailed: boolean } | null>(null);
  const doneRef = useRef<HTMLHeadingElement>(null);
  const available = new Set(availableIds);
  const stale = hydrated ? lines.filter((l) => !available.has(l.productId)) : [];

  const form = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(contactSchema),
    mode: "onTouched",
    defaultValues: { name: "", company: "", phone: "", email: "", city: "", gstin: "", message: "", website: "" },
  });
  const { register, handleSubmit, formState, setError, getValues, watch, reset } = form;

  // Restore and keep a draft of contact details in this browser only (never sent until submit).
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DRAFT_KEY);
      if (raw) reset({ ...getValues(), ...(JSON.parse(raw) as Partial<FormIn>) });
    } catch {
      /* ignore */
    }
  }, [reset, getValues]);
  useEffect(() => {
    const sub = watch((v) => {
      try {
        const draft = Object.fromEntries(DRAFT_FIELDS.map((k) => [k, v[k] ?? ""]));
        window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } catch {
        /* storage unavailable */
      }
    });
    return () => sub.unsubscribe();
  }, [watch]);

  useEffect(() => {
    if (done) doneRef.current?.focus();
  }, [done]);

  const waHref = (() => {
    if (!whatsappNumber) return null;
    const v = getValues();
    const text = lines.length
      ? enquiryWhatsAppText(lines, { name: v.name, company: v.company, city: v.city, message: v.message }, siteUrl)
      : `Hello 7 Hills, I have an enquiry.${v.message ? `\n\n${v.message}` : ""}`;
    return waLink(whatsappNumber, text);
  })();

  const onSubmit = async (values: FormOut) => {
    setServerError(null);
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setServerError({ message: "You seem to be offline. Your list and details are saved on this device. Try again when you're connected, or send it on WhatsApp.", offline: true });
      return;
    }
    const validLines = lines.filter((l) => available.has(l.productId));
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...values,
          consent: true,
          turnstileToken: token,
          items: validLines.map((l) => ({ productId: l.productId, quantity: l.quantity, unit: l.unit, note: l.note || undefined })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        reference?: string;
        emailed?: boolean;
        error?: string;
        fields?: Array<{ path: string; message: string }>;
      };
      if (!res.ok || !data.reference) {
        for (const f of data.fields ?? []) {
          const key = f.path.split(".")[0] as ContactKey;
          if (key && key !== "website") setError(key as keyof FormIn, { message: f.message });
        }
        setServerError({ message: data.error ?? "Something went wrong. Please try again." });
        setResetKey((k) => k + 1);
        return;
      }
      setDone({ reference: data.reference, emailed: Boolean(data.emailed) });
      enquiryList.clear();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setServerError({ message: "We couldn't reach the server. Your list is saved on this device. Please try again, or send it on WhatsApp.", offline: true });
    }
  };

  if (done) {
    return (
      <div className="container-page py-12 sm:py-20">
        <div className="paper-card mx-auto max-w-2xl p-8 text-center sm:p-12">
          <CheckCircle2 className="mx-auto size-12 text-success" aria-hidden />
          <h2 ref={doneRef} tabIndex={-1} className="mt-5 text-h2 outline-none">
            Thank you. Your enquiry is with us.
          </h2>
          <p className="mt-4 text-lead text-ink-soft">Your reference number is</p>
          <p className="mt-2 inline-block rounded-card border border-dashed border-forest bg-paper px-5 py-2 font-display text-3xl text-forest tnum" data-testid="enquiry-reference">
            {done.reference}
          </p>
          <p className="mx-auto mt-6 max-w-md text-ink-soft">
            We&apos;ll come back to you personally with a quote, usually by phone or WhatsApp.
            {done.emailed ? " A copy of your enquiry has been emailed to you." : ""}
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/products" variant="outline">
              Keep browsing
            </ButtonLink>
            {whatsappNumber && (
              <a
                className="inline-flex h-11 items-center gap-2 rounded-control bg-forest px-5 font-semibold text-paper"
                href={waLink(whatsappNumber, `Hello 7 Hills, my enquiry reference is ${done.reference}.`) ?? "#"}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="size-4" aria-hidden /> Follow up on WhatsApp
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="container-page grid gap-10 pb-16 lg:grid-cols-[1.05fr_1fr] lg:gap-14">
      <section aria-labelledby="list-title">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="list-title" className="text-h3">
            Your list{" "}
            {hydrated && lines.length > 0 && <span className="text-ink-muted tnum">({lines.length})</span>}
          </h2>
          {hydrated && lines.length > 0 && (
            <button
              type="button"
              className="text-sm font-semibold text-ink-muted hover:text-danger"
              onClick={() => {
                const snapshot = [...lines];
                enquiryList.clear();
                toast("List cleared", { action: { label: "Undo", onClick: () => snapshot.forEach((l) => enquiryList.restore(l)) } });
              }}
            >
              Clear list
            </button>
          )}
        </div>

        {!hydrated ? (
          <div className="mt-6 h-40 animate-pulse rounded-card bg-paper-deep/60" aria-hidden />
        ) : lines.length === 0 ? (
          <div className="mt-6 rounded-card border border-dashed border-line-strong bg-card/60 px-6 py-12 text-center">
            <ClipboardList className="mx-auto size-9 text-kraft-deep" aria-hidden />
            <p className="mt-4 font-display text-xl">Your enquiry list is empty</p>
            <p className="mx-auto mt-2 max-w-sm text-ink-soft">
              Add products from the catalogue, or just describe what you need in the form and we&apos;ll take it from there.
            </p>
            <ButtonLink href="/products" className="mt-6">
              Browse products <ArrowRight className="size-4" aria-hidden />
            </ButtonLink>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {lines.map((l) => {
              const isStale = !available.has(l.productId);
              const a = art[l.productId];
              const pack = packs[l.productId];
              const hint = pack ? quantityHint(l.quantity, l.unit, pack) : null;
              return (
                <li key={l.productId} className={`paper-card flex gap-4 p-4 ${isStale ? "opacity-70" : ""}`}>
                  <div className="relative size-20 shrink-0 overflow-hidden rounded-card bg-paper-deep">
                    {l.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element -- tiny thumbnail from storage
                      <img src={l.imageUrl} alt="" className="size-full object-contain p-1 mix-blend-multiply" loading="lazy" />
                    ) : (
                      <ProductArt className="size-full" spec={{ kind: a?.kind ?? "cup", color: a?.color ?? null, wall: null, print: "plain", top: null, bottom: null, height: null }} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <Link href={`/products/${l.categorySlug}/${l.slug}`} className="font-display text-lg leading-snug hover:underline">
                        {l.name}
                      </Link>
                      <button
                        type="button"
                        aria-label={`Remove ${l.name}`}
                        className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-ink-muted hover:bg-danger-soft hover:text-danger"
                        onClick={() => {
                          const removed = enquiryList.remove(l.productId);
                          if (removed) toast(`Removed ${l.name}`, { action: { label: "Undo", onClick: () => enquiryList.restore(removed) } });
                        }}
                      >
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                    {isStale && <p className="text-sm text-danger">No longer listed. It won&apos;t be sent; mention it in your message if needed.</p>}
                    <div className="mt-2 grid grid-cols-[7rem_1fr] gap-2">
                      <label className="sr-only" htmlFor={`q-${l.productId}`}>
                        Quantity for {l.name}
                      </label>
                      <input
                        id={`q-${l.productId}`}
                        type="number"
                        min={1}
                        inputMode="numeric"
                        value={l.quantity}
                        aria-describedby={hint ? `h-${l.productId}` : undefined}
                        onChange={(e) => {
                          const n = Math.floor(e.target.valueAsNumber);
                          if (Number.isFinite(n) && n >= 1) enquiryList.update(l.productId, { quantity: Math.min(n, 100_000_000) });
                        }}
                        className={`${controlClass} h-10 py-0 tnum`}
                      />
                      <label className="sr-only" htmlFor={`u-${l.productId}`}>
                        Unit for {l.name}
                      </label>
                      <select
                        id={`u-${l.productId}`}
                        value={l.unit}
                        onChange={(e) => enquiryList.update(l.productId, { unit: e.target.value as QtyUnit })}
                        className={`${controlClass} h-10 py-0`}
                      >
                        {QTY_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {QTY_UNIT_LABEL[u].many}
                          </option>
                        ))}
                      </select>
                    </div>
                    {hint && (
                      <p id={`h-${l.productId}`} className="mt-1.5 text-sm text-ink-soft tnum">
                        {hint}
                      </p>
                    )}
                    <label className="sr-only" htmlFor={`n-${l.productId}`}>
                      Note for {l.name}
                    </label>
                    <input
                      id={`n-${l.productId}`}
                      type="text"
                      maxLength={300}
                      value={l.note}
                      placeholder="Note (e.g. printed, different GSM, sample first)"
                      onChange={(e) => enquiryList.update(l.productId, { note: e.target.value })}
                      className={`${controlClass} mt-2 h-10 py-0 text-sm`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {stale.length > 0 && (
          <p className="mt-3 text-sm text-ink-muted">
            {stale.length} item{stale.length > 1 ? "s are" : " is"} no longer in the catalogue.
          </p>
        )}
      </section>

      <section aria-labelledby="details-title">
        <div className="paper-card p-5 sm:p-8">
          <h2 id="details-title" className="text-h3">
            Your details
          </h2>
          <p className="mt-1 text-sm text-ink-muted">We only use these to reply to this enquiry.</p>
          <form noValidate onSubmit={handleSubmit(onSubmit)} className="relative mt-6 space-y-6">
            <ContactFields
              idPrefix="enq"
              reg={(n) => register(n as keyof FormIn)}
              errors={formState.errors as Partial<Record<ContactKey, { message?: string }>>}
              messagePlaceholder={lines.length ? "Anything we should know: delivery timing, printing, samples…" : "Tell us what you need: product, size, quantity, delivery city…"}
            />
            <Turnstile siteKey={turnstileSiteKey} onToken={setToken} resetKey={resetKey} />
            {serverError && (
              <div role="alert" className="flex gap-3 rounded-card border border-danger/40 bg-danger-soft p-4 text-sm text-ink">
                {serverError.offline ? <WifiOff className="size-5 shrink-0 text-danger" aria-hidden /> : <AlertTriangle className="size-5 shrink-0 text-danger" aria-hidden />}
                <p>{serverError.message}</p>
              </div>
            )}
            <div className="flex flex-col gap-3">
              <Button type="submit" size="lg" disabled={formState.isSubmitting}>
                {formState.isSubmitting ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null}
                {formState.isSubmitting ? "Sending…" : lines.length ? `Send enquiry for ${lines.length} product${lines.length > 1 ? "s" : ""}` : "Send enquiry"}
              </Button>
              {waHref && (
                <a
                  href={waHref}
                  onClick={(e) => {
                    // Rebuild at click time so it includes the latest form values.
                    const v = getValues();
                    const text = lines.length
                      ? enquiryWhatsAppText(lines, { name: v.name, company: v.company, city: v.city, message: v.message }, siteUrl)
                      : `Hello 7 Hills, I have an enquiry.${v.message ? `\n\n${v.message}` : ""}`;
                    e.currentTarget.href = waLink(whatsappNumber, text) ?? e.currentTarget.href;
                  }}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-control border border-forest/40 font-semibold text-forest transition-colors hover:bg-paper-deep"
                >
                  <MessageCircle className="size-5" aria-hidden /> Send on WhatsApp instead
                </a>
              )}
            </div>
          </form>
          <div className="mt-8 border-t border-line pt-6">
            <h3 className="font-display text-lg">What happens next</h3>
            <ol className="mt-3 space-y-2 text-sm text-ink-soft">
              {[
                "We check your list, quantities and notes.",
                "We call or WhatsApp you to confirm details like printing, delivery and timing.",
                "You get a written quote. Nothing is ordered or charged until you confirm.",
              ].map((step, i) => (
                <li key={step} className="flex gap-3">
                  <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-paper-deep text-xs font-semibold text-forest tnum" aria-hidden>
                    {i + 1}
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}

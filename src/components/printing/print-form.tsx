"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CheckCircle2, FileUp, Loader2, MessageCircle, X } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { ContactFields, type ContactKey } from "@/components/forms/contact-fields";
import { Turnstile } from "@/components/forms/turnstile";
import { Button } from "@/components/ui/button";
import { describedBy, Field, Input } from "@/components/ui/field";
import { ARTWORK_MAX_BYTES, checkArtworkMeta, customPrintSchema } from "@/lib/domain/enquiry-schema";
import { waLink } from "@/lib/domain/whatsapp";

type FormIn = z.input<typeof customPrintSchema>;
type FormOut = z.output<typeof customPrintSchema>;

export function PrintForm({ turnstileSiteKey, whatsappNumber, sizeOptions }: { turnstileSiteKey: string; whatsappNumber: string; sizeOptions: string[] }) {
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [token, setToken] = useState<string | undefined>();
  const [resetKey, setResetKey] = useState(0);
  const [serverError, setServerError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const { register, handleSubmit, formState, setError, getValues } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(customPrintSchema),
    mode: "onTouched",
    defaultValues: { name: "", company: "", phone: "", email: "", city: "", gstin: "", message: "", website: "", cupSize: "", quantity: "", colors: "", timeline: "" },
  });
  const errors = formState.errors;

  const pickFile = (f: File | null) => {
    setFileError(null);
    if (!f) return setFile(null);
    const err = checkArtworkMeta(f);
    if (err) {
      setFileError(err);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      return;
    }
    setFile(f);
  };

  const onSubmit = async (v: FormOut) => {
    setServerError(null);
    const fd = new FormData();
    for (const [k, val] of Object.entries(v)) if (typeof val === "string") fd.set(k, val);
    fd.set("consent", "true");
    if (token) fd.set("turnstileToken", token);
    if (file) fd.set("artwork", file);
    try {
      const res = await fetch("/api/custom-print", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { reference?: string; error?: string; fields?: Array<{ path: string; message: string }> };
      if (!res.ok || !data.reference) {
        for (const f of data.fields ?? []) setError(f.path as keyof FormIn, { message: f.message });
        setServerError(data.error ?? "Something went wrong. Please try again.");
        setResetKey((k) => k + 1);
        return;
      }
      setDone(data.reference);
    } catch {
      setServerError("We couldn't reach the server. Please check your connection and try again, or message us on WhatsApp.");
    }
  };

  if (done) {
    return (
      <div className="paper-card p-8 text-center" role="status">
        <CheckCircle2 className="mx-auto size-11 text-success" aria-hidden />
        <h3 className="mt-4 text-h3">Thank you, we have your print enquiry</h3>
        <p className="mt-3 text-ink-soft">Your reference number is</p>
        <p className="mt-1 font-display text-3xl text-forest tnum">{done}</p>
        <p className="mx-auto mt-4 max-w-sm text-ink-soft">We&apos;ll review your artwork and come back with options and a quote.</p>
      </div>
    );
  }

  const wa = whatsappNumber
    ? waLink(whatsappNumber, "Hello 7 Hills, I'd like custom printed cups. I'll share my artwork here.")
    : null;

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="paper-card relative space-y-8 p-5 sm:p-8">
      <fieldset className="space-y-5">
        <legend className="font-display text-xl">Your print job</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Cup size" htmlFor="p-size" error={errors.cupSize?.message}>
            <Input id="p-size" list="p-size-list" placeholder="e.g. 150 ml, 250 ml double wall" {...describedBy("p-size", errors.cupSize?.message)} {...register("cupSize")} />
            <datalist id="p-size-list">
              {sizeOptions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          </Field>
          <Field label="Quantity" htmlFor="p-qty" error={errors.quantity?.message} hint="Approximate is fine">
            <Input id="p-qty" placeholder="e.g. 50,000 cups" {...describedBy("p-qty", errors.quantity?.message, true)} {...register("quantity")} />
          </Field>
          <Field label="Print colours" htmlFor="p-colors" optional error={errors.colors?.message}>
            <Input id="p-colors" placeholder="e.g. 2 colours, or full colour" {...register("colors")} />
          </Field>
          <Field label="When do you need them?" htmlFor="p-time" optional error={errors.timeline?.message}>
            <Input id="p-time" placeholder="e.g. within 4 weeks" {...register("timeline")} />
          </Field>
        </div>

        <div>
          <p id="p-file-label" className="text-sm font-semibold">
            Logo or artwork <span className="font-normal text-ink-muted">(optional)</span>
          </p>
          <label
            htmlFor="p-file"
            className="mt-1.5 flex cursor-pointer flex-col items-center gap-2 rounded-card border-2 border-dashed border-control/60 bg-paper/50 px-4 py-6 text-center transition-colors hover:border-forest focus-within:outline-3 focus-within:outline-hill"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => {
              e.preventDefault();
              pickFile(e.dataTransfer.files[0] ?? null);
            }}
          >
            <FileUp className="size-7 text-kraft-deep" aria-hidden />
            <span className="text-sm text-ink-soft">
              <strong className="text-forest">Choose a file</strong> or drag it here
            </span>
            <span className="text-xs text-ink-muted">PDF, PNG, JPG or WEBP · up to {ARTWORK_MAX_BYTES / 1024 / 1024} MB</span>
            <input
              ref={fileInput}
              id="p-file"
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              className="sr-only"
              aria-labelledby="p-file-label"
              aria-describedby={fileError ? "p-file-error" : undefined}
              onChange={(e) => pickFile(e.target.files?.[0] ?? null)}
            />
          </label>
          {file && (
            <p className="mt-2 flex items-center gap-2 text-sm">
              <span className="truncate font-semibold">{file.name}</span>
              <span className="text-ink-muted tnum">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
              <button
                type="button"
                className="inline-flex size-8 items-center justify-center rounded-full hover:bg-paper-deep"
                onClick={() => {
                  setFile(null);
                  if (fileInput.current) fileInput.current.value = "";
                }}
                aria-label="Remove file"
              >
                <X className="size-4" aria-hidden />
              </button>
            </p>
          )}
          {fileError && (
            <p id="p-file-error" role="alert" className="mt-2 text-sm font-medium text-danger">
              {fileError}
            </p>
          )}
          <p className="mt-2 text-xs text-ink-muted">Larger or editable files (AI, CDR, EPS)? Send them after we reply.</p>
        </div>
      </fieldset>

      <fieldset className="space-y-5">
        <legend className="font-display text-xl">Your details</legend>
        <ContactFields
          idPrefix="pr"
          reg={(n) => register(n as keyof FormIn)}
          errors={errors as Partial<Record<ContactKey, { message?: string }>>}
          messageLabel="Anything else?"
          messagePlaceholder="Brand colours, where the cups will be used, samples needed…"
        />
      </fieldset>

      <Turnstile siteKey={turnstileSiteKey} onToken={setToken} resetKey={resetKey} />
      {serverError && (
        <div role="alert" className="flex gap-3 rounded-card border border-danger/40 bg-danger-soft p-4 text-sm">
          <AlertTriangle className="size-5 shrink-0 text-danger" aria-hidden />
          <p>{serverError}</p>
        </div>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" size="lg" variant="accent" className="flex-1" disabled={formState.isSubmitting}>
          {formState.isSubmitting && <Loader2 className="size-5 animate-spin" aria-hidden />}
          {formState.isSubmitting ? "Sending…" : "Send print enquiry"}
        </Button>
        {wa && (
          <a
            href={wa}
            onClick={(e) => {
              const v = getValues();
              const text = `Hello 7 Hills, I'd like custom printed cups.\nCup size: ${v.cupSize || "-"}\nQuantity: ${v.quantity || "-"}\n${v.name ? `From: ${v.name}` : ""}`;
              e.currentTarget.href = waLink(whatsappNumber, text) ?? e.currentTarget.href;
            }}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-13 items-center justify-center gap-2 rounded-control border border-forest/40 px-6 font-semibold text-forest hover:bg-paper-deep"
          >
            <MessageCircle className="size-5" aria-hidden /> WhatsApp instead
          </a>
        )}
      </div>
    </form>
  );
}

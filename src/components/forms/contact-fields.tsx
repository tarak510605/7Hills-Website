"use client";

import Link from "next/link";
import type { UseFormRegisterReturn } from "react-hook-form";
import { describedBy, Field, Input, Textarea } from "@/components/ui/field";

export type ContactKey = "name" | "company" | "phone" | "email" | "city" | "gstin" | "message" | "consent" | "website";

export interface ContactFieldsProps {
  reg: (name: ContactKey) => UseFormRegisterReturn;
  errors: Partial<Record<ContactKey, { message?: string } | undefined>>;
  messageLabel?: string;
  messagePlaceholder?: string;
  idPrefix: string;
}

/** Contact block shared by the catalog enquiry and the custom-print forms. */
export function ContactFields({ reg, errors, messageLabel = "Message", messagePlaceholder, idPrefix }: ContactFieldsProps) {
  const id = (k: string) => `${idPrefix}-${k}`;
  const err = (k: ContactKey) => errors[k]?.message;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field label="Your name" htmlFor={id("name")} error={err("name")}>
        <Input id={id("name")} autoComplete="name" {...describedBy(id("name"), err("name"))} {...reg("name")} />
      </Field>
      <Field label="Company / business" htmlFor={id("company")} optional error={err("company")}>
        <Input id={id("company")} autoComplete="organization" {...describedBy(id("company"), err("company"))} {...reg("company")} />
      </Field>
      <Field label="Phone / WhatsApp" htmlFor={id("phone")} error={err("phone")} hint="10-digit mobile number">
        <Input id={id("phone")} type="tel" inputMode="tel" autoComplete="tel" {...describedBy(id("phone"), err("phone"), true)} {...reg("phone")} />
      </Field>
      <Field label="Email" optional hint="For an emailed copy of your enquiry" htmlFor={id("email")} error={err("email")}>
        <Input id={id("email")} type="email" autoComplete="email" {...describedBy(id("email"), err("email"))} {...reg("email")} />
      </Field>
      <Field label="Delivery city" htmlFor={id("city")} error={err("city")}>
        <Input id={id("city")} autoComplete="address-level2" {...describedBy(id("city"), err("city"))} {...reg("city")} />
      </Field>
      <Field label="GSTIN" htmlFor={id("gstin")} optional error={err("gstin")} hint="For a GST-compliant quote">
        <Input id={id("gstin")} autoCapitalize="characters" maxLength={15} className="uppercase tnum" {...describedBy(id("gstin"), err("gstin"), true)} {...reg("gstin")} />
      </Field>
      <Field label={messageLabel} htmlFor={id("message")} optional error={err("message")} className="sm:col-span-2">
        <Textarea id={id("message")} placeholder={messagePlaceholder} {...describedBy(id("message"), err("message"))} {...reg("message")} />
      </Field>

      {/* Honeypot: hidden from people and assistive tech; bots tend to fill it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor={id("website")}>Leave this empty</label>
        <input id={id("website")} type="text" tabIndex={-1} autoComplete="off" {...reg("website")} />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={id("consent")} className="flex cursor-pointer items-start gap-3 text-sm text-ink-soft">
          <input
            id={id("consent")}
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 accent-forest"
            {...describedBy(id("consent"), err("consent"))}
            {...reg("consent")}
          />
          <span>
            I agree that 7 Hills Paper Products may store these details and contact me about this enquiry by phone, email or WhatsApp. See our{" "}
            <Link href="/privacy" className="font-semibold text-forest underline" target="_blank">
              privacy policy
            </Link>
            .
          </span>
        </label>
        {err("consent") && (
          <p id={`${id("consent")}-error`} role="alert" className="mt-1.5 text-sm font-medium text-danger">
            {err("consent")}
          </p>
        )}
      </div>
    </div>
  );
}

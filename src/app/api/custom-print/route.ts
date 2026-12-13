import { randomUUID } from "node:crypto";
import {
  ARTWORK_MAX_BYTES,
  ARTWORK_TYPES,
  checkArtworkMeta,
  customPrintSchema,
  makeReference,
  sniffArtworkType,
} from "@/lib/domain/enquiry-schema";
import { ATTACHMENT_BUCKET, IS_DEMO } from "@/lib/env";
import { json, rateLimit, verifyTurnstile } from "@/lib/server/guard";
import { notifyEnquiry, saveEnquiry } from "@/lib/server/enquiry-service";
import { serviceClient } from "@/lib/supabase/service";

export const dynamic = "force-dynamic";

/** Netlify buffers up to 6 MB per request; allow the 4 MB file plus form fields. */
const MAX_REQUEST = ARTWORK_MAX_BYTES + 256 * 1024;

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_REQUEST) {
    return json({ error: "That file is too large. Please keep artwork to 4 MB." }, 413);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  const str = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : undefined;
  };
  if (str("website")) return json({ reference: makeReference() }); // honeypot

  const parsed = customPrintSchema.safeParse({
    name: str("name"),
    company: str("company"),
    phone: str("phone"),
    email: str("email"),
    city: str("city"),
    gstin: str("gstin"),
    message: str("message"),
    consent: str("consent") === "true",
    turnstileToken: str("turnstileToken"),
    cupSize: str("cupSize"),
    quantity: str("quantity"),
    colors: str("colors"),
    timeline: str("timeline"),
  });
  if (!parsed.success) {
    return json({ error: "Please check the form.", fields: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 422);
  }

  const file = form.get("artwork");
  let bytes: Uint8Array | null = null;
  let mime: keyof typeof ARTWORK_TYPES | null = null;
  if (file instanceof File && file.size > 0) {
    const metaError = checkArtworkMeta(file);
    if (metaError) return json({ error: metaError }, 422);
    bytes = new Uint8Array(await file.arrayBuffer());
    mime = sniffArtworkType(bytes);
    if (!mime) return json({ error: "That file doesn't look like a real PDF, PNG, JPG or WEBP." }, 422);
  }

  if (!(await rateLimit(req, "print", 3, 600))) {
    return json({ error: "You've sent several enquiries in a short time. Please wait a few minutes." }, 429);
  }
  if (!(await verifyTurnstile(parsed.data.turnstileToken, req))) {
    return json({ error: "We couldn't verify you're human. Please retry the check and submit again." }, 400);
  }

  let artworkPath: string | null = null;
  try {
    if (bytes && mime && !IS_DEMO) {
      // Randomised name; the visitor's original file name is never stored.
      const now = new Date();
      artworkPath = `${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${ARTWORK_TYPES[mime]}`;
      const { error } = await serviceClient().storage.from(ATTACHMENT_BUCKET).upload(artworkPath, bytes, { contentType: mime, upsert: false });
      if (error) throw new Error("upload failed");
    }
    const d = parsed.data;
    const enquiry = {
      kind: "custom_print" as const,
      contact: d,
      items: [],
      print: { cupSize: d.cupSize, quantity: d.quantity, colors: d.colors, timeline: d.timeline },
      artworkPath,
    };
    const { reference } = await saveEnquiry(enquiry);
    const notified = await notifyEnquiry(enquiry, reference).catch(() => ({ visitorEmail: false }));
    return json({ reference, emailed: notified.visitorEmail });
  } catch {
    // Don't leave an orphaned upload behind if saving the enquiry failed.
    if (artworkPath) await serviceClient().storage.from(ATTACHMENT_BUCKET).remove([artworkPath]).catch(() => undefined);
    console.error("[custom-print] save failed");
    return json({ error: "Something went wrong on our side. Please try again, or contact us on WhatsApp." }, 500);
  }
}

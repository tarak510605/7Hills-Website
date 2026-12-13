import { catalogEnquirySchema, makeReference } from "@/lib/domain/enquiry-schema";
import { json, rateLimit, verifyTurnstile } from "@/lib/server/guard";
import { notifyEnquiry, resolveItems, saveEnquiry } from "@/lib/server/enquiry-service";

export const dynamic = "force-dynamic";

const MAX_BODY = 64 * 1024;

/**
 * Catalog enquiry submission. Order of checks: size → honeypot → schema →
 * rate limit → captcha → save → notify. Nothing personal is logged.
 */
export async function POST(req: Request) {
  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > MAX_BODY) return json({ error: "Request too large." }, 413);

  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY) return json({ error: "Request too large." }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }

  // Honeypot: bots fill hidden fields. Pretend success, store nothing.
  if (typeof body === "object" && body !== null && "website" in body && (body as { website?: unknown }).website) {
    return json({ reference: makeReference() });
  }

  const parsed = catalogEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return json({ error: "Please check the form.", fields: parsed.error.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, 422);
  }

  if (!(await rateLimit(req, "enquiry", 5, 600))) {
    return json({ error: "You've sent several enquiries in a short time. Please wait a few minutes, or contact us on WhatsApp." }, 429);
  }
  if (!(await verifyTurnstile(parsed.data.turnstileToken, req))) {
    return json({ error: "We couldn't verify you're human. Please retry the check and submit again." }, 400);
  }

  try {
    const items = await resolveItems(parsed.data.items);
    if (parsed.data.items.length && !items.length && !parsed.data.message) {
      return json({ error: "The products in your list are no longer available. Please review your list." }, 409);
    }
    const enquiry = { kind: "catalog" as const, contact: parsed.data, items };
    const { reference } = await saveEnquiry(enquiry);
    const notified = await notifyEnquiry(enquiry, reference).catch(() => ({ visitorEmail: false }));
    return json({ reference, emailed: notified.visitorEmail, dropped: parsed.data.items.length - items.length });
  } catch {
    console.error("[enquiry] save failed");
    return json({ error: "Something went wrong on our side. Please try again, or send your enquiry on WhatsApp." }, 500);
  }
}

import "server-only";
import { Resend } from "resend";

/**
 * Email behind a tiny interface so the provider can be swapped
 * (Resend today; Brevo, SES or SMTP tomorrow) without touching callers.
 */
export interface EmailMessage {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

export interface EmailProvider {
  readonly name: string;
  send(msg: EmailMessage): Promise<{ ok: boolean; error?: string }>;
}

class ResendProvider implements EmailProvider {
  readonly name = "resend";
  private client: Resend;
  constructor(
    apiKey: string,
    private from: string,
  ) {
    this.client = new Resend(apiKey);
  }
  async send(msg: EmailMessage) {
    const { error } = await this.client.emails.send({
      from: this.from,
      to: msg.to,
      subject: msg.subject,
      html: msg.html,
      text: msg.text,
      replyTo: msg.replyTo,
    });
    return error ? { ok: false, error: error.message } : { ok: true };
  }
}

/** Used when no provider is configured. Logs only the subject, never addresses or content (no PII in logs). */
class NoopProvider implements EmailProvider {
  readonly name = "none";
  async send(msg: EmailMessage) {
    console.info(`[email] not configured; skipped "${msg.subject.replace(/\s+\S+@\S+/g, "")}"`);
    return { ok: false, error: "Email provider not configured" };
  }
}

let provider: EmailProvider | null = null;

export function emailProvider(): EmailProvider {
  if (provider) return provider;
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  provider = key && from ? new ResendProvider(key, from) : new NoopProvider();
  return provider;
}

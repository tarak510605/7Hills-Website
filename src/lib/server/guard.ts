import "server-only";
import { createHash } from "node:crypto";
import { IS_DEMO } from "@/lib/env";
import { serviceClient } from "@/lib/supabase/service";

/**
 * Abuse protection for public form endpoints:
 *   • rate limiting keyed by a salted hash of the IP (raw IPs are never stored or logged)
 *   • Cloudflare Turnstile verification (skipped when not configured, e.g. local dev)
 */

export function clientIp(req: Request): string {
  const h = req.headers;
  return (
    h.get("x-nf-client-connection-ip") ||
    h.get("cf-connecting-ip") ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

export function hashIp(ip: string): string {
  const salt = process.env.RATE_LIMIT_SALT || "7hills-default-salt";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 32);
}

const memory = new Map<string, { count: number; reset: number }>();

/** Returns true if the request is allowed. Falls back to per-instance memory if the DB call fails. */
export async function rateLimit(req: Request, scope: string, max: number, windowSeconds: number): Promise<boolean> {
  const bucket = `${scope}:${hashIp(clientIp(req))}`;
  if (!IS_DEMO && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    const { data, error } = await serviceClient().rpc("hit_rate_limit", {
      p_bucket: bucket,
      p_window_seconds: windowSeconds,
      p_max: max,
    });
    if (!error && typeof data === "boolean") return data;
  }
  const now = Date.now();
  const entry = memory.get(bucket);
  if (!entry || entry.reset < now) {
    memory.set(bucket, { count: 1, reset: now + windowSeconds * 1000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= max;
}

export function turnstileEnabled(): boolean {
  return Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY);
}

export async function verifyTurnstile(token: string | undefined, req: Request): Promise<boolean> {
  if (!turnstileEnabled()) return true;
  if (!token) return false;
  try {
    const body = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY ?? "",
      response: token,
      remoteip: clientIp(req),
    });
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json()) as { success?: boolean };
    return json.success === true;
  } catch {
    return false;
  }
}

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
}

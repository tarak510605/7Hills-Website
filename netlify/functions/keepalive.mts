import type { Config } from "@netlify/functions";

/**
 * Scheduled daily (see netlify.toml). Supabase pauses free projects after
 * 7 days without database activity; public pages are static, so a quiet
 * week could otherwise pause the database. This makes one tiny query.
 */
const keepalive = async () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return new Response("not configured", { status: 200 });
  const res = await fetch(`${url}/rest/v1/rpc/ping`, {
    method: "POST",
    headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: "{}",
  });
  console.log(`[keepalive] Supabase responded ${res.status}`);
  return new Response("ok");
};

export default keepalive;

export const config: Config = { schedule: "@daily" };

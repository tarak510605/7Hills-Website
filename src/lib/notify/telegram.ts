import "server-only";

/** Telegram Bot API: owner alerts. Token is an env secret; chat id lives in Admin → Settings. */

export function telegramConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

export async function sendTelegram(chatId: string, text: string): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token || !chatId) return { ok: false, error: "Telegram not configured" };
  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML", disable_web_page_preview: true }),
      signal: AbortSignal.timeout(8000),
    });
    const json = (await res.json()) as { ok?: boolean; description?: string };
    return json.ok ? { ok: true } : { ok: false, error: json.description ?? `HTTP ${res.status}` };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
}

/** Lists chats that recently messaged the bot, so the owner can pick their chat id. */
export async function recentTelegramChats(): Promise<Array<{ id: string; title: string }>> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) return [];
  const res = await fetch(`https://api.telegram.org/bot${token}/getUpdates?limit=20`, { signal: AbortSignal.timeout(8000) });
  const json = (await res.json()) as {
    ok?: boolean;
    result?: Array<{ message?: { chat?: { id: number; first_name?: string; last_name?: string; title?: string; username?: string } } }>;
  };
  const seen = new Map<string, string>();
  for (const u of json.result ?? []) {
    const c = u.message?.chat;
    if (!c) continue;
    seen.set(String(c.id), c.title ?? ([c.first_name, c.last_name].filter(Boolean).join(" ") || c.username || "Chat"));
  }
  return [...seen].map(([id, title]) => ({ id, title }));
}

export function escapeTelegram(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

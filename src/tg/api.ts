import type { Env } from "../env";

export type Button = { text: string; callback_data?: string; url?: string };
export type Keyboard = Button[][];

/** Telegram Bot API call. Never throws: a failed reply must not turn into an error for Telegram. */
export async function tg(env: Env, method: string, body: Record<string, unknown>): Promise<{ ok: boolean; result?: any; description?: string }> {
  if (!env.TG_BOT_TOKEN) return { ok: false, description: "no token" };
  if (env.TG_BOT_TOKEN === "log") {
    // Local development: print what the bot would send.
    const kb = (body.reply_markup as { inline_keyboard?: { text: string }[][] } | undefined)?.inline_keyboard;
    console.log(`[tg ${method}]`, body.text ?? body.callback_query_id ?? "", kb ? "\n  [" + kb.map((r) => r.map((b) => b.text).join(" | ")).join("]\n  [") + "]" : "");
    return { ok: true, result: { message_id: 1 } };
  }
  try {
    const res = await fetch(`https://api.telegram.org/bot${env.TG_BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    return (await res.json()) as { ok: boolean; result?: any; description?: string };
  } catch (e) {
    return { ok: false, description: String(e) };
  }
}

export function send(env: Env, chatId: number, html: string, keyboard?: Keyboard) {
  return tg(env, "sendMessage", {
    chat_id: chatId,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...(keyboard ? { reply_markup: { inline_keyboard: keyboard } } : {}),
  });
}

export function edit(env: Env, chatId: number, messageId: number, html: string, keyboard?: Keyboard) {
  return tg(env, "editMessageText", {
    chat_id: chatId,
    message_id: messageId,
    text: html,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: keyboard ?? [] },
  });
}

export function answer(env: Env, callbackId: string, text?: string) {
  return tg(env, "answerCallbackQuery", { callback_query_id: callbackId, ...(text ? { text } : {}) });
}

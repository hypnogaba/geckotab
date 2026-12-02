/** Reply context shared by the router and the portfolio flows. */
import type { User } from "../db";
import type { Env } from "../env";
import { t } from "../i18n";
import { allowLookup, takeShared } from "../limits";
import { tier } from "../plan";
import { edit, send, type Keyboard } from "./api";

/** Context for one reply: where to answer and in which language. */
export interface Ctx {
  env: Env;
  user: User;
  lang: string;
  chat: number;
  /** When set, replace this message instead of sending a new one. */
  editId?: number;
}

export async function reply(c: Ctx, html: string, keyboard?: Keyboard) {
  if (c.editId) {
    const r = await edit(c.env, c.chat, c.editId, html, keyboard);
    if (r.ok || /not modified/.test(r.description ?? "")) return;
  }
  await send(c.env, c.chat, html, keyboard);
}

export const premiumRow = (lang: string) => [{ text: t(lang, "btn_premium"), callback_data: "prem" }];

/**
 * Gate for anything that spends CoinGecko calls on a user's request.
 * Per-user minute and day limits first, then the shared daily pool of the bot.
 */
export async function lookupAllowed(c: Ctx): Promise<boolean> {
  const now = Date.now();
  if (!(await allowLookup(c.env.DB, c.user, tier(c.user, now), now))) {
    await send(c.env, c.chat, t(c.lang, "slow_down"));
    return false;
  }
  if (!(await takeShared(c.env.DB, "bot"))) {
    await send(c.env, c.chat, t(c.lang, "busy"));
    return false;
  }
  return true;
}

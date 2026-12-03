import type { Env } from "./env";
import { runTick } from "./scheduler";
import { handleUpdate, type TgUpdate } from "./tg/router";
import { handleCheck } from "./web/check";
import { secure } from "./web/headers";
import { handlePayPage, handlePayStatus } from "./web/pay";
import { countVisit, pageOf } from "./web/visits";

export default {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (pageOf(req)) ctx.waitUntil(countVisit(env, req).catch((e) => console.error("visit", e)));
    return secure(await route(req, env));
  },

  async scheduled(event: ScheduledController, env: Env): Promise<void> {
    const r = await runTick(env, event.scheduledTime || Date.now());
    console.log("tick", JSON.stringify(r));
  },
} satisfies ExportedHandler<Env>;

async function route(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    switch (url.pathname) {
      case "/health":
        return Response.json({ ok: true });
      case "/tg":
        return telegram(req, env);
      case "/api/check":
        return handleCheck(req, env);
      case "/api/pay/status":
        return handlePayStatus(req, env);
      case "/pay":
        return handlePayPage(req, env);
      case "/api/stats":
        return stats(env);
    }
    return env.ASSETS.fetch(req);
}

/**
 * Telegram webhook. Closed (503) without a secret or token; 401 on a wrong secret.
 * After that it always answers 200, so Telegram never retries the same update in a storm.
 */
async function telegram(req: Request, env: Env): Promise<Response> {
  if (req.method !== "POST") return new Response("method", { status: 405 });
  if (!env.TG_WEBHOOK_SECRET || !env.TG_BOT_TOKEN) return new Response("closed", { status: 503 });
  if (req.headers.get("x-telegram-bot-api-secret-token") !== env.TG_WEBHOOK_SECRET) return new Response("nope", { status: 401 });
  try {
    const update = (await req.json()) as TgUpdate;
    await handleUpdate(env, update);
  } catch (e) {
    console.error("webhook", e);
  }
  return new Response("ok");
}

/** Public counters for the landing page. */
async function stats(env: Env): Promise<Response> {
  const r = await env.DB.prepare(
    "SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM targets WHERE kind = 'wallet') AS wallets, (SELECT COUNT(*) FROM targets WHERE kind != 'wallet') AS assets",
  ).first<{ users: number; wallets: number; assets: number }>();
  return Response.json({ ...(r ?? {}), bot: env.BOT_USERNAME || null }, { headers: { "cache-control": "public, max-age=60" } });
}

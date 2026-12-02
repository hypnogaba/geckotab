/** Public token check for the landing page widget. Cached and rate limited per IP. */
import { coinInfo, search, tokenInfo, tokenPools, topPool } from "../cg/api";
import { detect, pickCoin } from "../detect";
import type { Env } from "../env";
import { okLine, t, type Key } from "../i18n";
import { takeShared } from "../limits";
import { verdict } from "../safety";
import { mintRisks } from "../token2022";

const cache = new Map<string, { at: number; body: string }>();
const CACHE_MS = 5 * 60_000;

function json(body: unknown, status = 200, extra: Record<string, string> = {}) {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}

type Out = { status: number; body: unknown };

export async function handleCheck(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").slice(0, 200);
  const lang = url.searchParams.get("lang") === "uk" ? "uk" : "en";
  const d = detect(q);
  let key: string;
  if (d.type === "solana") key = `t:solana:${d.address}`;
  else if (d.type === "gt_token") {
    // The website checks Solana tokens and listed coins; EVM networks are a Premium feature of the bot.
    if (d.network !== "solana") return json({ error: "premium_network" }, 400);
    key = `t:solana:${d.address}`;
  }
  else if (d.type === "evm" || d.type === "gt_pool") return json({ error: "premium_network" }, 400);
  else if (d.type === "cg_coin") key = `c:${d.id}`;
  else if (d.type === "query" && d.text.length >= 2) key = `q:${d.text.toLowerCase()}`;
  else return json({ error: "need_address" }, 400);
  key = `${lang}:${key}`;

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return json(hit.body);

  // Only cache misses cost CoinGecko calls, so only they count toward the per-IP limit.
  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  if (env.RL && !(await env.RL.limit({ key: `check:${ip}` })).success) return json({ error: "slow_down" }, 429, { "retry-after": "60" });
  // The website has its own daily pool of lookups, so alerts never starve.
  if (!(await takeShared(env.DB, "web"))) return json({ error: "busy" }, 503, { "retry-after": "600" });

  let out: Out;
  if (d.type === "solana") out = await tokenCheck(env, lang, "solana", d.address);
  else if (d.type === "gt_token") out = await tokenCheck(env, lang, "solana", d.address);
  else if (d.type === "cg_coin") out = await coinCheck(env, lang, d.id);
  else out = await queryCheck(env, lang, (d as { text: string }).text);

  const body = JSON.stringify(out.body);
  if (out.status === 200) {
    cache.set(key, { at: Date.now(), body });
    if (cache.size > 2000) cache.clear();
  }
  return json(body, out.status);
}

/** A ticker or a name: one clear coin gets its card, otherwise up to 5 choices. */
async function queryCheck(env: Env, lang: string, text: string): Promise<Out> {
  const r = await search(env, text);
  if (!r.ok) return { status: 502, body: { error: "upstream" } };
  if (!r.coins.length) return { status: 404, body: { error: "not_found" } };
  const clear = pickCoin(text, r.coins);
  if (clear) return coinCheck(env, lang, clear.id);
  return {
    status: 200,
    body: { kind: "choose", query: text, options: r.coins.map((c) => ({ id: c.id, symbol: c.symbol, name: c.name, rank: c.rank, image: c.image ?? null })) },
  };
}

/** A listed coin. If it lives on Solana, the token safety check is more useful than the market card. */
async function coinCheck(env: Env, lang: string, id: string): Promise<Out> {
  const c = await coinInfo(env, id);
  if (!c.ok) return { status: 404, body: { error: "not_found" } };
  if (c.solanaAddress) {
    const t = await tokenCheck(env, lang, "solana", c.solanaAddress);
    if (t.status === 200) return t;
  }
  return {
    status: 200,
    body: {
      kind: "coin",
      id: c.id,
      name: c.name,
      symbol: c.symbol,
      rank: c.rank,
      image: c.image,
      price: c.price,
      change24h: c.change24h,
      change7d: c.change7d,
      marketCap: c.marketCap,
      volume24h: c.volume24h,
    },
  };
}

async function tokenCheck(env: Env, lang: string, network: string, address: string): Promise<Out> {
  const [info, pools, risks] = await Promise.all([
    tokenInfo(env, network, address),
    tokenPools(env, network, address),
    network === "solana" ? mintRisks(env.SOLANA_RPC, address) : Promise.resolve([]),
  ]);
  if (!info.info) return info.status === 404 ? { status: 404, body: { error: "not_token" } } : { status: 502, body: { error: "upstream" } };
  const pool = topPool(pools.pools);
  const ageHours = pool?.createdAt ? (Date.now() - Date.parse(pool.createdAt)) / 3_600_000 : null;
  const i = info.info;
  const v = verdict({
    gtScore: i.gtScore,
    mint: i.mint,
    freeze: i.freeze,
    top10Pct: i.top10Pct,
    honeypot: i.honeypot,
    liquidityUsd: pool?.liquidityUsd,
    poolAgeHours: ageHours,
    network,
    token2022: risks,
  });
  const vars = { top10: i.top10Pct?.toFixed(1) ?? "?", score: i.gtScore?.toFixed(0) ?? "?", fee: v.feePct ?? "?" };
  return {
    status: 200,
    body: {
      kind: "token",
      network,
      address: i.address,
      name: i.name,
      symbol: i.symbol,
      image: i.image,
      price: pool?.priceUsd ?? null,
      change24h: pool?.change24h ?? null,
      liquidity: pool?.liquidityUsd ?? null,
      volume24h: pool?.volume24h ?? null,
      holders: i.holders,
      top10: i.top10Pct,
      score: i.gtScore,
      mint: i.mint,
      freeze: i.freeze,
      ageHours,
      level: v.level,
      headline: t(lang, `level_${v.level}` as Key).replace(/<\/?b>/g, "").replace(/^\S+\s/, ""),
      reasons: v.reasons.map((r) => t(lang, `r_${r}` as Key, vars)),
      okLine: v.level === "ok" ? okLine(lang, { mint: i.mint, freeze: i.freeze, top10Pct: i.top10Pct }) : null,
    },
  };
}

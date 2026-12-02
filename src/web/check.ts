/** Public token check for the landing page widget. Cached and rate limited per IP. */
import { coinInfo, findTokenNetwork, search, tokenInfo, tokenPools, topPool } from "../cg/api";
import { detect, pickCoin } from "../detect";
import type { Env } from "../env";
import { okLine, t, type Key } from "../i18n";
import { usedToday } from "../cg/budget";
import { EVM_NETWORKS } from "../plan";
import { verdict } from "../safety";

const cache = new Map<string, { at: number; body: string }>();
const hits = new Map<string, { minute: number; n: number }>();
const CACHE_MS = 5 * 60_000;
const PER_IP_PER_MIN = 10;
const WEB_SHARE = 0.3;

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
  else if (d.type === "gt_token") key = `t:${d.network}:${d.address}`;
  else if (d.type === "evm") key = `t:evm:${d.address}`;
  else if (d.type === "cg_coin") key = `c:${d.id}`;
  else if (d.type === "query" && d.text.length >= 2) key = `q:${d.text.toLowerCase()}`;
  else return json({ error: "need_address" }, 400);
  key = `${lang}:${key}`;

  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return json(hit.body);

  // Only cache misses cost CoinGecko calls, so only they count toward the per-IP limit.
  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  const minute = Math.floor(Date.now() / 60_000);
  const h = hits.get(ip);
  if (h && h.minute === minute && h.n >= PER_IP_PER_MIN) return json({ error: "slow_down" }, 429, { "retry-after": "60" });
  hits.set(ip, { minute, n: h && h.minute === minute ? h.n + 1 : 1 });
  if (hits.size > 5000) hits.clear();
  // The website may use only a share of the daily call budget, so alerts never starve.
  const cap = Number(env.CG_DAILY_CAP || "15000");
  if ((await usedToday(env.DB, new Date())) >= cap * WEB_SHARE) return json({ error: "busy" }, 503, { "retry-after": "600" });

  let out: Out;
  if (d.type === "solana") out = await tokenCheck(env, lang, "solana", d.address);
  else if (d.type === "gt_token") out = await tokenCheck(env, lang, d.network, d.address);
  else if (d.type === "evm") {
    const network = await findTokenNetwork(env, d.address, EVM_NETWORKS);
    out = network ? await tokenCheck(env, lang, network, d.address) : { status: 404, body: { error: "not_token" } };
  } else if (d.type === "cg_coin") out = await coinCheck(env, lang, d.id);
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
  const [info, pools] = await Promise.all([tokenInfo(env, network, address), tokenPools(env, network, address)]);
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
  });
  const vars = { top10: i.top10Pct?.toFixed(1) ?? "?", score: i.gtScore?.toFixed(0) ?? "?" };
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

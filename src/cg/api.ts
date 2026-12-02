/**
 * Typed CoinGecko helpers. Paths verified against the live Pro API on 2 Dec 2026.
 * Parsers are exported separately so tests can feed them recorded responses.
 */
import type { Env } from "../env";
import { num } from "../format";
import { cg } from "./client";

// ---------- shapes we use ----------

export interface TokenInfo {
  network: string;
  address: string;
  name: string;
  symbol: string;
  image: string | null;
  coingeckoId: string | null;
  gtScore: number | null;
  mint: string | null;
  freeze: string | null;
  honeypot: string | null;
  holders: number | null;
  top10Pct: number | null;
}

export interface PoolInfo {
  address: string;
  name: string;
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24h: number | null;
  change24h: number | null;
  change1h: number | null;
  createdAt: string | null;
  baseTokenAddress: string | null;
  dex: string | null;
}

export interface Transfer {
  id: string;
  txHash: string;
  direction: "in" | "out";
  token: string;
  symbol: string;
  amount: number;
  from: string;
  to: string;
  at: string;
}

export interface Trade {
  id: string;
  txHash: string;
  kind: "buy" | "sell";
  trader: string;
  volumeUsd: number;
  at: string;
}

export interface Balance {
  network: string;
  symbol: string;
  name: string;
  address: string;
  valueUsd: number | null;
  change24h: number | null;
  amount: number | null;
  priceUsd: number | null;
  /** Liquidity of all pools of the token; tiny values mean spam. */
  reserveUsd: number | null;
}

export interface Nft {
  id: string;
  name: string;
  symbol: string;
  platform: string | null;
  floorUsd: number | null;
  floorNative: number | null;
  nativeSymbol: string;
  change24h: number | null;
  change7d: number | null;
  owners: number | null;
  supply: number | null;
}

export interface Coin {
  id: string;
  symbol: string;
  name: string;
  rank: number | null;
  image?: string | null;
}

// ---------- parsers ----------

type J = any; // raw JSON from the API; parsers narrow it

export function parseTokenInfo(network: string, j: J): TokenInfo | null {
  const a = j?.data?.attributes;
  if (!a) return null;
  return {
    network,
    address: a.address,
    name: a.name ?? "",
    symbol: (a.symbol ?? "").toUpperCase(),
    image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
    coingeckoId: a.coingecko_coin_id ?? null,
    gtScore: num(a.gt_score),
    mint: a.mint_authority ?? null,
    freeze: a.freeze_authority ?? null,
    honeypot: a.is_honeypot ?? null,
    holders: num(a.holders?.count),
    top10Pct: num(a.holders?.distribution_percentage?.top_10),
  };
}

export function parsePool(p: J): PoolInfo {
  const a = p?.attributes ?? {};
  const base = p?.relationships?.base_token?.data?.id as string | undefined;
  return {
    address: a.address,
    name: a.name ?? "",
    priceUsd: num(a.token_price_usd ?? a.base_token_price_usd),
    liquidityUsd: num(a.reserve_in_usd),
    volume24h: num(a.volume_usd?.h24),
    change24h: num(a.price_change_percentage?.h24),
    change1h: num(a.price_change_percentage?.h1),
    createdAt: a.pool_created_at ?? null,
    baseTokenAddress: base ? base.slice(base.indexOf("_") + 1) : null,
    dex: p?.relationships?.dex?.data?.id ?? null,
  };
}

export function parseTransfers(j: J): Transfer[] {
  return (j?.data ?? []).map((t: J) => {
    const a = t.attributes;
    return {
      id: t.id,
      txHash: a.tx_hash,
      direction: a.direction === "out" ? "out" : "in",
      token: a.token_address,
      symbol: (a.symbol ?? "").toUpperCase() || "?",
      amount: Number(a.amount),
      from: a.from_address,
      to: a.to_address,
      at: a.block_timestamp,
    } satisfies Transfer;
  });
}

export function parseTrades(j: J): Trade[] {
  return (j?.data ?? []).map((t: J) => {
    const a = t.attributes;
    return {
      id: t.id,
      txHash: a.tx_hash,
      kind: a.kind === "sell" ? "sell" : "buy",
      trader: a.tx_from_address,
      volumeUsd: Number(a.volume_in_usd),
      at: a.block_timestamp,
    } satisfies Trade;
  });
}

export function parseBalances(j: J): { totalUsd: number | null; balances: Balance[] } {
  const a = j?.data?.attributes;
  const balances: Balance[] = (a?.balances ?? []).map((b: J) => ({
    network: b.network ?? "",
    symbol: (b.symbol ?? "").toUpperCase(),
    name: b.name ?? "",
    address: b.address,
    valueUsd: num(b.value_usd),
    change24h: num(b.h24_price_change_percentage),
    amount: num(b.balance),
    priceUsd: num(b.price_usd),
    reserveUsd: num(b.total_reserve_in_usd),
  }));
  balances.sort((x, y) => (y.valueUsd ?? 0) - (x.valueUsd ?? 0));
  return { totalUsd: num(a?.total_value_usd), balances };
}

export function parseNft(j: J): Nft | null {
  if (!j?.id) return null;
  return {
    id: j.id,
    name: j.name ?? j.id,
    symbol: String(j.symbol ?? "").toUpperCase(),
    platform: j.asset_platform_id ?? null,
    floorUsd: num(j.floor_price?.usd),
    floorNative: num(j.floor_price?.native_currency),
    nativeSymbol: String(j.native_currency_symbol ?? "").toUpperCase(),
    change24h: num(j.floor_price_24h_percentage_change?.usd ?? j.floor_price_in_usd_24h_percentage_change),
    change7d: num(j.floor_price_7d_percentage_change?.usd),
    owners: num(j.number_of_unique_addresses),
    supply: num(j.total_supply),
  };
}

// ---------- calls ----------

/** One NFT collection by CoinGecko id. */
export async function nftInfo(env: Env, id: string): Promise<Nft | null> {
  const r = await cg<J>(env, `nfts/${encodeURIComponent(id)}`);
  return r.ok ? parseNft(r.data) : null;
}

export async function coinPrices(env: Env, ids: string[]) {
  const r = await cg<Record<string, { usd?: number; usd_24h_change?: number }>>(env, "simple/price", {
    ids: ids.join(","),
    vs_currencies: "usd",
    include_24hr_change: true,
  });
  const out = new Map<string, { price: number; change24h: number | null }>();
  for (const [id, v] of Object.entries(r.data ?? {})) {
    if (typeof v?.usd === "number") out.set(id, { price: v.usd, change24h: num(v.usd_24h_change) });
  }
  return { ok: r.ok, prices: out };
}

export async function tokenPrices(env: Env, network: string, addrs: string[]) {
  const r = await cg<J>(env, `onchain/simple/networks/${network}/token_price/${addrs.join(",")}`, {
    include_24hr_price_change: true,
  });
  const a = r.data?.data?.attributes ?? {};
  const out = new Map<string, { price: number; change24h: number | null }>();
  for (const [addr, p] of Object.entries(a.token_prices ?? {})) {
    const price = num(p);
    if (price !== null) out.set(addr, { price, change24h: num(a.h24_price_change_percentage?.[addr]) });
  }
  return { ok: r.ok, prices: out };
}

export async function tokenInfo(env: Env, network: string, address: string) {
  const r = await cg<J>(env, `onchain/networks/${network}/tokens/${address}/info`);
  return { ok: r.ok, status: r.status, info: r.ok ? parseTokenInfo(network, r.data) : null };
}

export async function tokenPools(env: Env, network: string, address: string) {
  const r = await cg<J>(env, `onchain/networks/${network}/tokens/${address}/pools`, { page: 1 });
  return { ok: r.ok, pools: (r.data?.data ?? []).map(parsePool) as PoolInfo[] };
}

export async function getPool(env: Env, network: string, pool: string) {
  const r = await cg<J>(env, `onchain/networks/${network}/pools/${pool}`);
  return r.ok && r.data?.data ? parsePool(r.data.data) : null;
}

/** Biggest pool by liquidity: the one whose price and trades we trust. */
export function topPool(pools: PoolInfo[]): PoolInfo | null {
  return [...pools].sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0))[0] ?? null;
}

export async function walletTransfers(env: Env, network: string, address: string) {
  const r = await cg<J>(env, `onchain/networks/${network}/wallets/${address}/transfers`, { per_page: 20 });
  return { ok: r.ok, transfers: r.ok ? parseTransfers(r.data) : [] };
}

export async function walletBalances(env: Env, address: string, networks: readonly string[]) {
  const r = await cg<J>(env, `onchain/wallets/${address}/balances`, { networks: networks.join(",") });
  return { ok: r.ok, ...parseBalances(r.data) };
}

export async function poolTrades(env: Env, network: string, pool: string, minUsd: number) {
  const r = await cg<J>(env, `onchain/networks/${network}/pools/${pool}/trades`, {
    trade_volume_in_usd_greater_than: minUsd,
  });
  return { ok: r.ok, trades: r.ok ? parseTrades(r.data) : [] };
}

export async function megafilter(env: Env, params: Record<string, string | number>) {
  const r = await cg<J>(env, "onchain/pools/megafilter", {
    networks: "solana",
    sort: "pool_created_at_desc",
    include: "base_token",
    ...params,
  });
  const tokens = new Map<string, { symbol: string; name: string }>();
  for (const t of r.data?.included ?? []) {
    if (t.type === "token") tokens.set(t.attributes.address, { symbol: t.attributes.symbol, name: t.attributes.name });
  }
  const pools = (r.data?.data ?? []).map(parsePool) as PoolInfo[];
  return { ok: r.ok, pools, tokens };
}

/** Which network an EVM token lives on: one search call across all networks. */
export async function findTokenNetwork(env: Env, address: string, allowed: readonly string[]): Promise<string | null> {
  const r = await cg<J>(env, "onchain/search/pools", { query: address });
  const a = address.toLowerCase();
  let best: { net: string; liq: number } | null = null;
  for (const p of r.data?.data ?? []) {
    const id: string = p?.relationships?.base_token?.data?.id ?? "";
    const qid: string = p?.relationships?.quote_token?.data?.id ?? "";
    const netId: string = p?.relationships?.network?.data?.id ?? id.slice(0, id.indexOf("_"));
    if (!allowed.includes(netId)) continue;
    if (!id.toLowerCase().endsWith("_" + a) && !qid.toLowerCase().endsWith("_" + a)) continue;
    const liq = num(p?.attributes?.reserve_in_usd) ?? 0;
    if (!best || liq > best.liq) best = { net: netId, liq };
  }
  return best?.net ?? null;
}

export async function search(env: Env, query: string) {
  const r = await cg<J>(env, "search", { query });
  const coins: Coin[] = (r.data?.coins ?? []).slice(0, 5).map((c: J) => ({
    id: c.id,
    symbol: (c.symbol ?? "").toUpperCase(),
    name: c.name,
    rank: num(c.market_cap_rank),
    image: typeof c.large === "string" ? c.large : typeof c.thumb === "string" ? c.thumb : null,
  }));
  const nfts: { id: string; name: string; symbol: string }[] = (r.data?.nfts ?? []).slice(0, 5).map((n: J) => ({
    id: n.id,
    name: n.name,
    symbol: String(n.symbol ?? "").toUpperCase(),
  }));
  return { ok: r.ok, coins, nfts };
}

export async function coinInfo(env: Env, id: string) {
  const r = await cg<J>(env, `coins/${id}`, {
    localization: false,
    tickers: false,
    community_data: false,
    developer_data: false,
    sparkline: false,
  });
  const d = r.data;
  if (!r.ok || !d) return { ok: false as const };
  const m = d.market_data ?? {};
  return {
    ok: true as const,
    id: d.id as string,
    symbol: String(d.symbol ?? "").toUpperCase(),
    name: d.name as string,
    rank: num(d.market_cap_rank),
    image: (d.image?.large as string | undefined) ?? null,
    price: num(m.current_price?.usd),
    change24h: num(m.price_change_percentage_24h),
    change7d: num(m.price_change_percentage_7d),
    marketCap: num(m.market_cap?.usd),
    volume24h: num(m.total_volume?.usd),
    solanaAddress: (d.platforms?.solana as string | undefined) || null,
  };
}

export interface Insight {
  title: string;
  description: string;
  postedAt: string;
}

export async function insights(env: Env, coinId: string): Promise<Insight | null> {
  const r = await cg<J>(env, "insights", { coin_id: coinId, per_page: 1 });
  const i = Array.isArray(r.data) ? r.data[0] : null;
  if (!i) return null;
  return { title: i.title, description: i.description, postedAt: i.posted_at };
}

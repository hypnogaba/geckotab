/**
 * The minute tick. Spends a fixed CoinGecko budget on what matters most:
 * prices (batched, cheap), then new pool scout, whale trades, and wallets round robin.
 */
import { freshItems, groupBy, worthShowing } from "./alerts/feed";
import { afterEvents, parseRule, priceEvents, type PriceEvent } from "./alerts/price";
import { PRESETS, type Preset } from "./alerts/scout";
import { budgetForTick, usedToday } from "./cg/budget";
import {
  coinPrices,
  insights,
  megafilter,
  poolTrades,
  tokenInfo,
  tokenPools,
  tokenPrices,
  topPool,
  walletTransfers,
  type PoolInfo,
  type TokenInfo,
  type Transfer,
} from "./cg/api";
import { kvGet, kvSet, markSent, refreshPriorities, type User, type Watch } from "./db";
import type { Env } from "./env";
import { amount, esc, EXPLORER, gtLink, NETWORK_NAME, pct, short, usd, usdCompact } from "./format";
import { age, dateStr, t } from "./i18n";
import { verifyPayment } from "./pay/solanapay";
import { runNftAlerts, runPortfolioAlerts, runReprice, runSnapshots } from "./alerts/portfolio-run";
import { isPremium, LIMITS, premiumUntil } from "./plan";
import { send } from "./tg/api";
import { shortVerdict, sourceLine } from "./tg/views";

const MAX_MSGS_PER_USER_PER_TICK = 25;
const NATIVE_SOL = "11111111111111111111111111111111";
const WSOL = "So11111111111111111111111111111111111111112";
const STABLES = new Set(["USDC", "USDT", "USD1", "PYUSD", "USDE", "DAI", "USDS", "FDUSD"]);

interface Target {
  kind: "wallet" | "coin" | "token";
  network: string;
  target: string;
  label: string | null;
  last_seen: string | null;
  last_price: number | null;
  pool: string | null;
  next_check_at: number;
  priority: number;
}

type WatchRow = Watch & { chat_id: number; lang: string; plan: string; premium_until: number | null; paused: number };

export class Tick {
  left: number;
  sentPerUser = new Map<number, number>();
  constructor(
    public env: Env,
    public now: number,
    budget: number,
  ) {
    this.left = budget;
  }
  spend(n = 1): boolean {
    if (this.left < n) return false;
    this.left -= n;
    return true;
  }
  async say(u: { user_id: number; chat_id: number }, html: string) {
    const n = this.sentPerUser.get(u.user_id) ?? 0;
    if (n >= MAX_MSGS_PER_USER_PER_TICK) return;
    this.sentPerUser.set(u.user_id, n + 1);
    await send(this.env, u.chat_id, html);
  }
}

export async function runTick(env: Env, nowMs = Date.now()): Promise<{ budget: number; spent: number }> {
  const now = new Date(nowMs);
  const cap = Number(env.CG_DAILY_CAP || "15000");
  const used = await usedToday(env.DB, now);
  const budget = budgetForTick(used, now, cap);
  const tick = new Tick(env, nowMs, budget);
  const minute = Math.floor(nowMs / 60_000);

  await checkPendingPayments(env); // Solana RPC, not CoinGecko budget
  await safely("housekeeping", () => housekeepingOncePerDay(env, now));
  if (budget === 0) {
    await capNotice(env, now);
    return { budget, spent: 0 };
  }

  await safely("prices", () => runPrices(tick, minute));
  await safely("snapshots", () => runSnapshots(tick));
  await safely("reprice", () => runReprice(tick));
  await safely("nft", () => runNftAlerts(tick));
  if (minute % 5 === 0) await safely("scout", () => runScout(tick, minute));
  if (minute % 3 === 0) await safely("whales", () => runWhales(tick));
  await safely("wallets", () => runWallets(tick));
  // Alerts cost no CoinGecko calls: they read what the steps above stored.
  await safely("portfolio", () => runPortfolioAlerts(tick));
  return { budget, spent: budget - tick.left };
}

async function safely(name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    console.error(`tick ${name}`, e);
  }
}

async function watchersOf(env: Env, kind: string, network: string, target: string): Promise<WatchRow[]> {
  const r = await env.DB.prepare(
    `SELECT w.*, u.chat_id, u.lang, u.plan, u.premium_until, u.paused FROM watches w JOIN users u ON u.id = w.user_id
     WHERE w.kind = ? AND w.network = ? AND w.target = ? AND u.paused = 0`,
  )
    .bind(kind, network, target)
    .all<WatchRow>();
  return r.results;
}

const premiumOf = (w: { plan: string; premium_until: number | null }, now: number) => isPremium(w, now);

// ---------- prices ----------

async function runPrices(tick: Tick, minute: number) {
  const { env, now } = tick;
  const due = (x: Target) => x.priority === 1 || minute % LIMITS.free.priceEveryMin === 0;
  const all = (await env.DB.prepare("SELECT * FROM targets WHERE kind IN ('coin','token')").all<Target>()).results.filter(due);
  if (!all.length) return;

  const prices = new Map<string, { price: number; change24h: number | null }>();
  const coins = all.filter((x) => x.kind === "coin").map((x) => x.target);
  for (let i = 0; i < coins.length; i += 250) {
    if (!tick.spend()) return;
    const r = await coinPrices(env, coins.slice(i, i + 250));
    for (const [id, p] of r.prices) prices.set(`cg:${id}`, p);
  }
  const byNet = new Map<string, string[]>();
  for (const x of all.filter((x) => x.kind === "token")) byNet.set(x.network, [...(byNet.get(x.network) ?? []), x.target]);
  for (const [net, addrs] of byNet) {
    for (let i = 0; i < addrs.length; i += 100) {
      if (!tick.spend()) break;
      const r = await tokenPrices(env, net, addrs.slice(i, i + 100));
      for (const [a, p] of r.prices) prices.set(`${net}:${a}`, p);
    }
  }

  let insightCalls = 0;
  for (const x of all) {
    const p = prices.get(`${x.network}:${x.target}`);
    if (!p) continue;
    const watchers = await watchersOf(env, x.kind, x.network, x.target);
    let why: string | null | undefined; // undefined = not fetched yet
    for (const w of watchers) {
      const rule = parseRule(w.rule);
      const events = priceEvents(w.ref_price, x.last_price, p.price, rule);
      const next = afterEvents(rule, w.ref_price, p.price, events);
      if (events.length) {
        if (why === undefined) {
          why = null;
          if (x.kind === "coin" && insightCalls < 3 && tick.spend()) {
            insightCalls++;
            const ins = await insights(env, x.target);
            if (ins && now - Date.parse(ins.postedAt) < 24 * 3_600_000) why = ins.title;
          }
        }
        for (const e of events) await tick.say(w, priceMessage(w.lang, w.label ?? x.target, e, p.price, x, why));
      }
      if (events.length || w.ref_price === null || JSON.stringify(next.rule) !== JSON.stringify(rule)) {
        await env.DB.prepare("UPDATE watches SET ref_price = ?, rule = ? WHERE id = ?").bind(next.ref, JSON.stringify(next.rule), w.id).run();
      }
    }
    await env.DB.prepare("UPDATE targets SET last_price = ? WHERE kind = ? AND network = ? AND target = ?")
      .bind(p.price, x.kind, x.network, x.target)
      .run();
  }
}

function priceMessage(lang: string, sym: string, e: PriceEvent, price: number, x: Target, why: string | null): string {
  const s = esc(sym);
  let head: string;
  if ("changePct" in e) head = t(lang, e.kind === "up" ? "alert_up" : "alert_down", { sym: s, chg: pct(e.changePct), price: usd(price) });
  else head = t(lang, e.kind === "above" ? "alert_above" : "alert_below", { sym: s, lvl: usd(e.level), price: usd(price) });
  const link = x.kind === "coin" ? `https://www.coingecko.com/en/coins/${x.target}` : gtLink(x.network, x.target);
  const lines = [head];
  if (why) lines.push(t(lang, "why", { title: esc(why) }));
  lines.push(`<a href="${link}">${t(lang, "btn_chart").replace(/^\S+ /, "")}</a> · ${sourceLine(lang, x.kind === "coin" ? "cg" : "gt")}`);
  return lines.join("\n");
}

// ---------- wallets ----------

async function runWallets(tick: Tick) {
  const { env, now } = tick;
  if (tick.left <= 0) return;
  const due = (
    await env.DB.prepare("SELECT * FROM targets WHERE kind = 'wallet' AND next_check_at <= ? ORDER BY priority DESC, next_check_at LIMIT ?")
      .bind(now, tick.left)
      .all<Target>()
  ).results;
  let safetyCalls = 0;
  for (const x of due) {
    if (!tick.spend()) return;
    const r = await walletTransfers(env, x.network, x.target);
    const every = x.priority ? LIMITS.premium.walletEveryMin : LIMITS.free.walletEveryMin;
    if (!r.ok) {
      await env.DB.prepare("UPDATE targets SET next_check_at = ? WHERE kind = 'wallet' AND network = ? AND target = ?")
        .bind(now + every * 60_000, x.network, x.target)
        .run();
      continue;
    }
    const { fresh, newest } = freshItems(r.transfers, x.last_seen);
    // New transfers change what the wallet holds: take a fresh balance snapshot soon.
    await env.DB.prepare(
      "UPDATE targets SET last_seen = ?, next_check_at = ?, snap_at = CASE WHEN ? THEN 0 ELSE snap_at END WHERE kind = 'wallet' AND network = ? AND target = ?",
    )
      .bind(newest, now + every * 60_000, fresh.length ? 1 : 0, x.network, x.target)
      .run();
    if (!fresh.length) continue;

    const watchers = await watchersOf(env, "wallet", x.network, x.target);
    if (!watchers.length) continue;

    // One price call for all tokens in the new transfers.
    const prices = new Map<string, number>();
    const tokens = [...new Set(fresh.map((f) => (f.token === NATIVE_SOL ? WSOL : f.token)))].slice(0, 100);
    if (tokens.length && tick.spend()) {
      const p = await tokenPrices(env, x.network, tokens);
      for (const [a, v] of p.prices) prices.set(a, v.price);
    }

    const priceOf = (f: Transfer) => prices.get(f.token === NATIVE_SOL ? WSOL : f.token);
    const shown = fresh.filter((f) => {
      const p = priceOf(f);
      return worthShowing(f.symbol, p !== undefined ? p * f.amount : null);
    });
    if (!shown.length) continue;

    // Premium: safety card for new non-stable tokens arriving in the wallet.
    const safety: Safety = new Map();
    const anyPremium = watchers.some((w) => premiumOf(w, now));
    if (anyPremium) {
      const incoming = [...new Set(shown.filter((f) => f.direction === "in" && !STABLES.has(f.symbol) && f.token !== NATIVE_SOL && f.token !== WSOL).map((f) => f.token))];
      for (const tok of incoming.slice(0, 2)) {
        if (safetyCalls >= 3 || !tick.spend(2)) break;
        safetyCalls++;
        const [info, pools] = await Promise.all([tokenInfo(env, x.network, tok), tokenPools(env, x.network, tok)]);
        if (info.info) safety.set(tok, { info: info.info, pool: topPool(pools.pools) });
      }
    }

    const groups = groupBy(shown, (f) => f.txHash);
    for (const w of watchers) {
      const premium = premiumOf(w, now);
      let n = 0;
      for (const g of groups) {
        // Per-wallet minimum: skip a transaction when every priced transfer in it is below the user's limit.
        const min = w.min_usd ?? 1;
        if (min > 1 && g.every((f) => { const p = priceOf(f); return p !== undefined && p * f.amount < min; })) continue;
        if (!(await markSent(env.DB, w.user_id, `tx:${g[0].txHash}`))) continue;
        if (++n > 10) continue;
        await tick.say(w, walletMessage(w.lang, w.label ?? short(x.target), x.network, g, prices, premium ? safety : new Map()));
      }
      if (n > 10) await tick.say(w, t(w.lang, "more_events", { n: n - 10 }));
    }
  }
}

type Safety = Map<string, { info: TokenInfo; pool: PoolInfo | null }>;

function walletMessage(lang: string, label: string, network: string, group: Transfer[], prices: Map<string, number>, safetyIn: Safety): string {
  const safety: Safety = new Map(safetyIn);
  const lines = [t(lang, "wallet_head", { label: esc(label), net: NETWORK_NAME[network] ?? network })];
  for (const f of group.slice(0, 8)) {
    const p = prices.get(f.token === NATIVE_SOL ? WSOL : f.token);
    const v = p ? ` (~${usdCompact(p * f.amount)})` : "";
    lines.push(
      f.direction === "out"
        ? t(lang, "sent", { amt: amount(f.amount), sym: esc(f.symbol), usd: v, to: esc(short(f.to)) })
        : t(lang, "received", { amt: amount(f.amount), sym: esc(f.symbol), usd: v, from: esc(short(f.from)) }),
    );
  }
  for (const f of group) {
    const s = safety.get(f.token);
    if (!s) continue;
    lines.push(t(lang, "new_token_safety", { sym: esc(s.info.symbol), verdict: shortVerdict(lang, s.info, s.pool) }));
    safety.delete(f.token);
  }
  const ex = EXPLORER[network];
  lines.push((ex ? `<a href="${ex.tx}${esc(group[0].txHash)}">${t(lang, "tx")}</a> · ` : "") + sourceLine(lang, "gt"));
  return lines.join("\n");
}

// ---------- whales ----------

async function runWhales(tick: Tick) {
  const { env, now } = tick;
  const targets = (
    await env.DB.prepare(
      `SELECT DISTINCT t.* FROM targets t JOIN watches w ON w.kind = t.kind AND w.network = t.network AND w.target = t.target
       WHERE t.kind = 'token' AND t.priority = 1 AND w.rule LIKE '%whaleUsd%'`,
    ).all<Target>()
  ).results;
  for (const x of targets) {
    const watchers = (await watchersOf(env, "token", x.network, x.target)).filter((w) => premiumOf(w, now) && parseRule(w.rule).whaleUsd);
    if (!watchers.length) continue;
    let pool = x.pool;
    if (!pool) {
      if (!tick.spend()) return;
      pool = topPool((await tokenPools(env, x.network, x.target)).pools)?.address ?? null;
      if (!pool) continue;
      await env.DB.prepare("UPDATE targets SET pool = ? WHERE kind = 'token' AND network = ? AND target = ?").bind(pool, x.network, x.target).run();
    }
    if (!tick.spend()) return;
    const minUsd = Math.min(...watchers.map((w) => parseRule(w.rule).whaleUsd!));
    const r = await poolTrades(env, x.network, pool, minUsd);
    if (!r.ok) continue;
    const { fresh, newest } = freshItems(r.trades, x.last_seen);
    await env.DB.prepare("UPDATE targets SET last_seen = ? WHERE kind = 'token' AND network = ? AND target = ?").bind(newest, x.network, x.target).run();
    for (const w of watchers) {
      const min = parseRule(w.rule).whaleUsd!;
      for (const tr of fresh.filter((f) => f.volumeUsd >= min).slice(-5)) {
        if (!(await markSent(env.DB, w.user_id, `wt:${tr.id}`))) continue;
        const ex = EXPLORER[x.network];
        const who = ex ? `<a href="${ex.addr}${esc(tr.trader)}">${esc(short(tr.trader))}</a>` : esc(short(tr.trader));
        const link = "\n" + (ex ? `<a href="${ex.tx}${esc(tr.txHash)}">${t(w.lang, "tx")}</a> · ` : "") + sourceLine(w.lang, "gt");
        await tick.say(
          w,
          t(w.lang, tr.kind === "buy" ? "whale_buy" : "whale_sell", {
            tag: t(w.lang, "premium_tag"),
            sym: esc(w.label ?? short(x.target)),
            usd: usdCompact(tr.volumeUsd),
            who,
          }) + link,
        );
      }
    }
  }
}

// ---------- scout ----------

async function runScout(tick: Tick, minute: number) {
  const { env, now } = tick;
  const subs = (
    await env.DB.prepare(
      `SELECT s.user_id, s.preset, u.chat_id, u.lang, u.plan, u.premium_until FROM scout_filters s JOIN users u ON u.id = s.user_id WHERE u.paused = 0`,
    ).all<{ user_id: number; preset: Preset; chat_id: number; lang: string; plan: string; premium_until: number | null }>()
  ).results.filter((s) => premiumOf(s, now));

  const presets = new Set(subs.map((s) => s.preset));
  // Keep a fresh sample for the locked view even with no subscribers, every 30 minutes.
  if (!presets.size && minute % 30 === 0) presets.add("balanced");

  for (const preset of presets) {
    if (!tick.spend()) return;
    const r = await megafilter(env, PRESETS[preset]);
    if (!r.ok) continue;
    const users = subs.filter((s) => s.preset === preset);
    let infos = 0;
    for (const pool of r.pools.slice(0, 5)) {
      const fresh = [];
      for (const u of users) if (await markSent(env.DB, u.user_id, `pool:${pool.address}`)) fresh.push(u);
      const sampleKey = `scout:seen:${pool.address}`;
      let needSample = !(await kvGet(env.DB, sampleKey));
      if (!fresh.length && !needSample) continue;
      let verdictLine = "";
      if (pool.baseTokenAddress && infos < 3 && tick.spend()) {
        infos++;
        const info = await tokenInfo(env, "solana", pool.baseTokenAddress);
        verdictLine = "\n" + shortVerdict("en", info.info, pool);
        if (needSample) {
          await kvSet(env.DB, sampleKey, "1");
          await kvSet(env.DB, "scout:last", scoutMessage("en", pool, verdictLine.trim()));
          needSample = false;
        }
        if (fresh.length) {
          for (const u of fresh) {
            await tick.say(u, scoutMessage(u.lang, pool, shortVerdict(u.lang, info.info, pool)));
          }
          continue;
        }
      }
      for (const u of fresh) await tick.say(u, scoutMessage(u.lang, pool, t(u.lang, "not_checked")));
      if (needSample) {
        await kvSet(env.DB, sampleKey, "1");
        await kvSet(env.DB, "scout:last", scoutMessage("en", pool, verdictLine.trim() || t("en", "not_checked")));
      }
    }
  }
}

function scoutMessage(lang: string, pool: { name: string; liquidityUsd: number | null; createdAt: string | null; address: string; baseTokenAddress: string | null }, verdictLine: string) {
  const lines = [
    t(lang, "scout_alert", { tag: t(lang, "premium_tag"), name: esc(pool.name), liq: usdCompact(pool.liquidityUsd), age: age(lang, pool.createdAt) }),
  ];
  if (verdictLine) lines.push(verdictLine);
  if (pool.baseTokenAddress) lines.push(`<code>${esc(pool.baseTokenAddress)}</code>`);
  lines.push(`<a href="${esc(gtLink("solana", pool.address, "pools"))}">${t(lang, "btn_chart").replace(/^\S+ /, "")}</a> · ${sourceLine(lang, "gt")}`);
  return lines.join("\n");
}

// ---------- payments ----------

export async function checkPayment(env: Env, reference: string): Promise<boolean> {
  const p = await env.DB.prepare("SELECT * FROM payments WHERE reference = ?").bind(reference).first<{
    reference: string;
    user_id: number;
    amount: string;
    status: string;
    created_at: number;
  }>();
  if (!p) return false;
  if (p.status === "paid") return true;
  if (!env.MERCHANT_WALLET) return false;
  const sig = await verifyPayment(env.SOLANA_RPC, { reference, recipient: env.MERCHANT_WALLET, mint: env.USDC_MINT, amount: p.amount });
  if (!sig) return false;
  let claimed: D1Result | null;
  try {
    claimed = await env.DB.prepare("UPDATE payments SET status = 'paid', signature = ?, paid_at = ? WHERE reference = ? AND status != 'paid'")
      .bind(sig, Date.now(), reference)
      .run();
  } catch (e) {
    // UNIQUE(signature): the same transaction cannot pay twice. Any other error is retried on the next tick.
    if (!/UNIQUE/i.test(String(e))) throw e;
    claimed = null;
  }
  if (!claimed) {
    // That signature already paid another reference: close this one so it is not re-checked every minute.
    await env.DB.prepare("UPDATE payments SET status = 'expired' WHERE reference = ? AND status = 'pending'").bind(reference).run();
    return false;
  }
  if (!claimed.meta.changes) return false;
  const user = await env.DB.prepare("SELECT * FROM users WHERE id = ?").bind(p.user_id).first<User>();
  if (!user) return true;
  const lifetime = user.plan === "premium" && user.premium_until === null;
  const until = lifetime ? null : premiumUntil(isPremium(user, Date.now()) ? user.premium_until : null, Date.now(), Number(env.PREMIUM_DAYS || "30"));
  await env.DB.prepare("UPDATE users SET plan = 'premium', premium_until = ?, premium_source = 'solanapay' WHERE id = ?").bind(until, user.id).run();
  await refreshPriorities(env.DB);
  await send(env, user.chat_id, until === null ? t(user.lang, "premium_tag") : t(user.lang, "pay_ok", { date: dateStr(user.lang, until) }));
  if (env.OWNER_CHAT_ID) await send(env, Number(env.OWNER_CHAT_ID), `💰 Premium paid: ${p.amount} USDC by ${user.username ? "@" + esc(user.username) : user.id}`);
  return true;
}

async function checkPendingPayments(env: Env) {
  // Random rotation over the last 24 hours, so a burst of new payment links never starves an older one.
  const dayAgo = Date.now() - 86_400_000;
  const rows = (
    await env.DB.prepare("SELECT reference FROM payments WHERE status = 'pending' AND created_at > ? ORDER BY RANDOM() LIMIT 8").bind(dayAgo).all<{ reference: string }>()
  ).results;
  for (const r of rows) await safely("payment", async () => void (await checkPayment(env, r.reference)));
}

// ---------- housekeeping ----------

async function housekeepingOncePerDay(env: Env, now: Date) {
  const day = now.toISOString().slice(0, 10);
  if ((await kvGet(env.DB, "hk:day")) === day) return;
  await kvSet(env.DB, "hk:day", day);
  await housekeeping(env);
}

async function housekeeping(env: Env) {
  const weekAgo = Date.now() - 7 * 86_400_000;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sent WHERE sent_at < ?").bind(weekAgo),
    env.DB.prepare("UPDATE payments SET status = 'expired' WHERE status = 'pending' AND created_at < ?").bind(Date.now() - 86_400_000),
    env.DB.prepare("DELETE FROM kv WHERE k LIKE 'scout:seen:%'"),
    // Visitor hashes only dedupe one day; the daily counters in site_hits stay.
    env.DB.prepare("DELETE FROM site_visitors WHERE day < ?").bind(new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10)),
    // Symbol cache: keep only what a watch, a target or a holding still uses.
    env.DB.prepare(
      `DELETE FROM kv WHERE k LIKE 'sym:%' AND NOT EXISTS (SELECT 1 FROM targets t WHERE 'sym:' || t.network || ':' || t.target = kv.k)
         AND NOT EXISTS (SELECT 1 FROM manual_holdings m WHERE 'sym:' || m.network || ':' || m.asset = kv.k)`,
    ),
    env.DB.prepare("DELETE FROM api_usage WHERE (day LIKE 'web:%' AND day < ?) OR (day LIKE 'bot:%' AND day < ?)").bind(
      `web:${new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)}`,
      `bot:${new Date(Date.now() - 7 * 86_400_000).toISOString().slice(0, 10)}`,
    ),
  ]);
  await refreshPriorities(env.DB); // expired premium loses the fast lane
}

async function capNotice(env: Env, now: Date) {
  const key = `cap:${now.toISOString().slice(0, 10)}`;
  if (!env.OWNER_CHAT_ID || (await kvGet(env.DB, key))) return;
  const r = await send(env, Number(env.OWNER_CHAT_ID), "⚠️ GeckoTab reached the daily CoinGecko call cap. Alerts pause until 00:00 UTC.");
  if (r.ok) await kvSet(env.DB, key, "1");
}

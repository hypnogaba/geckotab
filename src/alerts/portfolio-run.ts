/**
 * Portfolio part of the minute tick:
 * 1. balance snapshots of "mine" wallets, 2. reprice everything portfolios hold,
 * 3. NFT floor alerts, 4. per-user move alert and daily summary.
 */
import { coinPrices, nftInfo, tokenPrices, walletBalances } from "../cg/api";
import type { Tick } from "../scheduler";
import { isPremium, LIMITS } from "../plan";
import { digestDue, holdingsSig, keepBalance, localParts, moveEvent, stepIndex, valuate } from "../portfolio";
import { loadItems, type PortfolioRow } from "../portfolio-db";
import { digestText, moveText, whenText } from "../tg/portfolio-views";
import { sourceLine } from "../tg/views";
import { afterEvents, parseRule, priceEvents } from "./price";
import { esc, pct, usd } from "../format";
import { t } from "../i18n";

const MIN = 60_000;
const SNAPS_PER_TICK = 8;
const MAX_ITEMS_PER_WALLET = 30;

type PlanCols = { plan: string; premium_until: number | null };

// ---------- 1. snapshots ----------

export async function runSnapshots(tick: Tick) {
  const { env, now } = tick;
  const due = (
    await env.DB.prepare(
      `SELECT t.network, t.target, MAX(u.plan = 'premium' AND (u.premium_until IS NULL OR u.premium_until > ?)) AS prem
       FROM targets t JOIN watches w ON w.kind = 'wallet' AND w.mine = 1 AND w.network = t.network AND w.target = t.target
       JOIN users u ON u.id = w.user_id
       WHERE t.kind = 'wallet' AND t.snap_at <= ?
       GROUP BY t.network, t.target ORDER BY prem DESC, t.snap_at LIMIT ?`,
    )
      .bind(now, now, SNAPS_PER_TICK)
      .all<{ network: string; target: string; prem: number }>()
  ).results;
  for (const w of due) {
    if (!tick.spend()) return;
    const r = await walletBalances(env, w.target, [w.network]);
    const every = (w.prem ? LIMITS.premium : LIMITS.free).snapEveryMin;
    if (!r.ok) {
      await env.DB.prepare("UPDATE targets SET snap_at = ? WHERE kind = 'wallet' AND network = ? AND target = ?").bind(now + 10 * MIN, w.network, w.target).run();
      continue;
    }
    const keep = r.balances.filter((b) => b.amount !== null && keepBalance(b)).slice(0, MAX_ITEMS_PER_WALLET);
    const stmts = [
      env.DB.prepare("DELETE FROM wallet_holdings WHERE network = ? AND wallet = ?").bind(w.network, w.target),
      ...keep.map((b) =>
        env.DB.prepare("INSERT OR REPLACE INTO wallet_holdings (network, wallet, asset, symbol, amount, price, change24h) VALUES (?, ?, ?, ?, ?, ?, ?)").bind(
          b.network || w.network,
          w.target,
          b.address,
          b.symbol || "?",
          b.amount,
          b.priceUsd,
          b.change24h,
        ),
      ),
      // The snapshot price is fresh: no need to reprice these right away.
      ...keep
        .filter((b) => b.priceUsd !== null)
        .map((b) =>
          env.DB.prepare(
            `INSERT INTO asset_prices (network, asset, price, change24h, at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT(network, asset) DO UPDATE SET price = excluded.price, change24h = excluded.change24h, at = excluded.at`,
          ).bind(b.network || w.network, b.address, b.priceUsd, b.change24h, now),
        ),
      env.DB.prepare("UPDATE targets SET snap_at = ? WHERE kind = 'wallet' AND network = ? AND target = ?").bind(now + every * MIN, w.network, w.target),
    ];
    await env.DB.batch(stmts);
  }
}

// ---------- 2. reprice ----------

export async function runReprice(tick: Tick) {
  const { env, now } = tick;
  const rows = (
    await env.DB.prepare(
      `SELECT x.network, x.asset, MAX(u.plan = 'premium' AND (u.premium_until IS NULL OR u.premium_until > ?1)) AS prem, p.at
       FROM (SELECT user_id, network, asset FROM manual_holdings
             UNION ALL
             SELECT w.user_id, h.network, h.asset FROM wallet_holdings h
             JOIN watches w ON w.kind = 'wallet' AND w.mine = 1 AND w.network = h.network AND w.target = h.wallet) x
       JOIN users u ON u.id = x.user_id
       LEFT JOIN asset_prices p ON p.network = x.network AND p.asset = x.asset
       GROUP BY x.network, x.asset`,
    )
      .bind(now)
      .all<{ network: string; asset: string; prem: number; at: number | null }>()
  ).results;
  const due = rows.filter((r) => {
    const lim = r.prem ? LIMITS.premium : LIMITS.free;
    const every = r.network === "nft" ? lim.nftEveryMin : lim.repriceEveryMin;
    return !r.at || r.at <= now - every * MIN;
  });
  if (!due.length) return;

  const save = (network: string, asset: string, price: number | null, change24h: number | null) =>
    env.DB.prepare(
      `INSERT INTO asset_prices (network, asset, price, change24h, at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(network, asset) DO UPDATE SET price = COALESCE(excluded.price, asset_prices.price),
         change24h = COALESCE(excluded.change24h, asset_prices.change24h), at = excluded.at`,
    ).bind(network, asset, price, change24h, now);

  const coins = due.filter((r) => r.network === "cg").map((r) => r.asset);
  for (let i = 0; i < coins.length; i += 250) {
    if (!tick.spend()) return;
    const batch = coins.slice(i, i + 250);
    const r = await coinPrices(env, batch);
    await env.DB.batch(batch.map((id) => save("cg", id, r.prices.get(id)?.price ?? null, r.prices.get(id)?.change24h ?? null)));
  }
  const byNet = new Map<string, string[]>();
  for (const r of due) if (r.network !== "cg" && r.network !== "nft") byNet.set(r.network, [...(byNet.get(r.network) ?? []), r.asset]);
  for (const [net, addrs] of byNet) {
    for (let i = 0; i < addrs.length; i += 100) {
      if (!tick.spend()) return;
      const batch = addrs.slice(i, i + 100);
      const r = await tokenPrices(env, net, batch);
      await env.DB.batch(batch.map((a) => save(net, a, r.prices.get(a)?.price ?? null, r.prices.get(a)?.change24h ?? null)));
    }
  }
  for (const r of due.filter((x) => x.network === "nft").slice(0, 10)) {
    if (!tick.spend()) return;
    const n = await nftInfo(env, r.asset);
    await save("nft", r.asset, n?.floorUsd ?? null, n?.change24h ?? null).run();
  }
}

// ---------- 3. NFT floor alerts ----------

export async function runNftAlerts(tick: Tick) {
  const { env, now } = tick;
  const targets = (
    await env.DB.prepare("SELECT * FROM targets WHERE kind = 'nft' AND next_check_at <= ? ORDER BY priority DESC LIMIT 10")
      .bind(now)
      .all<{ network: string; target: string; label: string | null; last_price: number | null; priority: number }>()
  ).results;
  for (const x of targets) {
    if (!tick.spend()) return;
    const n = await nftInfo(env, x.target);
    const every = (x.priority ? LIMITS.premium : LIMITS.free).nftEveryMin;
    await env.DB.prepare("UPDATE targets SET next_check_at = ? WHERE kind = 'nft' AND network = ? AND target = ?").bind(now + every * MIN, x.network, x.target).run();
    const floor = n?.floorUsd ?? null;
    if (floor === null || !(floor > 0)) continue;
    const watchers = (
      await env.DB.prepare(
        `SELECT w.*, u.chat_id, u.lang FROM watches w JOIN users u ON u.id = w.user_id
         WHERE w.kind = 'nft' AND w.network = ? AND w.target = ? AND u.paused = 0`,
      )
        .bind(x.network, x.target)
        .all<{ id: number; user_id: number; chat_id: number; lang: string; rule: string; ref_price: number | null; label: string | null }>()
    ).results;
    for (const w of watchers) {
      const rule = parseRule(w.rule);
      const events = priceEvents(w.ref_price, x.last_price, floor, rule);
      const next = afterEvents(rule, w.ref_price, floor, events);
      for (const e of events) {
        const name = esc(w.label ?? n!.name);
        const head =
          "changePct" in e
            ? t(w.lang, e.kind === "up" ? "nft_up" : "nft_down", { name, chg: pct(e.changePct), floor: usd(floor) })
            : t(w.lang, e.kind === "above" ? "nft_above" : "nft_below", { name, lvl: usd(e.level), floor: usd(floor) });
        await tick.say(w, `${head}\n<a href="https://www.coingecko.com/en/nft/${encodeURIComponent(x.target)}">${t(w.lang, "btn_chart").replace(/^\S+ /, "")}</a> · ${sourceLine(w.lang, "cg")}`);
      }
      if (events.length || w.ref_price === null || JSON.stringify(next.rule) !== JSON.stringify(rule)) {
        await env.DB.prepare("UPDATE watches SET ref_price = ?, rule = ? WHERE id = ?").bind(next.ref, JSON.stringify(next.rule), w.id).run();
      }
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE targets SET last_price = ? WHERE kind = 'nft' AND network = ? AND target = ?").bind(floor, x.network, x.target),
      env.DB.prepare(
        `INSERT INTO asset_prices (network, asset, price, change24h, at) VALUES ('nft', ?, ?, ?, ?)
         ON CONFLICT(network, asset) DO UPDATE SET price = excluded.price, change24h = excluded.change24h, at = excluded.at`,
      ).bind(x.target, floor, n?.change24h ?? null, now),
    ]);
  }
}

// ---------- 4. move alert and daily summary ----------

export async function runPortfolioAlerts(tick: Tick) {
  const { env, now } = tick;
  const rows = (
    await env.DB.prepare(
      `SELECT p.*, u.chat_id, u.lang, u.plan, u.premium_until FROM portfolio p JOIN users u ON u.id = p.user_id
       WHERE p.next_at <= ? AND u.paused = 0 ORDER BY p.next_at LIMIT 50`,
    )
      .bind(now)
      .all<PortfolioRow & PlanCols & { chat_id: number; lang: string }>()
  ).results;
  for (const p of rows) {
    const premium = isPremium(p, now);
    const items = await loadItems(env.DB, p.user_id);
    // Wake up again at the next reprice, but never skip the summary hour.
    const next = now + (premium ? LIMITS.premium : LIMITS.free).repriceEveryMin * MIN;
    if (!items.length) {
      await env.DB.prepare("UPDATE portfolio SET next_at = ? WHERE user_id = ?").bind(now + 15 * MIN, p.user_id).run();
      continue;
    }
    const v = valuate(items);
    let s = stepIndex({ idx: p.idx, ref_idx: p.ref_idx, nav: p.nav, sig: p.sig }, v.value, holdingsSig(items));
    const u = { user_id: p.user_id, chat_id: p.chat_id };
    // The base starts at the first priced evaluation; bases from before ref_at existed stay unknown.
    let refAt = p.ref_at ?? (p.nav === null && s.nav !== null ? now : null);
    const ev = moveEvent(s, p.move_pct);
    if (ev) {
      await tick.say(u, moveText(p.lang, items, ev.changePct, refAt === null ? null : whenText(p.lang, refAt, now, p.tz)));
      s = { ...s, ref_idx: s.idx };
      refAt = now;
    }
    let lastDigest = p.last_digest;
    if (digestDue(now, p.tz, p.digest_hour, p.last_digest)) {
      await tick.say(u, digestText(p.lang, items));
      lastDigest = localParts(now, p.tz).day;
    }
    await env.DB.prepare("UPDATE portfolio SET idx = ?, ref_idx = ?, ref_at = ?, nav = ?, sig = ?, last_digest = ?, next_at = ? WHERE user_id = ?")
      .bind(s.idx, s.ref_idx, refAt, s.nav, s.sig, lastDigest, Math.min(next, now + 15 * MIN), p.user_id)
      .run();
  }
}

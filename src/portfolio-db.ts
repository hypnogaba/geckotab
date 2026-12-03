/** Portfolio storage: what a user holds, with the latest known prices. */
import { localParts, type Item } from "./portfolio";

export interface PortfolioRow {
  user_id: number;
  tz: number;
  digest_hour: number | null;
  move_pct: number | null;
  idx: number;
  ref_idx: number;
  nav: number | null;
  sig: string | null;
  last_digest: string | null;
  next_at: number;
  ref_at: number | null;
  tz_asked: number;
}

/** Default settings: summary at 09:00 local, move alert at 5%. Kyiv time for Ukrainian speakers. */
export async function ensurePortfolio(db: D1Database, userId: number, lang: string) {
  await db
    .prepare("INSERT OR IGNORE INTO portfolio (user_id, tz, digest_hour, move_pct) VALUES (?, ?, 9, 5)")
    .bind(userId, lang === "uk" ? 120 : 0)
    .run();
}

export async function getPortfolio(db: D1Database, userId: number): Promise<PortfolioRow | null> {
  return db.prepare("SELECT * FROM portfolio WHERE user_id = ?").bind(userId).first<PortfolioRow>();
}

/** True exactly once per user: the first call marks the time zone question as asked. */
export async function claimTzQuestion(db: D1Database, userId: number): Promise<boolean> {
  const r = await db.prepare("UPDATE portfolio SET tz_asked = 1 WHERE user_id = ? AND tz_asked = 0").bind(userId).run();
  return (r.meta?.changes ?? 0) > 0;
}

/**
 * New time zone. If today's summary already went out, the new local date counts as done too,
 * so a jump across midnight does not send a second summary the same day.
 */
export async function setTz(db: D1Database, userId: number, tz: number, now = Date.now()) {
  const p = await getPortfolio(db, userId);
  const sentToday = p !== null && p.last_digest === localParts(now, p.tz).day;
  const lastDigest = sentToday ? localParts(now, tz).day : (p?.last_digest ?? null);
  await db.prepare("UPDATE portfolio SET tz = ?, tz_asked = 1, last_digest = ? WHERE user_id = ?").bind(tz, lastDigest, userId).run();
}

export async function setPortfolioField(db: D1Database, userId: number, field: "digest_hour" | "move_pct", value: number | null) {
  await db.prepare(`UPDATE portfolio SET ${field} = ? WHERE user_id = ?`).bind(value, userId).run();
}

type WalletRow = { network: string; asset: string; symbol: string; amount: number; price: number | null; change24h: number | null; cur: number | null; cur24: number | null };
type ManualRow = {
  id: number;
  kind: "coin" | "token" | "nft";
  network: string;
  asset: string;
  symbol: string;
  amount: number;
  avg_price: number | null;
  price: number | null;
  change24h: number | null;
};

/** Everything the user holds: "mine" wallets (same token across wallets summed) plus manual rows. */
export async function loadItems(db: D1Database, userId: number): Promise<Item[]> {
  const [w, m] = await db.batch([
    db
      .prepare(
        `SELECT h.network, h.asset, h.symbol, h.amount, h.price, h.change24h, p.price AS cur, p.change24h AS cur24
         FROM watches w JOIN wallet_holdings h ON h.network = w.network AND h.wallet = w.target
         LEFT JOIN asset_prices p ON p.network = h.network AND p.asset = h.asset
         WHERE w.user_id = ? AND w.kind = 'wallet' AND w.mine = 1`,
      )
      .bind(userId),
    db
      .prepare(
        `SELECT m.id, m.kind, m.network, m.asset, m.symbol, m.amount, m.avg_price, p.price, p.change24h
         FROM manual_holdings m LEFT JOIN asset_prices p ON p.network = m.network AND p.asset = m.asset
         WHERE m.user_id = ? ORDER BY m.created_at`,
      )
      .bind(userId),
  ]);
  const byAsset = new Map<string, Item>();
  for (const r of w.results as WalletRow[]) {
    const k = `${r.network}:${r.asset}`;
    const cur = byAsset.get(k);
    if (cur) cur.amount += r.amount;
    else
      byAsset.set(k, {
        source: "wallet",
        network: r.network,
        asset: r.asset,
        symbol: r.symbol,
        amount: r.amount,
        price: r.cur ?? r.price,
        change24h: r.cur24 ?? r.change24h,
      });
  }
  const manual: Item[] = (m.results as ManualRow[]).map((r) => ({
    source: r.kind === "nft" ? "nft" : "manual",
    network: r.network,
    asset: r.asset,
    symbol: r.symbol,
    amount: r.amount,
    price: r.price,
    change24h: r.change24h,
    avgPrice: r.avg_price,
  }));
  return [...byAsset.values(), ...manual];
}

export async function listManual(db: D1Database, userId: number): Promise<ManualRow[]> {
  return (await db.prepare("SELECT m.*, NULL AS price, NULL AS change24h FROM manual_holdings m WHERE user_id = ? ORDER BY created_at").bind(userId).all<ManualRow>())
    .results;
}

export async function upsertManual(
  db: D1Database,
  h: { user_id: number; kind: "coin" | "token" | "nft"; network: string; asset: string; symbol: string; amount: number; avg_price: number | null },
) {
  await db
    .prepare(
      `INSERT INTO manual_holdings (user_id, kind, network, asset, symbol, amount, avg_price, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, kind, network, asset) DO UPDATE SET amount = excluded.amount, symbol = excluded.symbol,
         avg_price = COALESCE(excluded.avg_price, manual_holdings.avg_price)`,
    )
    .bind(h.user_id, h.kind, h.network, h.asset, h.symbol, h.amount, h.avg_price, Date.now())
    .run();
  // Price it on the next tick.
  await db.prepare("INSERT OR IGNORE INTO asset_prices (network, asset, price, change24h, at) VALUES (?, ?, NULL, NULL, 0)").bind(h.network, h.asset).run();
}

export async function setManualAvg(db: D1Database, userId: number, id: number, avg: number | null) {
  await db.prepare("UPDATE manual_holdings SET avg_price = ? WHERE id = ? AND user_id = ?").bind(avg, id, userId).run();
}

export async function removeManual(db: D1Database, userId: number, id: number) {
  await db.prepare("DELETE FROM manual_holdings WHERE id = ? AND user_id = ?").bind(id, userId).run();
}

export async function getManual(db: D1Database, userId: number, kind: string, network: string, asset: string) {
  return db
    .prepare("SELECT * FROM manual_holdings WHERE user_id = ? AND kind = ? AND network = ? AND asset = ?")
    .bind(userId, kind, network, asset)
    .first<ManualRow>();
}

export async function countManual(db: D1Database, userId: number): Promise<{ manual: number; nfts: number }> {
  const r = await db
    .prepare(
      `SELECT SUM(kind != 'nft') AS manual,
         (SELECT COUNT(*) FROM (SELECT asset FROM manual_holdings WHERE user_id = ?1 AND kind = 'nft'
            UNION SELECT target FROM watches WHERE user_id = ?1 AND kind = 'nft')) AS nfts
       FROM manual_holdings WHERE user_id = ?1`,
    )
    .bind(userId)
    .first<{ manual: number | null; nfts: number | null }>();
  return { manual: r?.manual ?? 0, nfts: r?.nfts ?? 0 };
}

/** Wipe everything stored about a user (/forget). */
export async function forgetUser(db: D1Database, userId: number) {
  await db.batch([
    db.prepare("DELETE FROM watches WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM manual_holdings WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM portfolio WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM scout_filters WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM sent WHERE user_id = ?").bind(userId),
    db.prepare("DELETE FROM payments WHERE user_id = ? AND status != 'paid'").bind(userId),
    db.prepare("DELETE FROM users WHERE id = ?").bind(userId),
    // Shared rows nobody uses any more.
    db.prepare("DELETE FROM targets WHERE NOT EXISTS (SELECT 1 FROM watches w WHERE w.kind = targets.kind AND w.network = targets.network AND w.target = targets.target)"),
    db.prepare(
      "DELETE FROM wallet_holdings WHERE NOT EXISTS (SELECT 1 FROM watches w WHERE w.kind = 'wallet' AND w.mine = 1 AND w.network = wallet_holdings.network AND w.target = wallet_holdings.wallet)",
    ),
  ]);
}

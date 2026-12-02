import { LIMITS, isPremium, type Tier } from "./plan";

export interface User {
  id: number;
  chat_id: number;
  username: string | null;
  lang: string;
  plan: string;
  premium_until: number | null;
  premium_source: string | null;
  paused: number;
  safety_day: string | null;
  safety_used: number;
  pending: string | null;
  ref_by: number | null;
  created_at: number;
  lookup_min: number | null;
  lookup_min_n: number;
  lookup_day: string | null;
  lookup_day_n: number;
}

export interface Watch {
  id: number;
  user_id: number;
  kind: "wallet" | "coin" | "token" | "nft";
  network: string;
  target: string;
  label: string | null;
  rule: string;
  ref_price: number | null;
  created_at: number;
  /** Wallet only: 1 when the wallet is the user's own and counts in the portfolio. */
  mine: number;
  /** Wallet only: hide transfers below this many USD. */
  min_usd: number | null;
}

export async function getUser(db: D1Database, id: number): Promise<User | null> {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<User>();
}

export async function upsertUser(
  db: D1Database,
  u: { id: number; chat_id: number; username: string | null; lang: string; ref_by: number | null },
): Promise<User> {
  await db
    .prepare(
      `INSERT INTO users (id, chat_id, username, lang, ref_by, created_at) VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET chat_id = excluded.chat_id, username = excluded.username`,
    )
    .bind(u.id, u.chat_id, u.username, u.lang, u.ref_by, Date.now())
    .run();
  return (await getUser(db, u.id))!;
}

export async function setUserField(db: D1Database, id: number, field: "lang" | "paused" | "pending", value: string | number | null) {
  await db.prepare(`UPDATE users SET ${field} = ? WHERE id = ?`).bind(value, id).run();
}

export async function listWatches(db: D1Database, userId: number): Promise<Watch[]> {
  const r = await db.prepare("SELECT * FROM watches WHERE user_id = ? ORDER BY kind, created_at").bind(userId).all<Watch>();
  return r.results;
}

export function counts(ws: Watch[]) {
  return {
    wallets: ws.filter((w) => w.kind === "wallet").length,
    assets: ws.filter((w) => w.kind === "coin" || w.kind === "token").length,
    nfts: ws.filter((w) => w.kind === "nft").length,
  };
}

/** Add or update a watch and make sure the shared target exists with the right priority. */
export async function addWatch(
  db: D1Database,
  w: { user_id: number; kind: Watch["kind"]; network: string; target: string; label: string; rule: object; ref_price: number | null; mine?: boolean },
  premium: boolean,
) {
  await db.batch([
    db
      .prepare(
        `INSERT INTO watches (user_id, kind, network, target, label, rule, ref_price, created_at, mine) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, kind, network, target) DO UPDATE SET rule = excluded.rule, label = excluded.label,
           ref_price = COALESCE(watches.ref_price, excluded.ref_price), mine = COALESCE(?, watches.mine)`,
      )
      .bind(w.user_id, w.kind, w.network, w.target, w.label, JSON.stringify(w.rule), w.ref_price, Date.now(), w.mine ? 1 : 0, w.mine === undefined ? null : w.mine ? 1 : 0),
    db
      .prepare(
        `INSERT INTO targets (kind, network, target, label, priority, next_check_at, snap_at) VALUES (?, ?, ?, ?, ?, 0, 0)
         ON CONFLICT(kind, network, target) DO UPDATE SET priority = MAX(targets.priority, excluded.priority), next_check_at = 0, snap_at = 0`,
      )
      .bind(w.kind, w.network, w.target, w.label, premium ? 1 : 0),
  ]);
}

export async function getWatch(db: D1Database, userId: number, kind: string, network: string, target: string) {
  return db
    .prepare("SELECT * FROM watches WHERE user_id = ? AND kind = ? AND network = ? AND target = ?")
    .bind(userId, kind, network, target)
    .first<Watch>();
}

export async function removeWatch(db: D1Database, userId: number, id: number) {
  const w = await db.prepare("SELECT * FROM watches WHERE id = ? AND user_id = ?").bind(id, userId).first<Watch>();
  if (!w) return;
  await db.prepare("DELETE FROM watches WHERE id = ?").bind(id).run();
  await db
    .prepare(
      `DELETE FROM targets WHERE kind = ? AND network = ? AND target = ?
       AND NOT EXISTS (SELECT 1 FROM watches WHERE kind = ? AND network = ? AND target = ?)`,
    )
    .bind(w.kind, w.network, w.target, w.kind, w.network, w.target)
    .run();
  if (w.kind === "wallet") {
    await db
      .prepare(
        `DELETE FROM wallet_holdings WHERE network = ? AND wallet = ?
         AND NOT EXISTS (SELECT 1 FROM watches WHERE kind = 'wallet' AND mine = 1 AND network = ? AND target = ?)`,
      )
      .bind(w.network, w.target, w.network, w.target)
      .run();
  }
}

/** Wallet settings: own wallet (counts in the portfolio) and the minimum transfer value. */
export async function setWalletPrefs(db: D1Database, userId: number, id: number, prefs: { mine?: boolean; min_usd?: number | null }) {
  if (prefs.mine !== undefined) await db.prepare("UPDATE watches SET mine = ? WHERE id = ? AND user_id = ? AND kind = 'wallet'").bind(prefs.mine ? 1 : 0, id, userId).run();
  if (prefs.min_usd !== undefined) await db.prepare("UPDATE watches SET min_usd = ? WHERE id = ? AND user_id = ? AND kind = 'wallet'").bind(prefs.min_usd, id, userId).run();
}

/** Free users get N safety checks a day. Returns false when the check is not allowed. */
export async function useSafetyCheck(db: D1Database, u: User, now = Date.now()): Promise<boolean> {
  if (isPremium(u, now)) return true;
  const day = new Date(now).toISOString().slice(0, 10);
  const used = u.safety_day === day ? u.safety_used : 0;
  if (used >= LIMITS.free.safetyPerDay) return false;
  await db.prepare("UPDATE users SET safety_day = ?, safety_used = ? WHERE id = ?").bind(day, used + 1, u.id).run();
  return true;
}

/** Record that an event reached a user. Returns false if it was already sent. */
export async function markSent(db: D1Database, userId: number, event: string): Promise<boolean> {
  const r = await db.prepare("INSERT OR IGNORE INTO sent (user_id, event, sent_at) VALUES (?, ?, ?)").bind(userId, event, Date.now()).run();
  return (r.meta.changes ?? 0) > 0;
}

export async function kvGet(db: D1Database, k: string): Promise<string | null> {
  const r = await db.prepare("SELECT v FROM kv WHERE k = ?").bind(k).first<{ v: string }>();
  return r?.v ?? null;
}

export async function kvSet(db: D1Database, k: string, v: string) {
  await db.prepare("INSERT INTO kv (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").bind(k, v).run();
}

/** Re-rank shared targets after a plan change so premium watchers get the fast lane. */
export async function refreshPriorities(db: D1Database, now = Date.now()) {
  await db
    .prepare(
      `UPDATE targets SET priority = EXISTS (
         SELECT 1 FROM watches w JOIN users u ON u.id = w.user_id
         WHERE w.kind = targets.kind AND w.network = targets.network AND w.target = targets.target
           AND u.plan = 'premium' AND (u.premium_until IS NULL OR u.premium_until > ?))`,
    )
    .bind(now)
    .run();
}

export function tierOf(u: User, now = Date.now()): Tier {
  return isPremium(u, now) ? "premium" : "free";
}

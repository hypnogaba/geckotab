/**
 * Abuse limits. Every lookup costs CoinGecko calls from one shared daily budget,
 * so one person (or one script) must never be able to stop alerts for everyone.
 */
import type { Tier } from "./plan";

export const LOOKUP = {
  free: { perMin: 20, perDay: 300 },
  premium: { perMin: 40, perDay: 3000 },
} as const;

/** Lookups a day for all bot users together and for the website widget. Cron alerts keep the rest. */
export const DAILY_LOOKUPS = { bot: 3000, web: 1500 } as const;

export interface LookupState {
  lookup_min: number | null;
  lookup_min_n: number;
  lookup_day: string | null;
  lookup_day_n: number;
}

/** Pure counter step: is one more lookup allowed, and what are the counters after it. */
export function countLookup(s: LookupState, tier: Tier, now: number): { ok: boolean; next: LookupState } {
  const minute = Math.floor(now / 60_000);
  const day = new Date(now).toISOString().slice(0, 10);
  const minN = s.lookup_min === minute ? s.lookup_min_n : 0;
  const dayN = s.lookup_day === day ? s.lookup_day_n : 0;
  const lim = LOOKUP[tier];
  if (minN >= lim.perMin || dayN >= lim.perDay) return { ok: false, next: s };
  return { ok: true, next: { lookup_min: minute, lookup_min_n: minN + 1, lookup_day: day, lookup_day_n: dayN + 1 } };
}

/** Per-user check, stored on the user row (one UPDATE). */
export async function allowLookup(db: D1Database, user: LookupState & { id: number }, tier: Tier, now = Date.now()): Promise<boolean> {
  const r = countLookup(user, tier, now);
  if (!r.ok) return false;
  await db
    .prepare("UPDATE users SET lookup_min = ?, lookup_min_n = ?, lookup_day = ?, lookup_day_n = ? WHERE id = ?")
    .bind(r.next.lookup_min, r.next.lookup_min_n, r.next.lookup_day, r.next.lookup_day_n, user.id)
    .run();
  Object.assign(user, r.next);
  return true;
}

/** Shared daily pool for a source. Counted in api_usage under "bot:<day>" or "web:<day>". */
export async function takeShared(db: D1Database, source: keyof typeof DAILY_LOOKUPS, now = new Date()): Promise<boolean> {
  const key = `${source}:${now.toISOString().slice(0, 10)}`;
  const row = await db
    .prepare("INSERT INTO api_usage (day, calls) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET calls = calls + 1 RETURNING calls")
    .bind(key)
    .first<{ calls: number }>();
  return (row?.calls ?? 0) <= DAILY_LOOKUPS[source];
}

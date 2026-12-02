/**
 * CoinGecko call budget. The plan gives 500k calls a month; we cap a day at
 * CG_DAILY_CAP and spread what is left evenly over the minutes left today.
 */

export function today(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function budgetForTick(usedToday: number, now: Date, dailyCap: number): number {
  const left = Math.max(0, dailyCap - usedToday);
  if (left === 0) return 0;
  const minutesLeft = Math.max(1, 1440 - (now.getUTCHours() * 60 + now.getUTCMinutes()));
  const even = Math.floor(left / minutesLeft);
  return Math.min(left, 60, Math.max(3, even));
}

export async function usedToday(db: D1Database, now = new Date()): Promise<number> {
  const row = await db.prepare("SELECT calls FROM api_usage WHERE day = ?").bind(today(now)).first<{ calls: number }>();
  return row?.calls ?? 0;
}

export async function recordCall(db: D1Database, now = new Date()): Promise<void> {
  await db
    .prepare("INSERT INTO api_usage (day, calls) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET calls = calls + 1")
    .bind(today(now))
    .run();
}

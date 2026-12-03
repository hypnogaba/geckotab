/**
 * Portfolio math. Pure: no IO. The scheduler and the bot feed it holdings with prices.
 *
 * The move alert uses a price-only index: deposits, withdrawals and edits change the value
 * but must not look like a market move, so a change in holdings resets the base instead.
 */

export interface Item {
  source: "wallet" | "manual" | "nft";
  network: string;
  asset: string;
  symbol: string;
  amount: number;
  price: number | null;
  change24h: number | null;
  avgPrice?: number | null;
}

export const valueOf = (i: Item): number => (i.price !== null && Number.isFinite(i.price) ? i.amount * i.price : 0);

export interface Valuation {
  value: number;
  /** Percent change over 24 h at current holdings, null when nothing has a 24 h change. */
  change24h: number | null;
  unpriced: Item[];
}

export function valuate(items: Item[]): Valuation {
  let value = 0;
  let before = 0;
  let known = false;
  const unpriced: Item[] = [];
  for (const i of items) {
    const v = valueOf(i);
    if (i.price === null) unpriced.push(i);
    value += v;
    if (i.change24h !== null && Number.isFinite(i.change24h) && i.change24h > -100) {
      before += v / (1 + i.change24h / 100);
      known = true;
    } else before += v;
  }
  return { value, change24h: known && before > 0 ? (value / before - 1) * 100 : null, unpriced };
}

export interface Pnl {
  cost: number;
  value: number;
  pnl: number;
  pct: number;
}

/** P&L over the holdings that have an average buy price and a current price. Null when none do. */
export function pnl(items: Item[]): Pnl | null {
  let cost = 0;
  let value = 0;
  for (const i of items) {
    if (!i.avgPrice || i.avgPrice <= 0 || i.price === null) continue;
    cost += i.amount * i.avgPrice;
    value += valueOf(i);
  }
  if (cost <= 0) return null;
  return { cost, value, pnl: value - cost, pct: (value / cost - 1) * 100 };
}

/**
 * Short hash of what is held (not of prices). Amounts are rounded so float noise does not count as a change.
 * Only priced items count: a holding that gets its first price is new value, not a market move.
 */
export function holdingsSig(items: Item[]): string {
  const parts = items
    .filter((i) => i.amount > 0 && i.price !== null)
    .map((i) => `${i.network}:${i.asset}:${Number(i.amount.toPrecision(6))}`)
    .sort();
  let h = 0x811c9dc5;
  for (const ch of parts.join("|")) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(36);
}

export interface IndexState {
  idx: number;
  ref_idx: number;
  nav: number | null;
  sig: string | null;
}

/** One evaluation. Same holdings: the index follows the value. New holdings: only the base moves. */
export function stepIndex(s: IndexState, value: number, sig: string): IndexState {
  if (s.nav !== null && s.nav > 0 && value > 0 && s.sig === sig) return { ...s, idx: s.idx * (value / s.nav), nav: value };
  return { ...s, nav: value > 0 ? value : null, sig };
}

/** A move alert when the index moved at least `pct` percent since the last alert. */
export function moveEvent(s: IndexState, pct: number | null): { changePct: number } | null {
  if (!pct || pct <= 0 || !(s.ref_idx > 0)) return null;
  const changePct = (s.idx / s.ref_idx - 1) * 100;
  return Math.abs(changePct) >= pct ? { changePct } : null;
}

/** Local date and hour for a time zone given in minutes from UTC. */
export function localParts(now: number, tz: number): { day: string; hour: number } {
  const d = new Date(now + tz * 60_000);
  return { day: d.toISOString().slice(0, 10), hour: d.getUTCHours() };
}

/**
 * Time zone picker: one offset per local hour, from Hawaii (UTC−10) to New Zealand summer (UTC+13).
 * Sorted by the local time the user sees now, so they tap the time on their own clock.
 */
export function tzChoices(now: number): { tz: number; label: string }[] {
  const out: { tz: number; label: string; hour: number }[] = [];
  for (let h = -10; h <= 13; h++) {
    const d = new Date(now + h * 3_600_000);
    const hh = d.getUTCHours();
    out.push({ tz: h * 60, hour: hh, label: `${String(hh).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}` });
  }
  return out.sort((a, b) => a.hour - b.hour).map(({ tz, label }) => ({ tz, label }));
}

/** Summary due: within 3 hours after the chosen local hour (a busy tick may be late), once a local day. */
export function digestDue(now: number, tz: number, hour: number | null, last: string | null): boolean {
  if (hour === null || hour === undefined) return false;
  const l = localParts(now, tz);
  return l.hour >= hour && l.hour < hour + 3 && l.day !== last;
}

/** Biggest 24 h movers among holdings worth at least $1. */
export function topMovers(items: Item[], n = 3): { up: Item[]; down: Item[] } {
  const moved = items.filter((i) => i.change24h !== null && Number.isFinite(i.change24h) && valueOf(i) >= 1);
  const up = moved.filter((i) => i.change24h! > 0).sort((a, b) => b.change24h! - a.change24h!).slice(0, n);
  const down = moved.filter((i) => i.change24h! < 0).sort((a, b) => a.change24h! - b.change24h!).slice(0, n);
  return { up, down };
}

/** Wallet snapshot filter: drop dust and spam tokens without a real pool. */
export function keepBalance(b: { valueUsd: number | null; reserveUsd: number | null }): boolean {
  if (b.valueUsd === null || b.valueUsd < 1) return false;
  return b.reserveUsd === null || b.reserveUsd >= 10_000;
}

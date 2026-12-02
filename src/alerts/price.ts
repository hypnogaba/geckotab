/** Price alert rules. Pure functions; the scheduler stores state. */

export interface Rule {
  pct?: number; // alert on a move of this many % from the reference price
  above?: number; // one-shot: price crosses up through this level
  below?: number; // one-shot: price crosses down through this level
  whaleUsd?: number; // premium: trades bigger than this
}

export type PriceEvent =
  | { kind: "up" | "down"; changePct: number }
  | { kind: "above" | "below"; level: number };

export function parseRule(s: string | null | undefined): Rule {
  try {
    const r = JSON.parse(s || "{}");
    return typeof r === "object" && r ? r : {};
  } catch {
    return {};
  }
}

/**
 * @param ref price at the last alert (or when the watch started); null means "first look"
 * @param prev last price we saw for this target, for level crossings
 */
export function priceEvents(ref: number | null, prev: number | null, price: number, rule: Rule): PriceEvent[] {
  const out: PriceEvent[] = [];
  if (!(price > 0)) return out;
  if (rule.pct && ref && ref > 0) {
    const change = ((price - ref) / ref) * 100;
    if (Math.abs(change) >= rule.pct) out.push({ kind: change > 0 ? "up" : "down", changePct: change });
  }
  if (rule.above !== undefined && prev !== null && prev < rule.above && price >= rule.above) {
    out.push({ kind: "above", level: rule.above });
  }
  if (rule.below !== undefined && prev !== null && prev > rule.below && price <= rule.below) {
    out.push({ kind: "below", level: rule.below });
  }
  return out;
}

/** State after events fire: % alerts move the reference, level alerts are one-shot. */
export function afterEvents(rule: Rule, ref: number | null, price: number, events: PriceEvent[]): { rule: Rule; ref: number } {
  const next: Rule = { ...rule };
  let nextRef = ref ?? price;
  for (const e of events) {
    if (e.kind === "up" || e.kind === "down") nextRef = price;
    if (e.kind === "above") delete next.above;
    if (e.kind === "below") delete next.below;
  }
  return { rule: next, ref: nextRef };
}

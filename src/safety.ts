/**
 * Plain-language safety verdict for an onchain token. Rules, not a model:
 * every reason maps to one fact the user can check. Unknown is never "safe".
 */

export type Level = "ok" | "caution" | "danger" | "unknown";

export type Reason =
  | "honeypot"
  | "mint"
  | "freeze"
  | "thin_liquidity"
  | "top10_high"
  | "new_pool"
  | "low_score"
  | "no_data";

export interface SafetyInput {
  gtScore?: number | null;
  mint?: string | null; // "yes" | "no"
  freeze?: string | null; // "yes" | "no"
  top10Pct?: number | null;
  honeypot?: string | null; // "yes" | "no" | "unknown"
  liquidityUsd?: number | null;
  poolAgeHours?: number | null;
}

const DANGER: Reason[] = ["honeypot", "mint", "freeze", "thin_liquidity"];

export function verdict(i: SafetyInput): { level: Level; reasons: Reason[] } {
  const reasons: Reason[] = [];
  if (i.honeypot === "yes") reasons.push("honeypot");
  if (i.mint === "yes") reasons.push("mint");
  if (i.freeze === "yes") reasons.push("freeze");
  if (isNum(i.liquidityUsd) && i.liquidityUsd < 10_000) reasons.push("thin_liquidity");
  if (isNum(i.top10Pct) && i.top10Pct > 50) reasons.push("top10_high");
  if (isNum(i.poolAgeHours) && i.poolAgeHours < 24) reasons.push("new_pool");
  if (isNum(i.gtScore) && i.gtScore < 30) reasons.push("low_score");

  if (reasons.some((r) => DANGER.includes(r))) return { level: "danger", reasons };
  if (reasons.length) return { level: "caution", reasons };

  const known = [i.gtScore, i.top10Pct, i.liquidityUsd].filter(isNum).length + (i.mint ? 1 : 0);
  if (known < 2) return { level: "unknown", reasons: ["no_data"] };
  return { level: "ok", reasons: [] };
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export const LEVEL_ICON: Record<Level, string> = { ok: "🟢", caution: "🟡", danger: "🔴", unknown: "⚪️" };

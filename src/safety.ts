/**
 * Plain-language safety verdict for an onchain token. Rules, not a model:
 * every reason maps to one fact the user can check. Unknown is never "safe".
 */

import type { MintRisk } from "./token2022";

export type Level = "ok" | "caution" | "danger" | "unknown";

export type Reason =
  | "honeypot"
  | "mint"
  | "freeze"
  | "thin_liquidity"
  | "top10_high"
  | "new_pool"
  | "low_score"
  | "honeypot_unknown"
  | "t22_delegate"
  | "t22_hook"
  | "t22_nontransfer"
  | "t22_frozen"
  | "t22_paused"
  | "t22_fee"
  | "no_data";

export interface SafetyInput {
  gtScore?: number | null;
  mint?: string | null; // "yes" | "no"
  freeze?: string | null; // "yes" | "no"
  top10Pct?: number | null;
  honeypot?: string | null; // "yes" | "no" | "unknown"
  liquidityUsd?: number | null;
  poolAgeHours?: number | null;
  /** Onchain network. On EVM there is no mint/freeze authority, so an unknown honeypot check matters more. */
  network?: string | null;
  /** Risky Token-2022 extensions of a Solana mint (src/token2022.ts). */
  token2022?: MintRisk[];
}

const DANGER: Reason[] = ["honeypot", "mint", "freeze", "thin_liquidity", "t22_delegate", "t22_hook", "t22_nontransfer", "t22_frozen", "t22_paused"];

const T22: Record<MintRisk["kind"], Reason> = {
  delegate: "t22_delegate",
  hook: "t22_hook",
  nontransfer: "t22_nontransfer",
  frozen_default: "t22_frozen",
  paused: "t22_paused",
  fee: "t22_fee",
};

export function verdict(i: SafetyInput): { level: Level; reasons: Reason[]; feePct?: number } {
  const reasons: Reason[] = [];
  let feePct: number | undefined;
  if (i.honeypot === "yes") reasons.push("honeypot");
  else if (i.network && i.network !== "solana" && i.honeypot !== "no") reasons.push("honeypot_unknown");
  for (const r of i.token2022 ?? []) {
    reasons.push(T22[r.kind]);
    if (r.kind === "fee") feePct = r.pct;
  }
  if (i.mint === "yes") reasons.push("mint");
  if (i.freeze === "yes") reasons.push("freeze");
  if (isNum(i.liquidityUsd) && i.liquidityUsd < 10_000) reasons.push("thin_liquidity");
  if (isNum(i.top10Pct) && i.top10Pct > 50) reasons.push("top10_high");
  if (isNum(i.poolAgeHours) && i.poolAgeHours < 24) reasons.push("new_pool");
  if (isNum(i.gtScore) && i.gtScore < 30) reasons.push("low_score");

  const extra = feePct !== undefined ? { feePct } : {};
  if (reasons.some((r) => DANGER.includes(r))) return { level: "danger", reasons, ...extra };
  if (reasons.length) return { level: "caution", reasons, ...extra };

  const known = [i.gtScore, i.top10Pct, i.liquidityUsd].filter(isNum).length + (i.mint ? 1 : 0);
  if (known < 2) return { level: "unknown", reasons: ["no_data"] };
  return { level: "ok", reasons: [] };
}

function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export const LEVEL_ICON: Record<Level, string> = { ok: "🟢", caution: "🟡", danger: "🔴", unknown: "⚪️" };

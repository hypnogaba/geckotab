/** Classify whatever the user pastes. Pure: no network calls. */

export type Detected =
  | { type: "solana"; address: string }
  | { type: "evm"; address: string }
  | { type: "cg_coin"; id: string }
  | { type: "gt_pool"; network: string; pool: string }
  | { type: "gt_token"; network: string; address: string }
  | { type: "query"; text: string }
  | { type: "empty" };

const SOL_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_RE = /^0x[0-9a-fA-F]{40}$/;

export function isSolanaAddress(s: string): boolean {
  return SOL_RE.test(s);
}

export function isEvmAddress(s: string): boolean {
  return EVM_RE.test(s);
}

export function detect(input: string): Detected {
  const s = (input ?? "").trim();
  if (!s) return { type: "empty" };
  if (EVM_RE.test(s)) return { type: "evm", address: s.toLowerCase() };
  if (SOL_RE.test(s)) return { type: "solana", address: s };
  if (/^https?:\/\//i.test(s)) {
    try {
      const u = new URL(s);
      const parts = u.pathname.split("/").filter(Boolean);
      const host = u.hostname.replace(/^www\./, "");
      if (host === "coingecko.com") {
        const i = parts.indexOf("coins");
        if (i >= 0 && parts[i + 1]) return { type: "cg_coin", id: decodeURIComponent(parts[i + 1]).toLowerCase() };
      }
      if (host === "geckoterminal.com" && parts.length >= 3) {
        if (parts[1] === "pools") return { type: "gt_pool", network: parts[0], pool: parts[2] };
        if (parts[1] === "tokens") return { type: "gt_token", network: parts[0], address: parts[2] };
      }
      // Any other link (dexscreener, solscan, pump.fun, birdeye): take the last address in the path.
      for (const p of [...parts].reverse()) {
        if (EVM_RE.test(p)) return { type: "evm", address: p.toLowerCase() };
        if (SOL_RE.test(p)) return { type: "solana", address: p };
      }
    } catch {
      /* not a URL after all */
    }
    return { type: "query", text: s.slice(0, 64) };
  }
  const text = s.replace(/^\$/, "").slice(0, 64);
  return text ? { type: "query", text } : { type: "empty" };
}

/**
 * Pick the coin a typed ticker or name clearly means, or null when the user should choose.
 * Clear: only one result, the top result is the only exact ticker match, or its name matches exactly.
 */
export function pickCoin<T extends { symbol: string; name: string }>(text: string, coins: T[]): T | null {
  if (!coins.length) return null;
  if (coins.length === 1) return coins[0];
  const q = text.trim().replace(/^\$/, "").toLowerCase();
  const top = coins[0];
  const exact = coins.filter((c) => c.symbol.toLowerCase() === q);
  if (exact.length === 1 && exact[0] === top) return top;
  const named = coins.filter((c) => c.name.toLowerCase() === q);
  if (named.length === 1 && named[0] === top) return top;
  return null;
}

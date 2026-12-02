/** Classify whatever the user pastes. Pure: no network calls. */

export type Detected =
  | { type: "solana"; address: string }
  | { type: "evm"; address: string }
  | { type: "cg_coin"; id: string }
  | { type: "gt_pool"; network: string; pool: string }
  | { type: "gt_token"; network: string; address: string }
  | { type: "nft"; id: string | null; text: string }
  | { type: "query"; text: string }
  | { type: "empty" };

const SOL_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const EVM_RE = /^0x[0-9a-fA-F]{40}$/;
/** CoinGecko coin and NFT ids: lowercase slugs. Anything else never reaches an API path. */
const ID_RE = /^[a-z0-9][a-z0-9-]{0,79}$/;
/** Onchain networks we ever call. Link parsing rejects the rest. */
export const KNOWN_NETWORKS = ["solana", "eth", "base", "bsc", "polygon_pos", "arbitrum", "optimism", "avax"];

export function isId(s: string): boolean {
  return ID_RE.test(s);
}

/** A pool or token address in a GeckoTerminal link: Solana base58 or EVM hex. */
function isAddress(s: string): boolean {
  return SOL_RE.test(s) || EVM_RE.test(s);
}

function slugText(slug: string): string {
  return slug.replace(/[-_]+/g, " ").trim().slice(0, 64);
}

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
        if (i >= 0 && parts[i + 1]) {
          const id = safeDecode(parts[i + 1]).toLowerCase();
          if (isId(id)) return { type: "cg_coin", id };
        }
        const n = parts.indexOf("nft");
        if (n >= 0 && parts[n + 1]) {
          const id = safeDecode(parts[n + 1]).toLowerCase();
          if (isId(id)) return { type: "nft", id, text: slugText(id) };
        }
      }
      if (host === "geckoterminal.com" && parts.length >= 3 && KNOWN_NETWORKS.includes(parts[0]) && isAddress(parts[2])) {
        const addr = EVM_RE.test(parts[2]) ? parts[2].toLowerCase() : parts[2];
        if (parts[1] === "pools") return { type: "gt_pool", network: parts[0], pool: addr };
        if (parts[1] === "tokens") return { type: "gt_token", network: parts[0], address: addr };
      }
      // NFT marketplaces: the collection slug is usually close to the CoinGecko name.
      if (host === "opensea.io" && parts[0] === "collection" && parts[1]) return { type: "nft", id: null, text: slugText(safeDecode(parts[1])) };
      if (host === "magiceden.io" || host === "magiceden.us") {
        const slug = parts[0] === "marketplace" ? parts[1] : parts[0] === "collections" ? parts[parts.length - 1] : null;
        if (slug && !isAddress(slug)) return { type: "nft", id: null, text: slugText(safeDecode(slug)) };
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

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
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

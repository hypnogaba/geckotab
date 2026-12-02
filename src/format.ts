/** Small formatting helpers shared by bot messages and the landing API. */

export function esc(s: string): string {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function short(addr: string): string {
  return addr.length > 12 ? `${addr.slice(0, 4)}..${addr.slice(-4)}` : addr;
}

/** Price with enough digits for meme tokens: $0.00001234, $1.23, $59,847. */
export function usd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const a = Math.abs(n);
  if (a >= 1000) return "$" + Math.round(n).toLocaleString("en-US");
  if (a >= 1) return "$" + n.toFixed(2);
  if (a === 0) return "$0";
  const digits = Math.min(12, Math.max(2, -Math.floor(Math.log10(a)) + 3));
  return "$" + n.toFixed(digits);
}

/** Compact money for big numbers: $1.2M, $48.2K. */
export function usdCompact(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const a = Math.abs(n);
  if (a >= 1e12) return `$${(n / 1e12).toFixed(1)}T`;
  if (a >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${n.toFixed(0)}`;
}

/** Signed percent with a real minus sign: +10.4%, −9.87%. */
export function pct(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const s = Math.abs(n).toFixed(Math.abs(n) >= 10 ? 1 : 2);
  return (n > 0 ? "+" : n < 0 ? "−" : "") + s + "%";
}

/** Token amount: 4,825 / 1.234 / 0.000008069. */
export function amount(n: number): string {
  const a = Math.abs(n);
  if (a >= 1000) return n.toLocaleString("en-US", { maximumFractionDigits: 0 });
  if (a >= 1) return n.toLocaleString("en-US", { maximumFractionDigits: 3 });
  if (a === 0) return "0";
  return String(Number(n.toPrecision(4)));
}

/** A number typed by a person: "$1,234.5", "0,5", "1 200". A lone comma with 1 to 8 digits after it is a decimal comma. */
export function parseTyped(text: string): number | null {
  let s = text.trim().replace(/[$\s]/g, "");
  if (/^\d*,\d{1,8}$/.test(s) && !/^\d{1,3},\d{3}$/.test(s)) s = s.replace(",", ".");
  else s = s.replace(/,/g, "");
  if (!/^\d*\.?\d+$/.test(s)) return null;
  return num(s);
}

export function num(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export const EXPLORER: Record<string, { tx: string; addr: string }> = {
  solana: { tx: "https://solscan.io/tx/", addr: "https://solscan.io/account/" },
  eth: { tx: "https://etherscan.io/tx/", addr: "https://etherscan.io/address/" },
  base: { tx: "https://basescan.org/tx/", addr: "https://basescan.org/address/" },
  bsc: { tx: "https://bscscan.com/tx/", addr: "https://bscscan.com/address/" },
  polygon_pos: { tx: "https://polygonscan.com/tx/", addr: "https://polygonscan.com/address/" },
  arbitrum: { tx: "https://arbiscan.io/tx/", addr: "https://arbiscan.io/address/" },
  optimism: { tx: "https://optimistic.etherscan.io/tx/", addr: "https://optimistic.etherscan.io/address/" },
  avax: { tx: "https://snowtrace.io/tx/", addr: "https://snowtrace.io/address/" },
};

export const NETWORK_NAME: Record<string, string> = {
  solana: "Solana",
  eth: "Ethereum",
  base: "Base",
  bsc: "BNB Chain",
  polygon_pos: "Polygon",
  arbitrum: "Arbitrum",
  optimism: "Optimism",
  avax: "Avalanche",
};

export function gtLink(network: string, addr: string, kind: "tokens" | "pools" = "tokens"): string {
  return `https://www.geckoterminal.com/${network}/${kind}/${addr}`;
}

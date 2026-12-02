/**
 * Solana Pay transfer requests for Premium. The user pays USDC to the owner's wallet;
 * a random reference key in the transaction lets us find it and verify the amount.
 */

const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function base58(bytes: Uint8Array): string {
  let n = 0n;
  for (const b of bytes) n = n * 256n + BigInt(b);
  let out = "";
  while (n > 0n) {
    out = ALPHABET[Number(n % 58n)] + out;
    n /= 58n;
  }
  for (const b of bytes) {
    if (b !== 0) break;
    out = "1" + out;
  }
  return out;
}

/** 32 random bytes as a base58 public key: valid as a Solana Pay reference. */
export function newReference(): string {
  return base58(crypto.getRandomValues(new Uint8Array(32)));
}

export function buildPayUrl(p: { recipient: string; amount: string; splToken: string; reference: string; label: string; message: string }): string {
  const q = new URLSearchParams({ amount: p.amount, "spl-token": p.splToken, reference: p.reference, label: p.label, message: p.message });
  return `solana:${p.recipient}?${q.toString()}`;
}

/** USDC has 6 decimals. "7" -> 7000000n, "0.1" -> 100000n. */
export function toRaw(amount: string, decimals = 6): bigint {
  const [i, f = ""] = amount.split(".");
  return BigInt(i || "0") * 10n ** BigInt(decimals) + BigInt((f + "0".repeat(decimals)).slice(0, decimals) || "0");
}

interface TokenBalance {
  accountIndex: number;
  mint: string;
  owner?: string;
  uiTokenAmount: { amount: string };
}

export interface ParsedTx {
  meta: { err: unknown; preTokenBalances?: TokenBalance[]; postTokenBalances?: TokenBalance[] } | null;
}

/** Did this transaction move at least `amount` of `mint` into `recipient`'s token account? */
export function paidEnough(tx: ParsedTx | null, recipient: string, mint: string, amount: string): boolean {
  if (!tx?.meta || tx.meta.err) return false;
  const pre = tx.meta.preTokenBalances ?? [];
  for (const post of tx.meta.postTokenBalances ?? []) {
    if (post.mint !== mint || post.owner !== recipient) continue;
    const before = pre.find((b) => b.accountIndex === post.accountIndex);
    const diff = BigInt(post.uiTokenAmount.amount) - BigInt(before?.uiTokenAmount.amount ?? "0");
    if (diff >= toRaw(amount)) return true;
  }
  return false;
}

export async function rpc<T>(url: string, method: string, params: unknown[]): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      signal: AbortSignal.timeout(10_000),
    });
    const j = (await res.json()) as { result?: T };
    return j.result ?? null;
  } catch {
    return null;
  }
}

/** Find a confirmed transaction that references `reference` and pays enough. Returns its signature. */
export async function verifyPayment(
  rpcUrl: string,
  p: { reference: string; recipient: string; mint: string; amount: string },
): Promise<string | null> {
  const sigs = await rpc<{ signature: string; err: unknown }[]>(rpcUrl, "getSignaturesForAddress", [
    p.reference,
    { limit: 50, commitment: "confirmed" },
  ]);
  for (const s of sigs ?? []) {
    if (s.err) continue;
    const tx = await rpc<ParsedTx>(rpcUrl, "getTransaction", [
      s.signature,
      { commitment: "confirmed", maxSupportedTransactionVersion: 0, encoding: "json" },
    ]);
    if (paidEnough(tx, p.recipient, p.mint, p.amount)) return s.signature;
  }
  return null;
}

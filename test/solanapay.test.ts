import { describe, expect, it } from "vitest";
import { base58, buildPayUrl, newReference, paidEnough, toRaw, type ParsedTx } from "../src/pay/solanapay";
import { isSolanaAddress } from "../src/detect";

const USDC = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";
const ME = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

function tx(pre: string, post: string, opts: { mint?: string; owner?: string; err?: unknown } = {}): ParsedTx {
  const mint = opts.mint ?? USDC;
  const owner = opts.owner ?? ME;
  return {
    meta: {
      err: opts.err ?? null,
      preTokenBalances: [{ accountIndex: 2, mint, owner, uiTokenAmount: { amount: pre } }],
      postTokenBalances: [{ accountIndex: 2, mint, owner, uiTokenAmount: { amount: post } }],
    },
  };
}

describe("solana pay", () => {
  it("base58 of known bytes", () => {
    expect(base58(new Uint8Array([0, 0, 1]))).toBe("112");
    expect(base58(new Uint8Array(32))).toBe("1".repeat(32));
  });
  it("reference is a valid address", () => expect(isSolanaAddress(newReference())).toBe(true));
  it("raw amounts", () => {
    expect(toRaw("7")).toBe(7_000_000n);
    expect(toRaw("0.1")).toBe(100_000n);
    expect(toRaw("7.0000009")).toBe(7_000_000n);
  });
  it("pay url", () =>
    expect(buildPayUrl({ recipient: ME, amount: "7", splToken: USDC, reference: "R", label: "GeckoTab", message: "Premium 30 days" })).toBe(
      `solana:${ME}?amount=7&spl-token=${USDC}&reference=R&label=GeckoTab&message=Premium+30+days`,
    ));
  it("exact amount pays", () => expect(paidEnough(tx("1000000", "8000000"), ME, USDC, "7")).toBe(true));
  it("new token account (no pre balance) pays", () => {
    const t = tx("0", "7000000");
    t.meta!.preTokenBalances = [];
    expect(paidEnough(t, ME, USDC, "7")).toBe(true);
  });
  it("less does not pay", () => expect(paidEnough(tx("0", "6999999"), ME, USDC, "7")).toBe(false));
  it("other mint does not pay", () => expect(paidEnough(tx("0", "7000000", { mint: "So11111111111111111111111111111111111111112" }), ME, USDC, "7")).toBe(false));
  it("other recipient does not pay", () => expect(paidEnough(tx("0", "7000000", { owner: "someoneelse" }), ME, USDC, "7")).toBe(false));
  it("failed transaction does not pay", () => expect(paidEnough(tx("0", "7000000", { err: { x: 1 } }), ME, USDC, "7")).toBe(false));
  it("missing tx", () => expect(paidEnough(null, ME, USDC, "7")).toBe(false));
});

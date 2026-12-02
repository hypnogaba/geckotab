import { describe, expect, it } from "vitest";
import { detect, pickCoin } from "../src/detect";

const BONK = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263";

describe("detect", () => {
  it("solana address", () => expect(detect(BONK)).toEqual({ type: "solana", address: BONK }));
  it("trims spaces", () => expect(detect(`  ${BONK}\n`)).toEqual({ type: "solana", address: BONK }));
  it("evm address lowercased", () =>
    expect(detect("0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48")).toEqual({
      type: "evm",
      address: "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
    }));
  it("coingecko coin url", () =>
    expect(detect("https://www.coingecko.com/en/coins/bonk")).toEqual({ type: "cg_coin", id: "bonk" }));
  it("geckoterminal pool url", () =>
    expect(detect("https://www.geckoterminal.com/solana/pools/58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2")).toEqual({
      type: "gt_pool",
      network: "solana",
      pool: "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2",
    }));
  it("address inside another link", () =>
    expect(detect(`https://pump.fun/coin/${BONK}`)).toEqual({ type: "solana", address: BONK }));
  it("ticker", () => expect(detect("  sol ")).toEqual({ type: "query", text: "sol" }));
  it("$ticker", () => expect(detect("$WIF")).toEqual({ type: "query", text: "WIF" }));
  it("short hex is a query", () => expect(detect("0x123")).toEqual({ type: "query", text: "0x123" }));
  it("empty", () => expect(detect("   ")).toEqual({ type: "empty" }));
  it("base58 excludes 0 O I l", () => expect(detect("0OIl" + BONK.slice(4)).type).not.toBe("solana"));
});

describe("pickCoin", () => {
  const c = (symbol: string, name: string) => ({ symbol, name });
  it("takes a single result", () => {
    expect(pickCoin("x", [c("X", "Ex")])?.name).toBe("Ex");
  });
  it("takes the top result when it is the only exact ticker", () => {
    expect(pickCoin("sol", [c("SOL", "Solana"), c("SOLO", "Sologenic")])?.name).toBe("Solana");
    expect(pickCoin("$sol", [c("SOL", "Solana"), c("SOLO", "Sologenic")])?.name).toBe("Solana");
  });
  it("takes the top result when its name matches", () => {
    expect(pickCoin("bonk", [c("BONK", "Bonk"), c("BONK", "Bonk Inu")])?.name).toBe("Bonk");
  });
  it("asks when the ticker is shared", () => {
    expect(pickCoin("pepe", [c("PEPE", "Pepe Coin"), c("PEPE", "Pepe (SOL)")])).toBeNull();
  });
  it("asks when the top result does not match", () => {
    expect(pickCoin("cat", [c("POPCAT", "Popcat"), c("CAT", "Simon's Cat")])).toBeNull();
  });
  it("returns null for no results", () => {
    expect(pickCoin("zz", [])).toBeNull();
  });
});

describe("detect: hostile and NFT links", () => {
  it("coin id with an encoded slash is not a coin", () =>
    expect(detect("https://www.coingecko.com/en/coins/x%2F..%2F..%2Fkey").type).toBe("query"));
  it("unknown network in a GeckoTerminal link is not a token", () =>
    expect(detect(`https://www.geckoterminal.com/evil/tokens/${BONK}`).type).not.toBe("gt_token"));
  it("bad address in a GeckoTerminal link is not a token", () =>
    expect(detect("https://www.geckoterminal.com/solana/tokens/..%2Fcoins").type).toBe("query"));
  it("coingecko nft link", () =>
    expect(detect("https://www.coingecko.com/en/nft/pudgy-penguins")).toEqual({ type: "nft", id: "pudgy-penguins", text: "pudgy penguins" }));
  it("opensea collection link", () =>
    expect(detect("https://opensea.io/collection/pudgypenguins")).toEqual({ type: "nft", id: null, text: "pudgypenguins" }));
  it("magic eden link", () =>
    expect(detect("https://magiceden.io/marketplace/mad_lads")).toEqual({ type: "nft", id: null, text: "mad lads" }));
});

import { describe, expect, it } from "vitest";
import type { Item } from "../src/portfolio";
import { digestText, moveText, portfolioText } from "../src/tg/portfolio-views";

const items: Item[] = [
  { source: "wallet", network: "solana", asset: "So11", symbol: "SOL", amount: 10, price: 150, change24h: 5 },
  { source: "manual", network: "cg", asset: "bitcoin", symbol: "BTC", amount: 0.1, price: 60_000, change24h: -2, avgPrice: 40_000 },
  { source: "nft", network: "nft", asset: "pudgy-penguins", symbol: "Pudgy <Penguins>", amount: 1, price: 3_500, change24h: -3.7 },
  { source: "manual", network: "cg", asset: "newcoin", symbol: "NEW", amount: 5, price: null, change24h: null },
];

describe("portfolio views", () => {
  it("card has total, P&L, blocks and escapes names", () => {
    const s = portfolioText("en", items);
    expect(s).toContain("$11,000"); // 1500 + 6000 + 3500
    expect(s).toContain("P&L +$2,000 (+50.0%)");
    expect(s).toContain("Wallets");
    expect(s).toContain("Pudgy &lt;Penguins&gt; ×1");
    expect(s).toContain("No price yet: NEW");
    expect(s).not.toContain("—");
  });
  it("empty card explains how to start", () => expect(portfolioText("uk", [])).toContain("Портфель порожній"));
  it("summary lists movers", () => {
    const s = digestText("en", items);
    expect(s).toContain("Up 24h: SOL +5.00%");
    expect(s).toContain("Down 24h: Pudgy &lt;Penguins&gt; −3.70%, BTC −2.00%");
  });
  it("move alert says up or down without a double sign", () => {
    expect(moveText("en", items, 6.1)).toContain("up 6.10%");
    expect(moveText("en", items, -12.3)).toContain("down 12.3%");
  });
});

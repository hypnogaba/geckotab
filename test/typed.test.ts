import { describe, expect, it } from "vitest";
import { parseTyped } from "../src/format";
import { okLine } from "../src/i18n";

describe("parseTyped", () => {
  it("reads a decimal comma", () => {
    expect(parseTyped("0,5")).toBe(0.5);
    expect(parseTyped("12,50")).toBe(12.5);
    expect(parseTyped("0,00002")).toBe(0.00002);
  });
  it("reads thousands separators and dollar signs", () => {
    expect(parseTyped("$1,234.5")).toBe(1234.5);
    expect(parseTyped("1,234")).toBe(1234);
    expect(parseTyped("1 200")).toBe(1200);
    expect(parseTyped("$0.62")).toBe(0.62);
  });
  it("rejects text", () => {
    expect(parseTyped("hello")).toBeNull();
    expect(parseTyped("1.2.3")).toBeNull();
    expect(parseTyped("")).toBeNull();
  });
});

describe("okLine", () => {
  it("lists only known facts", () => {
    expect(okLine("en", { mint: "no", freeze: "no", top10Pct: 40.57 })).toBe("No mint, no freeze, top 10 hold 40.6%.");
    expect(okLine("en", { mint: null, freeze: null, top10Pct: 22 })).toBe("Top 10 hold 22.0%.");
    expect(okLine("en", { mint: "yes", freeze: null, top10Pct: null })).toBeNull();
  });
});

describe("release 2 parsers", () => {
  it("balances carry amount, price and pool reserve", async () => {
    const { parseBalances } = await import("../src/cg/api");
    const j = (await import("./fixtures/balances.json")).default;
    const b = parseBalances(j).balances[0];
    expect(b.amount).toBeGreaterThan(0);
    expect(b.priceUsd).toBeGreaterThan(0);
    expect(b.reserveUsd).not.toBeNull();
  });
  it("nft collection", async () => {
    const { parseNft } = await import("../src/cg/api");
    const n = parseNft((await import("./fixtures/nft.json")).default)!;
    expect(n).toMatchObject({ id: "pudgy-penguins", name: "Pudgy Penguins", platform: "ethereum", nativeSymbol: "ETH", owners: 4998, supply: 8888 });
    expect(n.floorUsd).toBeGreaterThan(1000);
    expect(n.change24h).toBeCloseTo(-3.734, 2);
  });
  it("nft parser rejects junk", async () => {
    const { parseNft } = await import("../src/cg/api");
    expect(parseNft({ error: "not found" })).toBeNull();
  });
});

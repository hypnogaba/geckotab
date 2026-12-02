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

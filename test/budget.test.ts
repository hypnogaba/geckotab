import { describe, expect, it } from "vitest";
import { budgetForTick } from "../src/cg/budget";

const at = (h: number, m: number) => new Date(Date.UTC(2026, 11, 2, h, m));

describe("budgetForTick", () => {
  it("is 0 when the cap is reached", () => expect(budgetForTick(15000, at(10, 0), 15000)).toBe(0));
  it("spreads the day evenly at midnight", () => expect(budgetForTick(0, at(0, 0), 15000)).toBe(10));
  it("never goes above 60 a minute", () => expect(budgetForTick(14000, at(23, 59), 15000)).toBe(60));
  it("keeps a floor of 3 when calls remain", () => expect(budgetForTick(14990, at(0, 0), 15000)).toBe(3));
  it("never spends more than what is left", () => expect(budgetForTick(14998, at(23, 0), 15000)).toBe(2));
});

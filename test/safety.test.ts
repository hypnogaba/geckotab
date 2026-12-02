import { describe, expect, it } from "vitest";
import { verdict } from "../src/safety";

describe("verdict", () => {
  it("BONK on 2 Dec 2026 is ok", () =>
    expect(
      verdict({ gtScore: 61.9, mint: "no", freeze: "no", top10Pct: 40.6, honeypot: "unknown", liquidityUsd: 5_000_000, poolAgeHours: 9000 }),
    ).toEqual({ level: "ok", reasons: [] }));

  it("live mint authority is danger", () => {
    const v = verdict({ gtScore: 70, mint: "yes", freeze: "no", top10Pct: 20, liquidityUsd: 100_000 });
    expect(v.level).toBe("danger");
    expect(v.reasons).toContain("mint");
  });

  it("nothing known is unknown, never ok", () => expect(verdict({})).toEqual({ level: "unknown", reasons: ["no_data"] }));

  it("concentrated and new is caution with both reasons", () =>
    expect(verdict({ gtScore: 50, mint: "no", freeze: "no", top10Pct: 55, liquidityUsd: 80_000, poolAgeHours: 3 })).toEqual({
      level: "caution",
      reasons: ["top10_high", "new_pool"],
    }));

  it("thin liquidity is danger even with a good score", () =>
    expect(verdict({ gtScore: 90, mint: "no", freeze: "no", top10Pct: 10, liquidityUsd: 4000 }).level).toBe("danger"));

  it("zero liquidity is measured, so it counts", () => expect(verdict({ liquidityUsd: 0, mint: "no" }).level).toBe("danger"));
});

import { describe, expect, it } from "vitest";
import {
  digestDue,
  holdingsSig,
  keepBalance,
  localParts,
  moveEvent,
  pnl,
  stepIndex,
  topMovers,
  valuate,
  type IndexState,
  type Item,
} from "../src/portfolio";

const item = (asset: string, amount: number, price: number | null, change24h: number | null = null, avgPrice: number | null = null): Item => ({
  source: "manual",
  network: "cg",
  asset,
  symbol: asset.toUpperCase(),
  amount,
  price,
  change24h,
  avgPrice,
});

describe("valuate", () => {
  it("sums value and lists unpriced", () => {
    const v = valuate([item("btc", 0.5, 60_000), item("x", 10, null)]);
    expect(v.value).toBe(30_000);
    expect(v.unpriced.map((i) => i.asset)).toEqual(["x"]);
  });
  it("24h change at current holdings", () => {
    // 110 now after +10%, 90 now after -10%: before = 100 + 100 = 200, now 200 → 0%
    const v = valuate([item("a", 1, 110, 10), item("b", 1, 90, -10)]);
    expect(v.change24h).toBeCloseTo(0, 6);
    expect(valuate([item("a", 2, 110, 10)]).change24h).toBeCloseTo(10, 6);
  });
  it("no 24h data gives null", () => expect(valuate([item("a", 1, 5)]).change24h).toBeNull());
  it("empty portfolio", () => expect(valuate([])).toEqual({ value: 0, change24h: null, unpriced: [] }));
});

describe("pnl", () => {
  it("only items with a buy price count", () => {
    const p = pnl([item("btc", 1, 60_000, null, 40_000), item("eth", 1, 3_000)]);
    expect(p).toEqual({ cost: 40_000, value: 60_000, pnl: 20_000, pct: 50 });
  });
  it("null when no buy prices", () => expect(pnl([item("eth", 1, 3_000)])).toBeNull());
  it("loss", () => expect(pnl([item("a", 2, 5, null, 10)])!.pct).toBe(-50));
});

describe("move index", () => {
  const start: IndexState = { idx: 1, ref_idx: 1, nav: null, sig: null };
  it("first step only sets the base", () => {
    const s = stepIndex(start, 1000, "h1");
    expect(s).toEqual({ idx: 1, ref_idx: 1, nav: 1000, sig: "h1" });
    expect(moveEvent(s, 5)).toBeNull();
  });
  it("a price move of 6% fires a 5% alert", () => {
    const s = stepIndex(stepIndex(start, 1000, "h1"), 1060, "h1");
    expect(s.idx).toBeCloseTo(1.06, 9);
    expect(moveEvent(s, 5)!.changePct).toBeCloseTo(6, 6);
  });
  it("a deposit that doubles the value is not a move", () => {
    const s = stepIndex(stepIndex(start, 1000, "h1"), 2000, "h2");
    expect(s.idx).toBe(1);
    expect(s.nav).toBe(2000);
    expect(moveEvent(s, 5)).toBeNull();
  });
  it("after a deposit, price moves count from the new base", () => {
    let s = stepIndex(stepIndex(start, 1000, "h1"), 2000, "h2");
    s = stepIndex(s, 1800, "h2");
    expect(moveEvent(s, 5)!.changePct).toBeCloseTo(-10, 6);
  });
  it("off when pct is null", () => expect(moveEvent({ idx: 2, ref_idx: 1, nav: 1, sig: "x" }, null)).toBeNull());
  it("zero value does not break the index", () => {
    const s = stepIndex(stepIndex(start, 1000, "h1"), 0, "h1");
    expect(s.idx).toBe(1);
    expect(s.nav).toBeNull();
  });
});

describe("holdingsSig", () => {
  it("ignores order and float noise", () => {
    const a = [item("a", 1.0000000001, 1), item("b", 2, 1)];
    const b = [item("b", 2, 5), item("a", 1, 9)];
    expect(holdingsSig(a)).toBe(holdingsSig(b));
  });
  it("changes with the amount", () => expect(holdingsSig([item("a", 1, 1)])).not.toBe(holdingsSig([item("a", 2, 1)])));
  it("a first price is a new holding, not a market move", () => {
    const before = [item("btc", 1, 100), item("new", 10, null)];
    const after = [item("btc", 1, 100), item("new", 10, 50)];
    expect(holdingsSig(before)).not.toBe(holdingsSig(after));
    const s0 = stepIndex({ idx: 1, ref_idx: 1, nav: null, sig: null }, valuate(before).value, holdingsSig(before));
    const s1 = stepIndex(s0, valuate(after).value, holdingsSig(after));
    expect(s1.idx).toBe(1);
    expect(moveEvent(s1, 5)).toBeNull();
  });
});

describe("digest timing", () => {
  const now = Date.parse("2026-12-02T07:05:00Z");
  it("Kyiv (+120) at 09 local is due at 07 UTC", () => {
    expect(localParts(now, 120)).toEqual({ day: "2026-12-02", hour: 9 });
    expect(digestDue(now, 120, 9, null)).toBe(true);
  });
  it("not twice the same local day", () => expect(digestDue(now, 120, 9, "2026-12-02")).toBe(false));
  it("New York (-300) local date is the day before", () => expect(localParts(now, -300)).toEqual({ day: "2026-12-02", hour: 2 }));
  it("west of UTC crosses midnight", () => expect(localParts(Date.parse("2026-12-02T03:00:00Z"), -300).day).toBe("2026-12-01"));
  it("off", () => expect(digestDue(now, 120, null, null)).toBe(false));
  it("late tick still sends within 3 hours, not after", () => {
    expect(digestDue(Date.parse("2026-12-02T09:30:00Z"), 120, 9, "2026-12-01")).toBe(true);
    expect(digestDue(Date.parse("2026-12-02T10:00:00Z"), 120, 9, "2026-12-01")).toBe(false);
    expect(digestDue(Date.parse("2026-12-02T06:59:00Z"), 120, 9, "2026-12-01")).toBe(false);
  });
});

describe("topMovers and keepBalance", () => {
  it("sorts up and down, skips dust", () => {
    const m = topMovers([item("a", 1, 10, 5), item("b", 1, 10, 20), item("c", 1, 10, -3), item("dust", 0.001, 1, 90)]);
    expect(m.up.map((i) => i.asset)).toEqual(["b", "a"]);
    expect(m.down.map((i) => i.asset)).toEqual(["c"]);
  });
  it("drops dust and pool-less spam", () => {
    expect(keepBalance({ valueUsd: 0.5, reserveUsd: 1e6 })).toBe(false);
    expect(keepBalance({ valueUsd: 50, reserveUsd: 500 })).toBe(false);
    expect(keepBalance({ valueUsd: 50, reserveUsd: null })).toBe(true);
    expect(keepBalance({ valueUsd: 50, reserveUsd: 2e6 })).toBe(true);
  });
});

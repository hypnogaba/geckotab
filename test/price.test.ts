import { describe, expect, it } from "vitest";
import { afterEvents, parseRule, priceEvents } from "../src/alerts/price";

describe("priceEvents", () => {
  it("first look only stores the reference", () => expect(priceEvents(null, null, 100, { pct: 10 })).toEqual([]));
  it("up 10.4% with a 10% rule", () => {
    const e = priceEvents(100, 104, 110.4, { pct: 10 });
    expect(e).toHaveLength(1);
    expect(e[0].kind).toBe("up");
  });
  it("down 9.9% with a 10% rule is quiet", () => expect(priceEvents(100, 95, 90.1, { pct: 10 })).toEqual([]));
  it("down 10.1% fires", () => expect(priceEvents(100, 95, 89.9, { pct: 10 })[0].kind).toBe("down"));
  it("crossing above fires once per crossing", () => {
    expect(priceEvents(null, 1.19, 1.21, { above: 1.2 })).toEqual([{ kind: "above", level: 1.2 }]);
    expect(priceEvents(null, 1.21, 1.25, { above: 1.2 })).toEqual([]);
  });
  it("crossing below", () => expect(priceEvents(null, 0.81, 0.79, { below: 0.8 })).toEqual([{ kind: "below", level: 0.8 }]));
  it("zero or bad price is ignored", () => expect(priceEvents(100, 100, 0, { pct: 1 })).toEqual([]));
});

describe("afterEvents", () => {
  it("% alert moves the reference to the new price", () =>
    expect(afterEvents({ pct: 10 }, 100, 111, [{ kind: "up", changePct: 11 }])).toEqual({ rule: { pct: 10 }, ref: 111 }));
  it("level alert is one-shot", () =>
    expect(afterEvents({ pct: 5, above: 1.2 }, 1, 1.21, [{ kind: "above", level: 1.2 }])).toEqual({ rule: { pct: 5 }, ref: 1 }));
  it("first look sets the reference", () => expect(afterEvents({ pct: 5 }, null, 42, [])).toEqual({ rule: { pct: 5 }, ref: 42 }));
});

describe("parseRule", () => {
  it("bad json is an empty rule", () => expect(parseRule("{oops")).toEqual({}));
  it("null", () => expect(parseRule(null)).toEqual({}));
});

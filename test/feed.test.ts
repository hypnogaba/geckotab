import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { freshItems, groupBy, worthShowing } from "../src/alerts/feed";
import { parseTrades, parseTransfers } from "../src/cg/api";

const transfers = parseTransfers(JSON.parse(readFileSync("test/fixtures/transfers.json", "utf8")));
const trades = parseTrades(JSON.parse(readFileSync("test/fixtures/trades.json", "utf8")));

describe("freshItems", () => {
  it("fixture parses", () => {
    expect(transfers.length).toBeGreaterThan(2);
    expect(transfers[0].txHash).toBeTruthy();
    expect(Number.isFinite(transfers[0].amount)).toBe(true);
    expect(trades[0].volumeUsd).toBeGreaterThan(20000);
  });
  it("first look returns nothing and remembers the newest", () =>
    expect(freshItems(transfers, null)).toEqual({ fresh: [], newest: transfers[0].id }));
  it("returns only newer items, oldest first", () => {
    const r = freshItems(transfers, transfers[2].id);
    expect(r.fresh.map((t) => t.id)).toEqual([transfers[1].id, transfers[0].id]);
    expect(r.newest).toBe(transfers[0].id);
  });
  it("nothing new", () => expect(freshItems(transfers, transfers[0].id).fresh).toEqual([]));
  it("last seen fell off the page: take the whole page", () =>
    expect(freshItems(transfers, "gone").fresh).toHaveLength(transfers.length));
  it("empty feed keeps the old marker", () => expect(freshItems([], "x")).toEqual({ fresh: [], newest: "x" }));
});

describe("worthShowing", () => {
  it("dust with a known price is hidden", () => expect(worthShowing("SOL", 0.00007)).toBe(false));
  it("real value is shown", () => expect(worthShowing("SOL", 17)).toBe(true));
  it("unknown price with a normal symbol is shown", () => expect(worthShowing("NEET", null)).toBe(true));
  it("invisible symbol is spam", () => expect(worthShowing("ㅤ", null)).toBe(false));
  it("missing symbol is spam", () => expect(worthShowing("?", null)).toBe(false));
});

describe("groupBy", () => {
  it("groups by tx hash in order", () => {
    const g = groupBy([{ h: "a" }, { h: "b" }, { h: "a" }], (x) => x.h);
    expect(g).toEqual([[{ h: "a" }, { h: "a" }], [{ h: "b" }]]);
  });
});

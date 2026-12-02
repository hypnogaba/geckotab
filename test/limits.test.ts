import { describe, expect, it } from "vitest";
import { countLookup, LOOKUP, type LookupState } from "../src/limits";

const NOW = Date.parse("2026-12-02T10:00:30Z");
const empty: LookupState = { lookup_min: null, lookup_min_n: 0, lookup_day: null, lookup_day_n: 0 };

function run(n: number, start: LookupState, now = NOW) {
  let s = start;
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const r = countLookup(s, "free", now);
    if (r.ok) ok++;
    s = r.next;
  }
  return { ok, s };
}

describe("countLookup", () => {
  it("allows up to the minute limit", () => expect(run(50, empty).ok).toBe(LOOKUP.free.perMin));
  it("a new minute resets the minute counter, not the day", () => {
    const a = run(LOOKUP.free.perMin, empty);
    const r = countLookup(a.s, "free", NOW + 60_000);
    expect(r.ok).toBe(true);
    expect(r.next.lookup_day_n).toBe(LOOKUP.free.perMin + 1);
  });
  it("stops at the day limit", () => {
    const full: LookupState = { lookup_min: null, lookup_min_n: 0, lookup_day: "2026-12-02", lookup_day_n: LOOKUP.free.perDay };
    expect(countLookup(full, "free", NOW).ok).toBe(false);
    expect(countLookup(full, "free", NOW + 86_400_000).ok).toBe(true);
  });
  it("premium has more room", () => {
    const s: LookupState = { lookup_min: Math.floor(NOW / 60_000), lookup_min_n: LOOKUP.free.perMin, lookup_day: null, lookup_day_n: 0 };
    expect(countLookup(s, "free", NOW).ok).toBe(false);
    expect(countLookup(s, "premium", NOW).ok).toBe(true);
  });
});

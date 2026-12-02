import { describe, expect, it } from "vitest";
import { age, DICTS, langOf, t } from "../src/i18n";

describe("i18n", () => {
  it("uk has every en key", () => expect(Object.keys(DICTS.uk).sort()).toEqual(Object.keys(DICTS.en).sort()));
  it("no long dash anywhere", () => {
    for (const d of Object.values(DICTS)) for (const s of Object.values(d)) expect(s).not.toContain("—");
  });
  it("fills variables and keeps unknown ones", () =>
    expect(t("en", "watch_added", { sym: "SOL", rule: "x", price: "$1" })).toBe("✅ Watching <b>SOL</b>: x. Now $1."));
  it("unknown language falls back to en", () => expect(t("fr", "removed")).toBe("Removed."));
  it("language from telegram code", () => {
    expect(langOf("uk")).toBe("uk");
    expect(langOf("en-US")).toBe("en");
    expect(langOf(undefined)).toBe("en");
  });
  it("age", () => {
    const now = Date.parse("2026-12-02T12:00:00Z");
    expect(age("en", "2026-12-02T11:15:00Z", now)).toBe("45 min");
    expect(age("en", "2026-12-01T12:00:00Z", now)).toBe("24 h");
    expect(age("uk", "2026-11-20T12:00:00Z", now)).toBe("12 дн");
    expect(age("en", null, now)).toBe("n/a");
  });
});

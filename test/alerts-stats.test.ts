import { describe, expect, it } from "vitest";
import { tzChoices } from "../src/portfolio";
import { moveText, whenText } from "../src/tg/portfolio-views";
import { statsText, type StatsData } from "../src/tg/stats";
import { pageOf, refHost } from "../src/web/visits";

const now = Date.parse("2026-12-03T09:01:00Z");

describe("move alert base time", () => {
  it("today shows only the time, in the user's zone", () => {
    expect(whenText("en", Date.parse("2026-12-03T06:01:00Z"), now, 60)).toBe("07:01");
  });
  it("another day shows the date", () => {
    expect(whenText("en", Date.parse("2026-12-02T15:46:00Z"), now, 60)).toBe("2 Dec, 16:46");
    expect(whenText("uk", Date.parse("2026-12-02T15:46:00Z"), now, 120)).toBe("2 грудня, 17:46");
  });
  it("the local day decides, not the UTC day", () => {
    // 23:30 UTC on 2 Dec is already 3 Dec 01:30 in UTC+2.
    expect(whenText("en", Date.parse("2026-12-02T23:30:00Z"), now, 120)).toBe("01:30");
  });
  it("another year shows the year", () => {
    expect(whenText("en", Date.parse("2025-12-31T10:00:00Z"), now, 0)).toBe("31 Dec 2025, 10:00");
  });
  it("alert names the base time or falls back", () => {
    expect(moveText("en", [], -5.6, "07:01")).toContain("down 5.60%</b> since 07:01");
    expect(moveText("en", [], 6.1)).toContain("up 6.10%</b> since the last alert");
    expect(moveText("uk", [], -5.6, "2 грудня, 16:46")).toContain("упав на 5.60%</b> з 2 грудня, 16:46");
  });
});

describe("time zone picker", () => {
  const c = tzChoices(now);
  it("one button per local hour, sorted by the clock", () => {
    expect(c).toHaveLength(24);
    expect(c.map((x) => x.label)).toEqual(Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:01`));
  });
  it("each button carries its offset", () => {
    expect(c.find((x) => x.label === "10:01")!.tz).toBe(60);
    expect(c.find((x) => x.label === "09:01")!.tz).toBe(0);
    expect(c.find((x) => x.label === "23:01")!.tz).toBe(-600);
    expect(c.find((x) => x.label === "22:01")!.tz).toBe(13 * 60);
  });
});

const req = (path: string, h: Record<string, string> = {}, method = "GET") =>
  new Request(`https://geckotab.example.dev${path}`, {
    method,
    headers: { "sec-fetch-dest": "document", "user-agent": "Mozilla/5.0 (Macintosh) Safari/605.1.15", ...h },
  });

describe("site visits", () => {
  it("counts page loads of the landing and docs", () => {
    expect(pageOf(req("/"))).toBe("/");
    expect(pageOf(req("/index.html"))).toBeNull(); // redirects to /, counted there
    expect(pageOf(req("/docs"))).toBe("/docs");
  });
  it("skips assets, other methods, previews, bots and prefetch", () => {
    expect(pageOf(req("/app.js"))).toBeNull();
    expect(pageOf(req("/", {}, "HEAD"))).toBeNull();
    expect(pageOf(req("/", { "sec-fetch-dest": "" }))).toBeNull();
    expect(pageOf(req("/", { "user-agent": "TelegramBot (like TwitterBot)" }))).toBeNull();
    expect(pageOf(req("/", { "user-agent": "" }))).toBeNull();
    expect(pageOf(req("/", { "sec-purpose": "prefetch;prerender" }))).toBeNull();
  });
  it("referrer host without www, own site ignored", () => {
    expect(refHost(req("/", { referer: "https://www.x.com/some/post" }))).toBe("x.com");
    expect(refHost(req("/", { referer: "https://geckotab.example.dev/docs" }))).toBeNull();
    expect(refHost(req("/", { referer: "not a url" }))).toBeNull();
    expect(refHost(req("/"))).toBeNull();
  });
});

describe("owner stats", () => {
  const d: StatsData = {
    users: { total: 12, today: 2, d7: 5, d30: 12, tracking: 7, portfolio: 4, paused: 1, premium: 0 },
    usersByDay: [{ day: "2026-12-03", n: 2 }, { day: "2026-12-01", n: 3 }],
    hits: [
      { day: "2026-12-03", kind: "views", key: "", n: 9 },
      { day: "2026-12-03", kind: "visitors", key: "", n: 5 },
      { day: "2026-12-02", kind: "visitors", key: "", n: 4 },
      { day: "2026-12-03", kind: "page", key: "/", n: 8 },
      { day: "2026-12-03", kind: "page", key: "/docs", n: 1 },
      { day: "2026-12-03", kind: "ref", key: "direct", n: 3 },
      { day: "2026-12-02", kind: "ref", key: "x.com", n: 4 },
    ],
    allTime: { views: 9, visitors: 9 },
  };
  const s = statsText(d, now);
  it("users and site lines", () => {
    expect(s).toContain("Bot users: 12</b> · today +2 · 7 days +5 · 30 days +12");
    expect(s).toContain("New by day: 03.12 2 · 02.12 0 · 01.12 3");
    expect(s).toContain("Site today: 5 visitors</b> · 9 views");
    expect(s).toContain("7 days: 9 visitors · 9 views");
    expect(s).toContain("Pages, 7 days: / 8 · /docs 1");
    expect(s).toContain("Sources of new visitors, 7 days: x.com 4 · direct 3");
    expect(s).not.toContain("—");
  });
});

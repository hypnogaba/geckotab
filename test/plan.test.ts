import { describe, expect, it } from "vitest";
import { isPremium, networkAllowed, premiumUntil, tier } from "../src/plan";

const NOW = 1_800_000_000_000;
const DAY = 86_400_000;

describe("plan", () => {
  it("free user", () => expect(isPremium({ plan: "free", premium_until: null }, NOW)).toBe(false));
  it("premium in the future", () => expect(isPremium({ plan: "premium", premium_until: NOW + 1 }, NOW)).toBe(true));
  it("premium expired", () => expect(isPremium({ plan: "premium", premium_until: NOW - 1 }, NOW)).toBe(false));
  it("manual lifetime premium", () => expect(isPremium({ plan: "premium", premium_until: null }, NOW)).toBe(true));
  it("tier", () => expect(tier({ plan: "premium", premium_until: NOW - 1 }, NOW)).toBe("free"));
  it("free sees only solana onchain", () => {
    expect(networkAllowed("free", "solana")).toBe(true);
    expect(networkAllowed("free", "cg")).toBe(true);
    expect(networkAllowed("free", "base")).toBe(false);
    expect(networkAllowed("premium", "base")).toBe(true);
  });
  it("renewal stacks on top of active premium", () => {
    expect(premiumUntil(NOW + 5 * DAY, NOW, 30)).toBe(NOW + 35 * DAY);
    expect(premiumUntil(NOW - DAY, NOW, 30)).toBe(NOW + 30 * DAY);
    expect(premiumUntil(null, NOW, 30)).toBe(NOW + 30 * DAY);
  });
});

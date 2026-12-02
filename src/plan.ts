/** Who is premium and what each tier may do. One source of truth for the whole bot. */

export const EVM_NETWORKS = ["eth", "base", "bsc", "polygon_pos", "arbitrum", "optimism", "avax"] as const;

export const LIMITS = {
  free: {
    wallets: 5,
    assets: 20,
    manual: 20,
    nfts: 3,
    safetyPerDay: 5,
    networks: ["solana"] as readonly string[],
    walletEveryMin: 15,
    priceEveryMin: 5,
    snapEveryMin: 180,
    repriceEveryMin: 15,
    nftEveryMin: 60,
  },
  premium: {
    wallets: 50,
    assets: 200,
    manual: 200,
    nfts: 20,
    safetyPerDay: Number.POSITIVE_INFINITY,
    networks: ["solana", ...EVM_NETWORKS] as readonly string[],
    walletEveryMin: 2,
    priceEveryMin: 1,
    snapEveryMin: 15,
    repriceEveryMin: 5,
    nftEveryMin: 15,
  },
} as const;

export type Tier = keyof typeof LIMITS;

export interface PlanUser {
  plan: string;
  premium_until: number | null;
}

export function isPremium(u: PlanUser, now: number): boolean {
  if (u.plan !== "premium") return false;
  if (u.premium_until === null) return true; // manual lifetime
  return u.premium_until > now;
}

export function tier(u: PlanUser, now: number): Tier {
  return isPremium(u, now) ? "premium" : "free";
}

/** Listed coins (network 'cg') work on every tier; onchain networks depend on the tier. */
export function networkAllowed(t: Tier, network: string): boolean {
  return network === "cg" || LIMITS[t].networks.includes(network);
}

export function premiumUntil(current: number | null, now: number, days: number): number {
  const base = current && current > now ? current : now;
  return base + days * 86_400_000;
}

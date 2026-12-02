/** New pool scout presets. Each preset is one shared megafilter call for all premium users who chose it. */

export type Preset = "careful" | "balanced" | "degen";

export const PRESETS: Record<Preset, Record<string, string | number>> = {
  careful: {
    reserve_in_usd_min: 50_000,
    top_10_holders_percentage_max: 30,
    pool_created_hour_max: 6,
    checks: "no_honeypot,good_gt_score",
  },
  balanced: {
    reserve_in_usd_min: 20_000,
    top_10_holders_percentage_max: 50,
    pool_created_hour_max: 3,
    checks: "no_honeypot",
  },
  degen: {
    reserve_in_usd_min: 5_000,
    pool_created_hour_max: 1,
  },
};

export function isPreset(s: string): s is Preset {
  return s === "careful" || s === "balanced" || s === "degen";
}

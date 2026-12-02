import type { Env } from "../env";
import { recordCall, usedToday } from "./budget";

export interface CgResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
}

type Params = Record<string, string | number | boolean | undefined | null>;

/**
 * One CoinGecko Pro call. Never throws. Retries 429 (longer pause) and 5xx.
 * Every real HTTP attempt is counted in api_usage, and the daily cap is a hard stop.
 */
export async function cg<T = unknown>(env: Env, path: string, params: Params = {}): Promise<CgResult<T>> {
  const cap = Number(env.CG_DAILY_CAP || "15000");
  if ((await usedToday(env.DB)) >= cap) return { ok: false, status: 429, data: null };

  const url = new URL(`${env.CG_BASE}/${path.replace(/^\//, "")}`);
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") url.searchParams.set(k, String(v));

  for (let attempt = 0; attempt < 3; attempt++) {
    let status = 0;
    try {
      await recordCall(env.DB);
      const res = await fetch(url, {
        headers: { "x-cg-pro-api-key": env.CG_API_KEY, accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      status = res.status;
      if (res.ok) return { ok: true, status, data: (await res.json()) as T };
      if (status !== 429 && status < 500) return { ok: false, status, data: null };
    } catch {
      status = 0; // network error or timeout: retry like a 5xx
    }
    await sleep(status === 429 ? 2000 : 500);
  }
  return { ok: false, status: 503, data: null };
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

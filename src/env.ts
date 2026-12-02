export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  CG_BASE: string;
  CG_API_KEY: string;
  CG_DAILY_CAP: string;
  SOLANA_RPC: string;
  USDC_MINT: string;
  PREMIUM_PRICE_USDC: string;
  PREMIUM_DAYS: string;
  MERCHANT_WALLET: string;
  PUBLIC_URL: string;
  BOT_USERNAME: string;
  TG_BOT_TOKEN?: string;
  TG_WEBHOOK_SECRET?: string;
  OWNER_CHAT_ID?: string;
  /** Workers Rate Limiting binding (wrangler.toml [[ratelimits]]). Optional so tests and old configs still run. */
  RL?: RateLimit;
}

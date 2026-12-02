# GeckoTab Release 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Telegram bot that watches wallets, coins and onchain tokens (Solana first, EVM ready) and explains every alert in plain words, with a free tier for everyone and a Premium tier paid in USDC via Solana Pay, plus a landing page with a live "is this token safe?" widget.

**Architecture:** One Cloudflare Worker (TypeScript, no framework) serves the Telegram webhook, a small JSON API for the landing page, and static assets. A cron trigger runs every minute and spends a fixed CoinGecko call budget on the most important checks first (premium before free, stale before fresh, shared targets checked once for all users). State lives in D1. All texts go through one dictionary (en first, uk second). No paid LLM: "why it moved" comes from CoinGecko Coin Insights, safety verdicts are rules.

**Tech Stack:** Cloudflare Workers + D1 + Cron Triggers, TypeScript, Vitest (`@cloudflare/vitest-pool-workers` not needed: pure modules are tested in Node, IO is behind small interfaces), CoinGecko Pro API (Analyst), Telegram Bot API, Solana JSON-RPC (public endpoint) for Solana Pay verification.

---

## 0. Product scope

### Tiers

| Feature | Free | Premium ($7 USDC / 30 days) |
|---|---|---|
| Wallets watched | 5 | 50 |
| Coins and tokens watched | 10 | 100 |
| Networks | Solana | Solana, Ethereum, Base, BNB, Polygon, Arbitrum, Optimism, Avalanche |
| Wallet check interval | ~15 min | ~2 min |
| Price check interval | 5 min | 1 min |
| Price alerts (% move, above, below) | yes | yes |
| "Is it safe?" token check | 5 per day | unlimited |
| Auto safety card when a watched wallet buys a token | no | yes |
| Whale trades on watched tokens (min $ set by user) | no | yes |
| New pool scout with filters (liquidity, holders, no mint/freeze) | no | yes |
| "Why it moved" note (Coin Insights) on price alerts | headline only | full note |
| Weekly wallet PnL digest | no | yes (stretch) |
| Group / channel mode | no | Pro, later |

Every premium-only alert starts with `★ Premium` so people see what they pay for. One source of truth: `src/plan.ts` (`LIMITS`, `isPremium`).

### Out of scope for release 1 (roadmap, say so in README)

Token unlocks, funding rounds, Polymarket, gas price, perps positions on wallets, in-bot trading, webhooks push (needs CoinGecko webhook access), live WebSocket mode (stretch task 14).

### Call budget (CoinGecko Analyst: 500 req/min, 500k/month)

- Daily cap `CG_DAILY_CAP=15000` (450k/month), leaves 50k for development and the landing widget.
- Per cron tick cap = `floor(remaining_today / minutes_left_today)`, min 3, max 60.
- Order inside a tick: 1) batched prices (`simple/price` up to 250 ids, `onchain/simple/.../token_price` up to 100 addresses per network), 2) new pool scout (1 call every 5 min, shared), 3) whale trades (1 call per watched pool, premium, every 3 min), 4) wallets round robin by `next_check_at`.
- Every call increments `api_usage(day)`; at the cap the tick stops and logs once.

---

## 1. File map

```
geckotab/
  wrangler.toml                 Worker, D1 binding DB, cron "* * * * *", assets dir public/
  package.json                  scripts: test, typecheck, deploy (gated), db:migrate
  tsconfig.json
  vitest.config.ts
  migrations/0001_init.sql      all tables
  src/
    index.ts                    fetch router (/tg, /api/check, /api/pay/status, assets) + scheduled()
    env.ts                      Env type
    i18n.ts                     t(lang, key, vars) with en + uk dictionaries
    detect.ts                   classify user input: solana address, evm address, coingecko/geckoterminal URL, ticker
    plan.ts                     LIMITS, isPremium(user, now), canAdd(user, kind, count)
    safety.ts                   verdict(tokenInfo, topPool) -> {level, reasons[]}
    format.ts                   money, pct, short address, escape HTML
    cg/client.ts                cg(env, path, params) with key, timeout, 429/5xx retry, budget increment
    cg/budget.ts                budgetForTick(used, now, cap), recordCall(db, day)
    cg/api.ts                   typed helpers: prices, tokenPrices, tokenInfo, tokenPools, walletTransfers, poolTrades, megafilter, insights, search
    alerts/price.ts             shouldAlert(state, price, rule) pure
    alerts/wallet.ts            newTransfers(transfers, lastSeenId) pure + render
    alerts/whales.ts            bigTrades(trades, minUsd, lastSeenId) pure + render
    alerts/scout.ts             passesFilter(pool, filter) pure + render
    scheduler.ts                runTick(env, now): picks work within budget, calls alerts, sends messages
    db.ts                       small query helpers per table
    tg/api.ts                   send, edit, answerCallback, setMyCommands; never throws
    tg/router.ts                update -> handler (commands, pasted text, callbacks)
    tg/views.ts                 message bodies + inline keyboards
    pay/solanapay.ts            buildPayUrl(), verifyPayment(rpc, reference, recipient, amount)
    web/check.ts                GET /api/check?q= for landing widget, cached 5 min, per-IP limit
  public/
    index.html                  landing: hero + live check widget + features + free vs premium + FAQ
    app.js                      widget logic
    styles.css                  tokens + layout
    og.png, logo.svg, favicon.svg
  test/
    detect.test.ts plan.test.ts safety.test.ts price.test.ts wallet.test.ts
    whales.test.ts scout.test.ts budget.test.ts solanapay.test.ts i18n.test.ts
  scripts/
    set-webhook.sh              sets webhook with secret header, setMyCommands
    live-smoke.ts               hits real CoinGecko with the key: detect, safety, transfers
  design.md                     visual system for landing and bot cards
  README.md                     what it is, run locally, deploy, env, roadmap
  docs/IVAN-TODO.md             what only the owner can do, exact commands
```

## 2. Data model (`migrations/0001_init.sql`)

```sql
CREATE TABLE users (
  id INTEGER PRIMARY KEY,            -- telegram user id
  chat_id INTEGER NOT NULL,
  username TEXT,
  lang TEXT NOT NULL DEFAULT 'en',
  plan TEXT NOT NULL DEFAULT 'free', -- free | premium
  premium_until INTEGER,             -- unix ms, NULL = lifetime manual
  premium_source TEXT,               -- solanapay | manual
  paused INTEGER NOT NULL DEFAULT 0,
  safety_checks_day TEXT,            -- YYYY-MM-DD of counter
  safety_checks_used INTEGER NOT NULL DEFAULT 0,
  ref_by INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE watches (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  kind TEXT NOT NULL,                -- wallet | coin | token
  network TEXT NOT NULL,             -- 'cg' for listed coins, else onchain network id
  target TEXT NOT NULL,              -- coin id or address
  label TEXT,
  rule TEXT NOT NULL DEFAULT '{}',   -- JSON: {pct:10} | {above:1.2} | {below:0.8} | {whaleUsd:5000}
  created_at INTEGER NOT NULL,
  UNIQUE (user_id, kind, network, target)
);
CREATE INDEX watches_target ON watches (kind, network, target);

CREATE TABLE targets (               -- one row per distinct thing we poll, shared by all users
  kind TEXT NOT NULL,
  network TEXT NOT NULL,
  target TEXT NOT NULL,
  last_seen TEXT,                    -- last transfer/trade id or tx hash
  last_price REAL,
  ref_price REAL,                    -- price at last alert, base for % moves
  pool TEXT,                         -- top pool for whale trades
  next_check_at INTEGER NOT NULL DEFAULT 0,
  priority INTEGER NOT NULL DEFAULT 0, -- 1 if any premium watcher
  PRIMARY KEY (kind, network, target)
);

CREATE TABLE sent (                  -- dedupe: never send the same event twice
  user_id INTEGER NOT NULL,
  event TEXT NOT NULL,
  sent_at INTEGER NOT NULL,
  PRIMARY KEY (user_id, event)
);

CREATE TABLE payments (
  reference TEXT PRIMARY KEY,        -- Solana Pay reference pubkey
  user_id INTEGER NOT NULL,
  amount TEXT NOT NULL,              -- USDC, decimal string
  status TEXT NOT NULL DEFAULT 'pending', -- pending | paid | expired
  signature TEXT UNIQUE,
  created_at INTEGER NOT NULL,
  paid_at INTEGER
);

CREATE TABLE scout_filters (
  user_id INTEGER PRIMARY KEY,
  filter TEXT NOT NULL               -- JSON: {minLiq:20000, maxTop10:30, noMint:true, noFreeze:true}
);

CREATE TABLE api_usage (
  day TEXT PRIMARY KEY,
  calls INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE kv (k TEXT PRIMARY KEY, v TEXT NOT NULL); -- scout cursor, cap-notified flags
```

Indexes are minimal on purpose (playbook: writes cost more than reads on D1).

---

## 3. Tasks

Times are Kyiv time for 2 Dec 2026. Commit after every task, author hypnogaba, no co-author trailer.

### Task 1: Scaffold (12:30–13:00)

**Files:** `package.json`, `tsconfig.json`, `wrangler.toml`, `vitest.config.ts`, `src/env.ts`, `src/index.ts`, `migrations/0001_init.sql`, `.gitignore`, `.dev.vars` (gitignored)

- [ ] `git init`, `npm init -y`, `npm i -D wrangler@4 typescript vitest @cloudflare/workers-types`.
- [ ] `wrangler.toml`:

```toml
name = "geckotab"
main = "src/index.ts"
compatibility_date = "2026-11-01"
assets = { directory = "public", binding = "ASSETS" }

[triggers]
crons = ["* * * * *"]

[[d1_databases]]
binding = "DB"
database_name = "geckotab"
database_id = "<filled by wrangler d1 create>"

[vars]
CG_BASE = "https://pro-api.coingecko.com/api/v3"
CG_DAILY_CAP = "15000"
SOLANA_RPC = "https://api.mainnet-beta.solana.com"
USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"
PREMIUM_PRICE_USDC = "7"
PREMIUM_DAYS = "30"
MERCHANT_WALLET = ""   # owner's public Solana address
PUBLIC_URL = ""        # https://geckotab.<sub>.workers.dev
```

Secrets (never in git): `CG_API_KEY`, `TG_BOT_TOKEN`, `TG_WEBHOOK_SECRET`, `OWNER_CHAT_ID`.

- [ ] `npx wrangler d1 create geckotab`, put id in toml, `npx wrangler d1 migrations apply geckotab --local`.
- [ ] `src/index.ts` returns 200 on `/health`, routes `/tg` to router (503 when `TG_WEBHOOK_SECRET` or `TG_BOT_TOKEN` missing, 401 on bad secret header, always 200 after that).
- [ ] `npm run typecheck` passes. Commit `chore: scaffold worker, d1 schema`.

### Task 2: Input detection (13:00–13:15)

**Files:** `src/detect.ts`, `test/detect.test.ts`

Contract:

```ts
export type Detected =
  | { type: "solana"; address: string }            // base58, 32-44 chars
  | { type: "evm"; address: string }               // 0x + 40 hex, lowercased
  | { type: "cg_coin"; id: string }                // coingecko.com/en/coins/<id>
  | { type: "gt_pool"; network: string; pool: string } // geckoterminal.com/<network>/pools/<addr>
  | { type: "query"; text: string }                // ticker or name
  | { type: "empty" };
export function detect(input: string): Detected;
```

- [ ] Tests first: BONK mint -> solana; `0xA0b8...` mixed case -> evm lowercased; `https://www.coingecko.com/en/coins/bonk` -> cg_coin bonk; `https://www.geckoterminal.com/solana/pools/58oQ...` -> gt_pool; `"  sol "` -> query "sol"; `"0x123"` -> query; `""` -> empty; base58 with `0`, `O`, `I`, `l` -> not solana.
- [ ] Implement with regexes `/^[1-9A-HJ-NP-Za-km-z]{32,44}$/` and `/^0x[0-9a-fA-F]{40}$/`, URL parse for the two hosts.
- [ ] Solana address can be wallet or token: resolved in router by `tokenInfo` (200 = token, 404 = treat as wallet). Not in detect (pure).
- [ ] Commit.

### Task 3: CoinGecko client and budget (13:15–13:45)

**Files:** `src/cg/client.ts`, `src/cg/budget.ts`, `src/cg/api.ts`, `test/budget.test.ts`

```ts
// budget.ts
export function budgetForTick(usedToday: number, now: Date, dailyCap: number): number {
  const minutesLeft = Math.max(1, 1440 - (now.getUTCHours() * 60 + now.getUTCMinutes()));
  const left = Math.max(0, dailyCap - usedToday);
  if (left === 0) return 0;
  return Math.min(60, Math.max(3, Math.floor(left / minutesLeft)));
}
```

- [ ] Tests: cap reached -> 0; start of day with 15000 -> 10; last minute with 500 left -> 60 (max); 2 left -> 3 is wrong, so result is `min(left, ...)`: add `Math.min(left, ...)` and the test `left=2 -> 2`.
- [ ] `client.ts`: `cg(env, path, params, {db})` builds URL, header `x-cg-pro-api-key`, 10 s timeout, retry on 429 and 5xx (429 waits 2 s, 5xx 500 ms, max 2 retries), increments `api_usage` once per real HTTP call (`INSERT ... ON CONFLICT(day) DO UPDATE SET calls = calls + 1`). Returns `{ok, status, data}`; never throws.
- [ ] `api.ts` helpers with the paths verified on 2 Dec:
  - `prices(ids[])` -> `simple/price?ids=&vs_currencies=usd&include_24hr_change=true`
  - `tokenPrices(network, addrs[])` -> `onchain/simple/networks/{n}/token_price/{a,b,...}` (max 100)
  - `tokenInfo(network, addr)` -> `onchain/networks/{n}/tokens/{a}/info` (gt_score, mint_authority, freeze_authority, holders.distribution_percentage.top_10, is_honeypot)
  - `tokenPools(network, addr)` -> `onchain/networks/{n}/tokens/{a}/pools` (top pool: reserve_in_usd, pool_created_at, volume)
  - `walletTransfers(network, addr)` -> `onchain/networks/{n}/wallets/{a}/transfers?per_page=20`
  - `poolTrades(network, pool, minUsd)` -> `onchain/networks/{n}/pools/{p}/trades?trade_volume_in_usd_greater_than=`
  - `newPools(filter)` -> `onchain/pools/megafilter?networks=solana&sort=pool_created_at_desc&reserve_in_usd_min=&top_10_holders_percentage_max=&checks=...`
  - `insights(coinId)` -> `insights?coin_id=&per_page=1`
  - `search(q)` -> `search?query=`
- [ ] `scripts/live-smoke.ts` calls each helper once against the real API (BONK, wallet `9WzD...AWWM`, pool `58oQ...Qo2`) and prints status + one field. Run it: all 200.
- [ ] Commit.

### Task 4: Safety verdict (13:45–14:05)

**Files:** `src/safety.ts`, `test/safety.test.ts`

```ts
export type Level = "ok" | "caution" | "danger" | "unknown";
export interface SafetyInput {
  gtScore?: number; mint?: "yes" | "no" | null; freeze?: "yes" | "no" | null;
  top10Pct?: number; honeypot?: "yes" | "no" | "unknown" | null;
  liquidityUsd?: number; poolAgeHours?: number;
}
export function verdict(i: SafetyInput): { level: Level; reasons: string[] }; // reasons are i18n keys
```

Rules (worst wins): honeypot yes -> danger; mint yes -> danger ("can print more"); freeze yes -> danger ("can freeze your tokens"); liquidity < $10k -> danger; top10 > 50% -> caution; pool age < 24 h -> caution; gt_score < 30 -> caution; nothing known -> unknown; else ok. Unknown fields never count as "safe" (playbook: unknown is not zero).

- [ ] Tests: BONK real values from 2 Dec (`gt_score 61.9, mint no, freeze no, top10 40.6, liq big`) -> ok; mint yes -> danger with reason `mint`; all undefined -> unknown; top10 55 + age 3h -> caution with two reasons.
- [ ] Commit.

### Task 5: Plan limits (14:05–14:15)

**Files:** `src/plan.ts`, `test/plan.test.ts`

```ts
export const LIMITS = {
  free:    { wallets: 5,  assets: 10,  safetyPerDay: 5,        networks: ["solana"], walletEveryMin: 15, priceEveryMin: 5 },
  premium: { wallets: 50, assets: 100, safetyPerDay: Infinity, networks: ["solana","eth","base","bsc","polygon_pos","arbitrum","optimism","avax"], walletEveryMin: 2, priceEveryMin: 1 },
} as const;
export function isPremium(u: { plan: string; premium_until: number | null }, now: number): boolean {
  if (u.plan !== "premium") return false;
  if (u.premium_until === null) return true;
  return u.premium_until > now;
}
export const tier = (u, now) => (isPremium(u, now) ? "premium" : "free");
```

- [ ] Tests: free; premium future; premium expired -> false; premium null -> true.
- [ ] Commit.

### Task 6: Telegram layer and i18n (14:15–15:15)

**Files:** `src/tg/api.ts`, `src/tg/router.ts`, `src/tg/views.ts`, `src/i18n.ts`, `src/db.ts`, `test/i18n.test.ts`

- [ ] `api.ts`: `tg(env, method, body)` with try/catch, returns `{ok}`; `send(chatId, html, keyboard?)` uses `parse_mode: "HTML"`, `link_preview_options: {is_disabled: true}`.
- [ ] `i18n.ts`: `t(lang, key, vars)`; en and uk dictionaries; fallback en; test that every en key exists in uk and no string contains U+2014.
- [ ] Commands: `/start` (create user, lang from `from.language_code`, `ref_<id>` payload), `/menu`, `/add`, `/list`, `/check <addr>`, `/premium`, `/scout`, `/pause`, `/resume`, `/help`, `/myid`.
- [ ] Main menu keyboard: `➕ Add` · `📋 My list` · `🛡 Check a token` · `🔭 New pools` (★) · `⭐ Premium` · `⚙️ Settings`.
- [ ] Paste flow (the core UX, no commands needed):
  1. User pastes anything -> `detect`.
  2. solana/evm address -> `tokenInfo`. Token: show **token card** (price, 24h, liquidity, holders, top10%, verdict with reasons) + buttons `🔔 Alert on price` `🐋 Whale trades ★` `👛 It's a wallet`. Not a token: show **wallet card** (total value, top 5 holdings from balances) + button `👁 Watch this wallet`.
  3. cg_coin or query -> `search` -> up to 5 buttons -> coin card + `🔔 Alert`.
- [ ] Alert rule picker: buttons `±5%` `±10%` `±20%` `Price above…` `Price below…` (the last two ask for a number).
- [ ] Limit hit -> message with count and `⭐ Premium` button.
- [ ] Router ignores non-message updates, bot's own messages, edited messages; always returns 200.
- [ ] Commit.

### Task 7: Price alerts (15:15–15:45)

**Files:** `src/alerts/price.ts`, `test/price.test.ts`

```ts
export interface Rule { pct?: number; above?: number; below?: number }
export function priceEvent(refPrice: number | null, price: number, rule: Rule):
  null | { kind: "up" | "down" | "above" | "below"; changePct: number };
```

- [ ] Tests: ref null -> null (first observation only stores ref); +10.4% with pct 10 -> up; -9.9% with pct 10 -> null; above 1.2 crossing from 1.19 to 1.21 -> above, staying at 1.25 next tick -> null (needs `wasAbove` from ref).
- [ ] After an alert `ref_price = price` (same as Drops: next alert is the next 10% from here).
- [ ] Message: `🔻 SOL −10.1% · $66.66` + one line from Coin Insights if any in the last 24 h (`💡 Bithumb listing...`) + `Chart` link to GeckoTerminal/CoinGecko.
- [ ] Commit.

### Task 8: Wallet alerts (15:45–16:30)

**Files:** `src/alerts/wallet.ts`, `test/wallet.test.ts`

- [ ] `newTransfers(list, lastSeenId)` returns items newer than `lastSeenId` in chronological order; first run stores newest id and returns `[]` (no flood of history).
- [ ] Group by `tx_hash` into one message per transaction: `👛 Main wallet · SOL` / `Sent 0.238 SOL (~$17) to ATRs..WNB4` / `Received 17.29 USDT from GF8S..Pqs2` / `Tx` link to Solscan (EVM: chain explorer map).
- [ ] Premium: if a received token is not a stablecoin and not SOL, append safety line `🛡 caution: top 10 hold 55%`.
- [ ] Tests with a real transfers JSON fixture captured from the live API on 2 Dec (save to `test/fixtures/transfers.json`).
- [ ] Commit.

### Task 9: Scheduler (16:30–17:15)

**Files:** `src/scheduler.ts`, `src/index.ts` (scheduled)

- [ ] `runTick(env, now)`:
  1. `budget = budgetForTick(usedToday, now, cap)`; 0 -> notify owner once a day, return.
  2. Prices: coins due (premium every minute, free every 5th minute) in batches; tokens per network in batches of 100. For each target with watchers: compute `priceEvent` per watcher rule, send, upsert `sent`.
  3. Every 5th minute: scout (Task 11).
  4. Every 3rd minute: whale trades for premium token targets (Task 11).
  5. Wallets: `SELECT * FROM targets WHERE kind='wallet' AND next_check_at <= now ORDER BY priority DESC, next_check_at LIMIT remaining`; after a check set `next_check_at = now + interval(priority)`.
- [ ] Sends are capped at 25 per tick per user (Telegram flood limit), rest dropped with a summary line.
- [ ] Run locally: `npx wrangler dev --test-scheduled`, `curl "http://localhost:8787/__scheduled?cron=*+*+*+*+*"`, watch logs.
- [ ] Commit.

### Task 10: Premium via Solana Pay (17:15–18:00)

**Files:** `src/pay/solanapay.ts`, `test/solanapay.test.ts`, `/api/pay/status` in `src/index.ts`

- [ ] `buildPayUrl({recipient, amount, splToken, reference, label, message})` -> `solana:<recipient>?amount=7&spl-token=EPjF...&reference=<ref>&label=GeckoTab&message=Premium%2030%20days`.
- [ ] Reference: fresh ed25519 public key (`crypto.subtle.generateKey({name:"Ed25519"})`, export raw, base58). Stored in `payments` as pending.
- [ ] `/premium` shows price, what you get, a `Pay 7 USDC` button that opens a page `/pay?r=<ref>` with QR + "open in wallet" link (Phantom/Solflare handle `solana:` links), and a `I paid, check` button.
- [ ] `verifyPayment`: `getSignaturesForAddress(reference, {limit: 1})` -> `getTransaction(sig, {maxSupportedTransactionVersion: 0})` -> check `meta.err == null`, post token balance of recipient's USDC account increased by exactly `amount` (compare `preTokenBalances`/`postTokenBalances` by `owner == recipient && mint == USDC`). Signature UNIQUE in `payments` blocks reuse.
- [ ] On success: `plan='premium'`, `premium_until = max(now, premium_until) + 30 days`, `premium_source='solanapay'`, message `★ Premium active until 1 Jan 2027`.
- [ ] Cron also checks pending payments younger than 1 h every minute (so "I paid" is optional).
- [ ] Tests with a recorded `getTransaction` fixture: exact amount ok; less -> fail; other mint -> fail; err set -> fail.
- [ ] Commit.

### Task 11: Premium watchers: whales and scout (18:00–18:40)

**Files:** `src/alerts/whales.ts`, `src/alerts/scout.ts`, tests

- [ ] Whales: target token -> top pool (cached in `targets.pool`), `poolTrades(minUsd = min of watchers' whaleUsd)`, filter per watcher, message `🐋 ★ Premium · BONK buy $48,200 by 7xKX..9fP2` + Solscan link.
- [ ] Scout: one shared megafilter call (`reserve_in_usd_min=10000`, `pool_created_hour_max=1`, sort newest), then `passesFilter(pool, userFilter)` per premium user with a filter; message is a short token card with verdict. Dedupe by pool address in `sent`.
- [ ] `/scout` lets the user pick a preset: `Careful` (liq ≥ $50k, top10 ≤ 30%, no mint, no freeze), `Balanced` (≥ $20k, ≤ 50%), `Degen` (≥ $5k). Free users see a locked sample (the last real match, blurred numbers).
- [ ] Commit.

### Task 12: Design and landing page (18:40–19:40)

**Files:** `design.md`, `public/*`, `src/web/check.ts`

- [ ] Use `impeccable` as the lead design skill. Show Ivan 3 directions on one artifact page (5 min choice), then build the chosen one only.
- [ ] Landing structure: hero with the **live widget** (paste a token address -> real verdict card from `/api/check`), "how it works" in 3 steps with real bot screenshots, free vs premium table, FAQ, dark band with "Open in Telegram".
- [ ] `/api/check?q=`: detect -> tokenInfo + tokenPools -> verdict JSON; cache by address 5 min in a module Map plus Cloudflare cache API; limit 10 requests per IP per minute in memory; counts against the same budget.
- [ ] Tokens in `styles.css` (`:root`, dark scheme, `color-scheme`), system font, one accent. No CoinGecko logo or name in branding; footer line "Data: CoinGecko API" is attribution, not branding.
- [ ] Bot avatar: `logo.svg` exported to 640x640 PNG for BotFather.
- [ ] `better-interface` pass before deploy.
- [ ] Commit.

### Task 13: Ship (19:40–20:40)

- [ ] Gate: `npm test && npm run typecheck && npx wrangler deploy --dry-run` in one `&&` chain.
- [ ] `code-review` skill (high) on the whole diff, fix findings.
- [ ] Secret scan: `git log -p | grep -E "CG-[A-Za-z0-9]{20}|[0-9]{8,10}:[A-Za-z0-9_-]{35}"` returns nothing.
- [ ] `npx wrangler d1 migrations apply geckotab --remote`, `wrangler secret put` x4, `npx wrangler deploy`.
- [ ] `scripts/set-webhook.sh` (setWebhook with `secret_token`, `allowed_updates: ["message","callback_query"]`, setMyCommands en + uk).
- [ ] Live run as a real user: /start, paste BONK, set ±5% alert, add a busy wallet, wait 2 ticks, see alerts; `/check` a fresh pump.fun token; landing widget on phone width.
- [ ] `verification-before-completion`, then `gh repo create hypnogaba/geckotab --public --source . --push`.
- [ ] README: what it is, screenshots, run locally, deploy, env vars, roadmap. No mention of events or contests.
- [ ] Commit, push.

### Task 14 (stretch, only if time): live mode and digest

- [ ] Durable Object `LiveTrades` holding one CoinGecko WebSocket (`OnchainTrade` for premium pools), kept alive by alarms; replaces polling in Task 11 for whales.
- [ ] Weekly PnL digest on Monday 09:00 UTC via `onchain/wallets/{a}/pnl`.
- [ ] Group mode: bot added to a group uses the adder's watches.

## 4. Outside the repo (owner materials)

In `~/Library/CloudStorage/Dropbox/ivan/AI vault/02-Projects/geckotab/files/`: 3-minute demo script, submission text (what, why, which CoinGecko endpoints, what is new), screenshots. Status line in `02-Projects/README.md` after deploy.

## 5. Self-review

- Spec coverage: free/premium (T5, T10), wallets (T8), prices (T7), safety (T4), whales and scout (T11), multichain-ready (T2 detect evm, T5 networks list), Solana Pay (T10), design and landing (T12), publish to repo (T13), what Ivan must do (docs/IVAN-TODO.md). Gap accepted: unlocks, Polymarket, gas are roadmap only.
- Budget: worst case per day = 1440 ticks x cap; cap enforced in `budgetForTick` and in `cg()` (refuses when `api_usage >= CG_DAILY_CAP`).
- Names consistent: `verdict`, `priceEvent`, `newTransfers`, `bigTrades`, `passesFilter`, `budgetForTick`, `isPremium`, `verifyPayment`, `runTick`.

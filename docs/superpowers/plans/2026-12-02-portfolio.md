# GeckoTab release 2 (portfolio) Implementation Plan

> Executed inline in the same session that wrote the spec. Compact form: each task names files, functions and tests; code lives in the repo, not duplicated here. No commits by the agent: the owner commits.

**Goal:** "Your crypto portfolio, in your pocket": portfolio from wallets + manual coins + NFT, portfolio alerts, NFT floors, audit fixes, new landing and /docs.

**Architecture:** Snapshot plus reprice. Wallet balances are snapshotted rarely into `wallet_holdings`; all portfolio assets are repriced in batches into `asset_prices`; pure math in `src/portfolio.ts`; scheduler step `runPortfolio` drives snapshots, reprice, move alerts and the daily summary.

**Tech Stack:** Cloudflare Worker, D1, Workers Rate Limiting binding, TypeScript, vitest, static HTML/CSS/JS.

Spec: `docs/superpowers/specs/2026-12-02-portfolio-design.md`.

---

### Task 1: Security fixes (no new features)
Files: `src/detect.ts`, `src/web/check.ts`, `src/web/pay.ts`, `src/pay/solanapay.ts`, `src/scheduler.ts`, `src/tg/router.ts`, `src/db.ts`, `src/index.ts`, `src/env.ts`, `wrangler.toml`, `public/_headers`, `public/vendor/qrcode.min.js`, new `src/limits.ts`.
- [ ] detect: coin id regex, network allowlist, address regex for gt links (test/detect.test.ts: traversal id → query; unknown network → query).
- [ ] limits.ts: `allowLookup(db, userId, tier, now)` per-user minute/day counters in D1 (`kv` keys `lk:<id>:<minute>`, `ld:<id>:<day>`); budget shares `BOT_SHARE`, `WEB_SHARE` (test/limits.test.ts with a fake db for the pure part `overLimit`).
- [ ] Rate Limiting binding `RL` in wrangler.toml; `/api/check` and `/api/pay/status` use it when present.
- [ ] Headers: `public/_headers`; `secure()` helper in index.ts for worker responses; pay page CSP; self-host QR lib.
- [ ] Payments: reuse open pending link per user; 50 signatures; only UNIQUE error marks used (test/solanapay.test.ts stays green).
- [ ] `/forget` with confirm callback; kv `sym:` timestamp + housekeeping cleanup; esc() on API addresses.
- [ ] Strategy: scout "not checked" line; EVM honeypot unknown → `honeypot_unknown` caution; Token-2022 check `src/token2022.ts` (`riskyExtensions(parsedMint)`), called for Solana tokens in showToken and web check (test/token2022.test.ts).
- [ ] Run `npm test && npm run typecheck`.

### Task 2: Data model
Files: `migrations/0002_portfolio.sql`, `src/db.ts`, `src/plan.ts`.
- [ ] Migration per spec. LIMITS gain `manual`, `nfts`, `snapEveryMin`, `repriceEveryMin`; free assets 20, premium 200.
- [ ] test/plan.test.ts: new limits.

### Task 3: Portfolio math
Files: `src/portfolio.ts`, `test/portfolio.test.ts`.
- [ ] `valuate(items)`, `change24h(items)`, `pnl(manual)`, `holdingsSig(items)`, `stepIndex(state, value, sig)`, `moveEvent(state, pct)`, `digestDue(now, tz, hour, last)`, `localDay(now, tz)`.
- [ ] Tests for every function, including deposit without false alarm and digest across tz.

### Task 4: CoinGecko calls
Files: `src/cg/api.ts`, fixtures `test/fixtures/nft.json`, `test/fixtures/balances.json` (exists; check fields).
- [ ] `parseBalances` adds `amount`, `price`, `reserveUsd`, `coinId`.
- [ ] `nftInfo(env, id)`, `nftByContract(env, platform, addr)`, `parseNft`; `search` returns `nfts` too.
- [ ] Tests in test/typed.test.ts or new test/nft.test.ts.

### Task 5: Scheduler
Files: `src/scheduler.ts`, new `src/alerts/portfolio.ts`.
- [ ] `runPortfolio(tick)`: snapshots due "mine" wallets, reprice due assets, NFT floors, then per user: value, idx step, move alert, digest.
- [ ] Wallet transfer poll sets `snap_at = 0` for "mine" wallets and applies `min_usd`.
- [ ] NFT watch floor alerts through `priceEvents`.

### Task 6: Bot
Files: `src/tg/router.ts`, `src/tg/views.ts`, new `src/tg/portfolio.ts` (portfolio views and flows), `src/i18n.ts`, `scripts/set-webhook.sh`.
- [ ] Menu: Portfolio first. `/portfolio`, `/hold`, `/nft`, `/forget`, `/alerts`.
- [ ] Add coin flow with pending states `amount` and `avg`; NFT card and "I hold N"; wallet card "mine" / "just watch" / min value; portfolio alerts settings (hour, move %, tz).
- [ ] i18n en + uk for all new keys (test/i18n.test.ts checks parity).
- [ ] Commands menu and descriptions in set-webhook.sh.

### Task 7: Website
Files: `public/index.html`, `public/styles.css`, `public/app.js`, new `public/docs.html`, `assets/og-source.html`, `public/og.png`.
- [ ] New hero and sections per spec, docs page, og image.

### Task 8: Verify
- [ ] `npm run check` (tests, typecheck, dry-run deploy).
- [ ] Local: migrations on local D1, `wrangler dev`, `scripts/sim.sh` through portfolio flows.
- [ ] Browser: landing desktop + mobile, /docs, widget.
- [ ] code-review (high) on the diff, fix, verification-before-completion.
- [ ] Owner: commit, `npm run db:migrate`, deploy, re-run set-webhook.sh for the command menu.

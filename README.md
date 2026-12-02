# GeckoTab

**Your crypto portfolio, in your pocket.** GeckoTab is a Telegram bot that keeps your whole portfolio in one total and sends you a message when it moves.

- **Live site:** https://geckotab.hypnogaba.workers.dev
- **Bot:** [@geckotab_bot](https://t.me/geckotab_bot)
- **Docs:** https://geckotab.hypnogaba.workers.dev/docs

How it works:
- Add the Solana wallets you own, the coins you hold on exchanges and your NFT collections.
- Each morning GeckoTab sends a short summary. It also messages you when your portfolio, a token, a wallet or an NFT floor moves.
- Paste any token address or link to get a plain-words safety check before you buy.
- There is nothing to install: no account, no wallet connection, no keys.

Data provided by [CoinGecko API](https://www.coingecko.com/en/api?utm_source=geckotab&utm_medium=referral). GeckoTab is an independent project and is not affiliated with CoinGecko. Facts, not financial advice.

| Landing page | Live token check | Alerts |
|---|---|---|
| ![Landing page with a sample portfolio card](docs/screenshots/landing.png) | ![Live token check widget showing a BONK card](docs/screenshots/token-check.png) | ![Daily summary and move alert examples](docs/screenshots/alerts.png) |

## What it does

### Portfolio
- **One total from three sources.**
  - Wallets you mark as yours (💼 It's my wallet).
  - Coins you type in: `/hold BTC 0.5 @ 60000`. The buy price after `@` is optional.
  - NFT collections, valued as the number you hold times the floor price.
- **24h change and P&L.**
  - The 24h change is for what you hold now.
  - P&L is shown only for coins where you gave an average buy price. Wallet tokens show value and 24h change, never a guessed P&L.
- **Spam filter.** Dust and spam tokens are left out: anything worth under $1, or without a real pool (under $10K in all pools).

### Alerts
- **Daily summary** at the hour you pick, in your time zone: total, 24h change, P&L and the biggest movers.
- **Portfolio move alert** at ±3, 5 or 10%.
  - It follows a price-only index.
  - Your own deposits, sales and edits reset the base, so they never look like a market move.
- **Price alerts** on any coin or token: ±5, 10 or 20%, or a price level. Listed coins get a "why" line from CoinGecko Coin Insights.
- **Wallet alerts:** each transaction in one message, with USD values. You can hide transfers below $100, $1K or $10K for each wallet.
- **NFT floor alerts.**
- **Premium:** whale trades on your tokens, a new Solana pool scout (Careful, Balanced and Degen presets), and a safety line for new tokens that land in a watched wallet.

### Safety check
Every token card ends with a verdict: 🟢 looks fine on the basics, 🟡 be careful, 🔴 high risk, or ⚪️ not enough data. Each reason is one fact you can check:
- mint and freeze authority;
- Token-2022 settings read from the Solana chain: permanent delegate, transfer hook, transfer fee, non-transferable, frozen by default, paused;
- the honeypot flag;
- the top 10 holders' share;
- pool liquidity and age;
- the GeckoTerminal score.

Unknown is never shown as safe.

### Paste anything
Paste any of these into the chat to get a card:
- a token or wallet address;
- a ticker;
- a link from CoinGecko, GeckoTerminal, DEX Screener, pump.fun, OpenSea or Magic Eden.

The landing page has the same check as a live widget, for Solana tokens and listed coins. The bot speaks English and Ukrainian.

## Free and Premium

| | Free | Premium (7 USDC / 30 days) |
|---|---|---|
| Wallets | 5 | 50 |
| Coins added by hand | 20 | 200 |
| NFT collections | 3 | 20 |
| Price alerts | 20 | 200 |
| Daily summary and move alert | yes | yes |
| Wallet balances | every 3 h | every 15 min |
| Portfolio prices | every 15 min | every 5 min |
| Networks | Solana and listed coins | Solana + Ethereum, Base, BNB Chain, Polygon, Arbitrum, Optimism, Avalanche |
| Token checks | 5 a day | unlimited |
| Whale trades and pool scout | no | yes |

## How CoinGecko API is used

CoinGecko data drives every screen. GeckoTab calls 15 Pro API endpoints:

| Feature | Endpoints |
|---|---|
| Portfolio wallets | `onchain/wallets/{address}/balances`: balances, USD value, 24h change, pool reserve (used to drop spam) |
| Wallet transfer alerts | `onchain/networks/{network}/wallets/{address}/transfers` |
| Portfolio and alert pricing | `simple/price` (250 coins per call), `onchain/simple/networks/{network}/token_price` (100 tokens per call) |
| Token card and safety check | `onchain/networks/{network}/tokens/{address}/info` (mint and freeze authority, honeypot, holders, GT score), `.../tokens/{address}/pools`, `onchain/networks/{network}/pools/{pool}` |
| "Why did it move" line | `insights` (Coin Insights) |
| Coins and search | `coins/{id}`, `search` (coins and NFT collections), `onchain/search/pools` (finds an EVM token's network in one call) |
| NFT floors | `nfts/{id}`: floor in USD and native coin, 24h and 7d change, owners, supply |
| Whale trades (Premium) | `onchain/networks/{network}/pools/{pool}/trades` |
| New pool scout (Premium) | `onchain/pools/megafilter` |

How it stays inside the rate limits:
- A cron runs every minute and spends a daily call budget (`CG_DAILY_CAP`), spread evenly across the day.
- Each token, wallet or collection is polled once, however many users watch it.
- Prices are fetched in batches.
- Wallet balances are snapshotted rarely and repriced in bulk.
- User lookups have per-user limits and separate daily pools for the bot and the website, so alerts never starve.

Attribution follows the [attribution guide](https://brand.coingecko.com/resources/attribution-guide):
- Token, coin, wallet, NFT and portfolio cards, and every price, wallet, whale, scout, NFT and portfolio alert, end with a linked "Data provided by CoinGecko" or "On-chain data provided by GeckoTerminal".
- The website shows the same line under the live widget and in the footer.

## How Solana is used

- **Solana Pay for Premium.**
  - `/premium` opens a payment link and QR code with a unique reference key.
  - The Worker finds the USDC transfer on chain through Solana RPC and checks the recipient, the USDC mint and the amount. Then it turns Premium on by itself.
  - There are no accounts, no cards and no custody. Renewals stack.
  - Payments stay off until `MERCHANT_WALLET` is set. Until then the bot and the site say "payments open soon".
- **Solana onchain data.**
  - Token cards read the mint account directly (`getAccountInfo`, jsonParsed).
  - This flags dangerous Token-2022 extensions that price APIs do not show: permanent delegate, transfer hook, transfer fee, non-transferable, frozen by default and paused.
- **Solana first.**
  - Free covers Solana wallets and tokens, plus listed coins.
  - The pool scout watches fresh Solana pools.
  - Links from pump.fun and other Solana tools are understood as they are.

## How it is built

```
Telegram ──webhook──▶ Cloudflare Worker ──▶ D1 (users, watches, targets, holdings, prices, portfolio, payments)
                          │
             cron every minute
                          │
                          ▼
                CoinGecko Pro API (REST)        Solana RPC (payments, Token-2022)
```

- `src/tg/`: bot router, cards, portfolio flows and keyboards. Every callback fits in 64 bytes.
- `src/scheduler.ts`: the minute tick. It runs payments, prices, portfolio snapshots and reprice, NFT floors, the scout, whale trades, wallets, and finally portfolio alerts.
- `src/portfolio.ts`: pure portfolio math (value, P&L, price-only index, digest timing). `src/portfolio-db.ts` handles its storage.
- `src/cg/`: the CoinGecko client, with the daily budget, retries and timeouts.
- `src/safety.ts` and `src/token2022.ts` produce the rule-based verdict.
- `src/limits.ts` holds the per-user and shared lookup limits.
- `src/pay/solanapay.ts` builds Solana Pay links and verifies payments on chain.
- `src/web/`: the public check API (`/api/check`, rate limited and cached), the `/pay` page and the security headers.
- `public/`: the landing page and `/docs` (static HTML, CSS and JS, no build step).

Security:
- The webhook only accepts calls signed with a secret.
- The site sends a strict Content Security Policy and loads no third-party scripts.
- Public endpoints are rate limited.
- `/forget` deletes everything stored about a user.

## Run locally

```bash
npm install
cp .env.example .dev.vars        # wrangler reads .dev.vars; put your CoinGecko key in it
npm run db:migrate:local
npm run dev
```

With `TG_BOT_TOKEN=log`, the bot prints messages to the console instead of calling Telegram. Send fake updates with the simulator:

```bash
scripts/sim.sh text "/start"
scripts/sim.sh text "/hold BTC 0.5 @ 60000"
scripts/sim.sh text "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
curl "http://localhost:8787/__scheduled"   # run one cron tick
```

Tests, type check and a dry-run deploy:

```bash
npm run check
```

## Deploy (Cloudflare)

```bash
npx wrangler d1 create geckotab               # put the id into wrangler.toml
npm run db:migrate
npx wrangler secret put CG_API_KEY
npx wrangler secret put TG_BOT_TOKEN
npx wrangler secret put TG_WEBHOOK_SECRET     # any long random string
npx wrangler secret put OWNER_CHAT_ID         # your Telegram id, /myid in the bot
```

Set `MERCHANT_WALLET`, `PUBLIC_URL` and `BOT_USERNAME` in `wrangler.toml`, then:

```bash
npm run deploy
TG_BOT_TOKEN=... TG_WEBHOOK_SECRET=... PUBLIC_URL=https://... scripts/set-webhook.sh
```

The webhook refuses requests without the secret header. It returns 503 until the token and the secret are set.

## Not built yet

- Portfolio import from a CSV file, including a CoinGecko portfolio export
- Weekly wallet P&L digest
- Live mode over the CoinGecko WebSocket stream (seconds instead of minutes)
- Group chats and channels
- Buy and sell labels on wallet swaps, and token unlock alerts

## Credits

- Market, onchain and NFT data: [CoinGecko API](https://www.coingecko.com/en/api?utm_source=geckotab&utm_medium=referral).
- Fonts: Geist and Geist Mono by Vercel, SIL Open Font License.
- QR codes on the pay page: qrcode-generator by Kazuhiko Arase (MIT), self-hosted.

## License

MIT

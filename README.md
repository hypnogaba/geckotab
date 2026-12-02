# GeckoTab

A Telegram bot that watches wallets, coins and onchain tokens and explains every alert in plain words.

Paste anything into the chat (a token or wallet address, a pump.fun or GeckoTerminal link, a ticker like `$WIF`) and GeckoTab answers with a card: price, liquidity, holders and a safety verdict with its reasons. One tap turns the card into alerts.

Solana first. EVM networks (Ethereum, Base, BNB Chain, Polygon, Arbitrum, Optimism, Avalanche) are in Premium.

Data: [CoinGecko API](https://www.coingecko.com/en/api). Independent project, not affiliated with CoinGecko. Facts, not financial advice.

## What it does

- **Token check.** Mint authority, freeze authority, honeypot flag, top 10 holder share, pool liquidity, pool age and GeckoTerminal score become one verdict: looks fine, be careful, high risk, or not enough data. Missing data is never shown as safe.
- **Price alerts.** A move of 5, 10 or 20 percent, or a price level above or below. Listed coins get a "why" line from CoinGecko Coin Insights when one exists.
- **Wallet alerts.** Every transfer in or out, grouped per transaction, with USD values. Dust and spam tokens are filtered out. Premium adds a safety line for new tokens that land in a watched wallet.
- **Whale trades** (Premium). Trades on your tokens above a size you pick.
- **New pool scout** (Premium). Fresh Solana pools filtered by three presets: Careful, Balanced, Degen.
- **Landing page** with a live token check on a split-flap board, and a Solana Pay checkout page.
- English and Ukrainian in the bot.

## Plans

| | Free | Premium (7 USDC / 30 days) |
|---|---|---|
| Wallets | 5 | 50 |
| Coins and tokens | 10 | 100 |
| Networks | Solana and listed coins | Solana plus 7 EVM networks |
| Wallet checks | about every 15 min | about every 2 min |
| Price checks | every 5 min | every minute |
| Token checks | 5 a day | unlimited |
| Whale trades, pool scout, new token safety | no | yes |

Payment is USDC on Solana through Solana Pay: a QR code or wallet link with a unique reference key. The Worker finds the transfer on chain, checks recipient, mint and amount, and turns Premium on. No accounts, no cards. Renewals stack. Payments stay off until `MERCHANT_WALLET` is set; until then the bot and the site say "payments open soon".

## How it works

```
Telegram ──webhook──▶ Cloudflare Worker ──▶ D1 (users, watches, targets, sent, payments)
                          │
             cron every minute
                          │
                          ▼
                CoinGecko Pro API (REST)        Solana RPC (payment check)
```

- `src/tg/` bot router, cards and keyboards. Every callback fits in 64 bytes.
- `src/scheduler.ts` the minute tick: payments, prices, scout, whales, wallets. Each target is polled once no matter how many people watch it.
- `src/cg/` CoinGecko client with a daily call budget spread across the day (`CG_DAILY_CAP`), retries and timeouts.
- `src/safety.ts` the rule based verdict. `src/alerts/` price rules, feed diffing, scout presets.
- `src/pay/solanapay.ts` Solana Pay links and on chain verification.
- `src/web/` the public check API (`/api/check`, rate limited and cached) and the `/pay` page.
- `public/` the landing page (static HTML, CSS and JS, no build step).

## Run locally

```bash
npm install
cp .dev.vars.example .dev.vars   # then put your CoinGecko key in it
npm run db:migrate:local
npm run dev
```

With `TG_BOT_TOKEN=log` the bot prints messages to the console instead of calling Telegram. Send fake updates with the simulator:

```bash
scripts/sim.sh text "/start"
scripts/sim.sh text "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"
curl "http://localhost:8787/__scheduled"   # run one cron tick
```

Tests and type check:

```bash
npm test
npm run typecheck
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

The webhook refuses requests without the secret header, and returns 503 until the token and secret are set.

## Roadmap

Not built yet:

- Live mode over the CoinGecko WebSocket stream (seconds instead of minutes)
- Weekly profit and loss digest per wallet
- Group chats
- Token unlock, gas and perps position alerts

## Credits

- Market and onchain data: CoinGecko API.
- Fonts: Barlow and Barlow Condensed by Jeremy Tribby, SIL Open Font License.
- QR codes on the pay page: qrcode-generator by Kazuhiko Arase (MIT), from cdnjs.

## License

MIT

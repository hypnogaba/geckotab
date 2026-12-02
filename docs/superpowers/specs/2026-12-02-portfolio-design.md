# GeckoTab release 2: portfolio in your pocket

Approved by the owner on 2 Dec 2026. Repositions GeckoTab from "check a token before you buy" to "your crypto portfolio, in your pocket", adds the portfolio features, fixes the audit findings and redoes the landing page.

## Positioning

- Headline: **Your crypto portfolio, in your pocket.**
- Promise: add your wallets and the coins you hold anywhere, see the total, get a Telegram message when it moves and why. Any token can also be watched, and every token gets a plain-words safety check.
- The token safety check stays, as one feature, not the headline.
- Honest limits stay: near real time, CoinGecko data, facts not advice.

## Scope

In:
1. Portfolio: wallets marked "mine", manual coins and tokens (amount, optional average buy price), NFT collections held (count, valued at floor).
2. Portfolio alerts: daily summary at a chosen local hour, and a move alert when the whole portfolio moves ±3, 5 or 10% from price changes only.
3. NFT collections: card, floor alerts (±%, above, below), "I hold N".
4. Wallet alerts: minimum transfer value filter per wallet.
5. All audit fixes (see the audit report, items 1-12) and the strategy fixes: "not checked" line in scout, `honeypot: unknown` on EVM is caution, Token-2022 extension check via Solana RPC.
6. Landing redesign, new `/docs` page, bot texts en/uk, command menu, BotFather descriptions.

Out (later): CSV import (including a CoinGecko portfolio export, if CoinGecko offers one), group and channel mode, swap buy/sell labels, Polymarket, unlocks, trading, auto-detect of NFTs in wallets (no data in our plan).

## Data facts (checked on the live API, 2 Dec 2026)

- `onchain/wallets/{addr}/balances` returns up to 50 items, each with `balance`, `price_usd`, `value_usd`, `h24_price_change_percentage`, `total_reserve_in_usd`, `coingecko_coin_id`. One call covers several networks.
- `nfts/{id}` returns `floor_price.usd`, `floor_price_in_usd_24h_percentage_change`, `number_of_unique_addresses`, `native_currency`. `nfts/{platform}/contract/{addr}` works too. `search` returns an `nfts` list.
- No NFT holdings per wallet and no cost basis anywhere in the API.

## Approach: snapshot plus reprice

- **Wallet snapshot:** one balances call per "mine" wallet, every 3 h (free) or 15 min (premium), and right after the transfer poll sees a new transfer. Items under $1 or with pool reserve under $10k are dropped (spam and dust). At most 30 items per wallet.
- **Reprice:** distinct assets across all portfolios are priced in batches (coins 250 per call, tokens 100 per call per network) every 15 min, or every 5 min when any premium portfolio holds the asset. NFT floors cost one call per collection, every 60 min free, 15 min premium.
- Cost grows with distinct assets, not with users. Rejected: calling balances on every view (burns the budget) and on-demand only (no move alerts).

## Data model (migration 0002)

- `watches.mine INTEGER NOT NULL DEFAULT 0`: wallet is part of the user's portfolio. Wallet card offers "Add to my portfolio" (mine = 1) and "Just watch" (mine = 0).
- `watches.min_usd REAL`: per-wallet minimum transfer value (default 1).
- `targets.snap_at INTEGER NOT NULL DEFAULT 0`: next wallet snapshot time.
- `wallet_holdings (network, wallet, asset, symbol, amount, price, change24h, PRIMARY KEY (network, wallet, asset))`: shared by everyone who has that wallet as "mine". Replaced on each snapshot.
- `manual_holdings (id, user_id, kind coin|token|nft, network, asset, symbol, amount, avg_price NULL, created_at, UNIQUE (user_id, kind, network, asset))`. For NFTs: network `nft`, asset = CoinGecko NFT id, amount = count.
- `asset_prices (network, asset, price, change24h, at, PRIMARY KEY (network, asset))`. Network `cg` for listed coins, onchain network id for tokens, `nft` for collections (floor in USD).
- `portfolio (user_id PK, tz INTEGER minutes, digest_hour INTEGER NULL, move_pct REAL NULL, idx REAL, ref_idx REAL, nav REAL, sig TEXT, last_digest TEXT)`.
- NFT watches reuse `watches`/`targets` with kind `nft`, network `nft`.

## Portfolio math (pure module `src/portfolio.ts`)

- Value = Σ amount × price over wallet and manual holdings. Assets with no price count as 0 and are listed as "no price".
- 24h change: value 24h ago = Σ value_i / (1 + change24h_i / 100).
- P&L only for manual holdings with `avg_price`: (price − avg) × amount, total and % of cost. Wallet holdings show no P&L, and the card says why.
- **Move alert without false alarms from deposits:** a price index `idx` starts at 1. Each evaluation computes `sig`, a hash of (asset, amount) pairs. If `sig` is unchanged, `idx *= value / nav`. If it changed (deposit, withdrawal, edit), `idx` stays and only `nav` is reset to the new value. This drops at most one interval of price move. Alert when |idx / ref_idx − 1| ≥ move_pct, then `ref_idx = idx`.
- Daily summary when local hour (UTC + tz) = digest_hour and `last_digest` ≠ local date. Defaults: digest 09:00, move 5%, tz +120 for `uk`, 0 otherwise. Both can be switched off.

## Bot

- Menu gets **💼 Portfolio** first. `/portfolio` shows total, 24h, P&L, then three blocks: wallets, manual, NFT, with buttons: Add coin, Add NFT, My wallets, Alerts (summary hour, move %, timezone).
- Add coin flow: paste coin or address → "How many?" → "Average buy price? (Skip)". Shortcut: `/hold BTC 0.5 @ 60000`, `/hold BTC 0` removes.
- NFT: `/nft <name or link>` and links from coingecko.com/en/nft, opensea.io/collection, magiceden. Card: floor USD and native, 24h, 7d, owners, buttons: Floor alert, I hold N.
- `/forget` deletes all of the user's rows after a confirm button.
- Wallet card: two buttons as above, plus "Min value" picker ($1, $100, $1k, $10k).

## Limits

| | Free | Premium |
|---|---|---|
| Wallets (watched + mine) | 5 | 50 |
| Watched coins and tokens | 20 | 200 |
| Manual holdings | 20 | 200 |
| NFT collections | 3 | 20 |
| Wallet snapshot | 3 h | 15 min |
| Portfolio reprice and move check | 15 min | 5 min |
| Summary and move alert | yes | yes |
| EVM networks, whales, scout | no | yes |

`CG_DAILY_CAP` goes to 16000 (500k per month). Tick order: payments, prices, portfolio (snapshots, reprice, alerts), NFT floors, scout, whales, wallet transfers.

## Security (from the audit)

1. Self-host the QR library; CSP on `/pay`.
2. Per-user bot limit: 20 lookups a minute, 300 a day free; bot share of the daily budget 40%, web 20%, the cron keeps the rest.
3. Workers Rate Limiting binding for `/api/check` and `/api/pay/status`.
4. Validate coin ids (`^[a-z0-9-]{1,80}$`), NFT ids (same), network allowlist, addresses by regex for link parsing; web check stays Solana plus listed coins (EVM is Premium in the bot too).
5. `public/_headers` and worker responses: CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`.
6. One open payment link per user, reused.
7. `verifyPayment` looks at 50 signatures.
8. Only a UNIQUE error marks a payment "used"; other errors rethrow.
9. `/forget`.
10. `kv` symbol cache gets a timestamp and is cleaned after 7 days.
11. `esc()` on API addresses and hashes in messages.
12. Dev dependency advisory: note only.

Strategy: scout pools without a verdict say "⚪️ not checked"; EVM `honeypot: unknown` → caution reason; Solana Token-2022 mints with permanent delegate, transfer hook, transfer fee or non-transferable → danger reason, read from the mint account (`getAccountInfo`, jsonParsed) on the Solana RPC.

## Website

- Hero: the headline, one line of promise, "Open the bot" button, and a bot chat showing a portfolio card. The card is marked "Sample portfolio".
- Sections: Portfolio (wallets + manual + NFT, P&L), Alerts (price with the reason, wallet moves, portfolio move, daily summary), NFT floors, Check any token (the existing live widget), Premium (whales, scout), Cost table, Questions, Docs link.
- `/docs`: commands, how the portfolio is counted, P&L, limits, data sources, privacy (what is stored, `/forget`), security notes.
- English only, no long dash, wording copied from `src/i18n.ts`. New og.png.

## Testing

- Unit: portfolio value, 24h change, P&L, idx with and without holdings change, digest hour across time zones, NFT link parsing and parser, input validation, per-user limiter, payment fixes, Token-2022 parser, verdict changes.
- Local: `scripts/sim.sh` against `wrangler dev` with `TG_BOT_TOKEN=log`.
- Site: browser check desktop and mobile, `/docs`, the live widget.
- Before deploy: code-review (high), verification-before-completion. One deploy at the end; the owner commits.

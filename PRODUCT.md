# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Static HTML, CSS and vanilla JS in `public/`, served by the same Cloudflare Worker that runs the Telegram bot. No framework, no build step for the page. Libraries only from cdnjs.

## Users

Two audiences, equal weight (owner decision, 2 Dec 2026):
- People new to onchain tokens who want a plain answer to "is this token safe, and what is this wallet doing?" before they buy.
- Solana traders who already track wallets and fresh pools and want faster alerts, whale trades and a filtered new pool scout.

Both live in Telegram. The landing page is visited from a link (X, a Telegram chat, a project page) and must turn a visit into "Open the bot".

## Product Purpose

GeckoTab is a Telegram bot that watches wallets, coins and onchain tokens and explains every alert in plain words. You paste anything (token address, wallet address, link, ticker) and get a card with price, liquidity, holders and a safety verdict, then one tap sets alerts. Success: a visitor checks a token in the hero widget, understands the verdict, and opens the bot.

## Positioning

Alerts that explain themselves. Neighbouring bots (Drops Bot and similar) send raw numbers; GeckoTab adds a rule-based safety verdict with the reasons in plain language (mint authority, freeze authority, top 10 holder share, pool age, liquidity) on every token card and on tokens that land in a watched wallet. Free tier for everyone; Premium paid in USDC through Solana Pay with no account or card.

## Operating Context

- Lives in Telegram; the website is a front door plus the Solana Pay checkout page (`/pay`).
- Data from the CoinGecko Pro API (onchain token info, pools, wallet transfers, prices, Coin Insights). Independent project, not affiliated with CoinGecko.
- Solana first; EVM networks (Ethereum, Base, BNB, Polygon, Arbitrum, Optimism, Avalanche) in Premium.

## Capabilities and Constraints

- Free: 5 wallets, 10 coins and tokens, Solana and listed coins, wallet checks about every 15 min, prices every 5 min, 5 token checks a day.
- Premium (7 USDC / 30 days): 50 wallets, 100 assets, 8 networks, wallets about every 2 min, prices every minute, whale trades, new pool scout (Careful, Balanced, Degen), safety card for new tokens in watched wallets, unlimited checks.
- Not built yet (roadmap, say so honestly): token unlocks, Polymarket, gas, perps positions, live WebSocket mode, weekly PnL digest, group mode.
- Daily CoinGecko call budget; alerts are near real time, not instant.

## Brand Commitments

- Name: GeckoTab (owner choice). Must not look like CoinGecko: no CoinGecko logo, mascot or brand green as identity. Attribution line "Data: CoinGecko API" is fine.
- English only on the website.
- Never use the long dash character (U+2014) in any copy.
- Facts, not financial advice: every verdict is framed as checkable facts.

## Evidence on Hand

- Live data from the API (example: BONK card on 2 Dec 2026, score 62/100, top 10 hold 40.6%, no mint, no freeze).
- No users, testimonials, press or partners yet. Do not invent any.

## Product Principles

1. Explain, do not just notify: every alert says what happened and why it matters in one line.
2. Unknown is not safe: missing data is shown as missing, never as green.
3. Paste anything: no commands to learn.
4. Quiet by default: dust and spam transfers are filtered out.
5. Honest limits: free is useful on its own; Premium is speed and breadth, not basic safety.

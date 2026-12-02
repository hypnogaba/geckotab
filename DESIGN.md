# Design: GeckoTab landing

Replaced on 2 Dec 2026. The old split-flap departures board is gone. The page is now plain and light, and it shows the bot itself.

## System

- Genre: modern-minimal. Theme: Coral base (warm grey paper, ink pill buttons) with a gecko lime accent: bright lime only on dark surfaces and thin lines (top strip, live chat edge, closing band), deep green for text on paper.
- Logo: our own gecko eye (lime almond, slit pupil) on dark. Not the CoinGecko or GeckoTerminal mark; the site says it is not affiliated.
- Tokens: `public/tokens.css`. Every colour and font in `styles.css` comes from a token.
- Type: Geist (variable, self-hosted) for everything, Geist Mono for addresses and numbers in inputs. Headings are upright, never italic.
- Spacing: named 4 point scale (`--space-3xs` to `--space-4xl`).
- Radius: pills for buttons and inputs, 20px for chat panels, 16px chat bubbles.
- Motion: colour transitions only. No reveals, no scroll effects.

## Page shape

Split Studio: copy on one side, a chat with the bot on the other, alternating down the page.

1. Top bar: wordmark, Features, Pricing, "Open in Telegram".
2. Hero: headline, lede, actions on the left. A live chat on the right: the visitor types a name or ticker, or pastes an address or link, and gets the same card the bot sends in Telegram, built from `/api/check`.
3. Three feature rows (price alerts, wallets, whales and pool scout), each with sample bot messages. Samples use made-up tokens and say so in a caption.
4. Pricing table, questions (details), a dark closing band with a lime button, one-line footer.

A name or ticker that matches several coins gets a "Which one do you mean?" message with up to 5 choices, like the bot.

## Rules

- Bot messages on the page copy the real bot wording from `src/i18n.ts` and the card layout from `src/tg/views.ts`. Change them together.
- No drawn phone frames or browser bars. Real screenshots go in a plain `<figure>`.
- No invented metrics. Example numbers carry an "example" caption.
- Checked at 320, 375, 414, 768 and 1440 px with no horizontal scroll.

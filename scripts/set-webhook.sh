#!/usr/bin/env bash
# Points Telegram at the deployed Worker and sets the bot's command menu.
# Usage: TG_BOT_TOKEN=... TG_WEBHOOK_SECRET=... PUBLIC_URL=https://... scripts/set-webhook.sh
# The token and secret come from your shell, never from files in git. Nothing secret is printed.
set -euo pipefail
: "${TG_BOT_TOKEN:?set TG_BOT_TOKEN}"
: "${TG_WEBHOOK_SECRET:?set TG_WEBHOOK_SECRET (same value as the wrangler secret)}"
: "${PUBLIC_URL:?set PUBLIC_URL, for example https://geckotab.example.workers.dev}"

api="https://api.telegram.org/bot${TG_BOT_TOKEN}"

curl -sS "$api/setWebhook" \
  --data-urlencode "url=${PUBLIC_URL%/}/tg" \
  --data-urlencode "secret_token=${TG_WEBHOOK_SECRET}" \
  --data-urlencode 'allowed_updates=["message","callback_query"]' \
  --data-urlencode "drop_pending_updates=true" | sed 's/^/setWebhook: /'
echo

commands='[
 {"command":"start","description":"Start and show the menu"},
 {"command":"portfolio","description":"Your portfolio: total, 24h, P&L"},
 {"command":"hold","description":"A coin you hold: /hold BTC 0.5 @ 60000"},
 {"command":"nft","description":"NFT collection: floor, alerts, holdings"},
 {"command":"alerts","description":"Daily summary and move alerts"},
 {"command":"check","description":"Check a token: /check <address or link>"},
 {"command":"add","description":"Watch a wallet, coin or token"},
 {"command":"list","description":"What you are watching"},
 {"command":"scout","description":"New pool scout (Premium)"},
 {"command":"premium","description":"Plans and payment"},
 {"command":"pause","description":"Pause all alerts"},
 {"command":"resume","description":"Resume alerts"},
 {"command":"lang","description":"English or Ukrainian"},
 {"command":"help","description":"How it works"},
 {"command":"forget","description":"Delete everything stored about you"}
]'
curl -sS "$api/setMyCommands" --data-urlencode "commands=${commands}" | sed 's/^/setMyCommands: /'
echo
curl -sS "$api/setMyDescription" \
  --data-urlencode "description=Your crypto portfolio in your pocket. Add your wallets and the coins you hold anywhere, see the total, 24h and P&L, and get a message when your portfolio, a coin or an NFT floor moves, with the reason. Paste any token to check it. Data: CoinGecko API. Facts, not financial advice." | sed 's/^/setMyDescription: /'
echo
curl -sS "$api/setMyShortDescription" \
  --data-urlencode "short_description=Your crypto portfolio in your pocket: wallets, coins, NFT floors and alerts." | sed 's/^/setMyShortDescription: /'
echo
curl -sS "$api/getWebhookInfo" | sed 's/^/getWebhookInfo: /'
echo

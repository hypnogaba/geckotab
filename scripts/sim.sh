#!/bin/bash
# Local check of the bot without Telegram: posts fake updates to `wrangler dev`.
# Needs TG_BOT_TOKEN=log and TG_WEBHOOK_SECRET=localsecret in .dev.vars.
# Usage: scripts/sim.sh text "/start"   |   scripts/sim.sh cb "al|s|<address>"
set -eu
BASE="${BASE:-http://localhost:8787}"
USER_ID="${USER_ID:-1001}"
kind="$1"
payload="$2"
if [ "$kind" = "text" ]; then
  body=$(python3 -c 'import json,sys; print(json.dumps({"update_id":1,"message":{"message_id":1,"text":sys.argv[1],"chat":{"id":int(sys.argv[2]),"type":"private"},"from":{"id":int(sys.argv[2]),"username":"tester","language_code":"en"}}}))' "$payload" "$USER_ID")
else
  body=$(python3 -c 'import json,sys; print(json.dumps({"update_id":1,"callback_query":{"id":"q1","data":sys.argv[1],"from":{"id":int(sys.argv[2])},"message":{"message_id":7,"chat":{"id":int(sys.argv[2])}}}}))' "$payload" "$USER_ID")
fi
curl -s -X POST "$BASE/tg" -H "content-type: application/json" -H "x-telegram-bot-api-secret-token: localsecret" -d "$body"
echo

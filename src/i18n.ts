/** All bot texts. English first, Ukrainian second; uk must have every en key (checked by the compiler and a test). */

const en = {
  hello:
    "🦎 <b>GeckoTab</b> is your crypto portfolio in your pocket.\n\n" +
    "• 💼 Add your wallets and the coins you hold anywhere: total, 24h, P&L.\n" +
    "• 🔔 Get a message when your portfolio, a coin or an NFT floor moves, with the reason.\n" +
    "• 🛡 Paste any token, wallet, link or ticker like <code>SOL</code> to check it.\n\n" +
    "Free: {fw} wallets, {fa} coins, Solana. ★ Premium: more, faster, 8 networks.",
  menu: "What next? Paste an address or pick a button.",
  btn_add: "➕ Add",
  btn_list: "📋 My list",
  btn_check: "🛡 Check a token",
  btn_scout: "🔭 New pools ★",
  btn_premium: "⭐ Premium",
  btn_lang: "🌐 Українська",
  btn_help: "❓ Help",
  btn_back: "← Menu",
  add_prompt: "Paste a token address, a wallet address, a link or a ticker.",
  check_prompt: "Paste a token address or link. I will check it in a few seconds.",
  looking: "🔎 Looking…",
  not_found: "I could not find anything for “{q}”. Try the token address or a CoinGecko link.",
  pick_coin: "Which one do you mean?",
  // token card
  card_price: "Price",
  card_liq: "Liquidity",
  card_vol: "Volume 24h",
  card_holders: "Holders",
  card_top10: "Top 10 hold",
  card_age: "Pool age",
  card_score: "Score",
  card_mcap: "Market cap",
  level_ok: "🟢 <b>Looks fine on the basics</b>",
  level_caution: "🟡 <b>Be careful</b>",
  level_danger: "🔴 <b>High risk</b>",
  level_unknown: "⚪️ <b>Not enough data yet</b>",
  r_honeypot: "may not let you sell (honeypot)",
  r_mint: "the creator can still print more tokens",
  r_freeze: "the creator can freeze your tokens",
  r_thin_liquidity: "very little money in the pool, hard to sell",
  r_top10_high: "the top 10 wallets hold {top10}%",
  r_new_pool: "the pool is less than a day old",
  r_low_score: "low GeckoTerminal score ({score}/100)",
  r_no_data: "too new or too small to judge",
  ok_no_mint: "no mint",
  ok_no_freeze: "no freeze",
  ok_top10: "top 10 hold {top10}%",
  not_advice: "Facts, not financial advice.",
  src_cg: 'Data provided by <a href="https://www.coingecko.com/?utm_source=geckotab&amp;utm_medium=referral">CoinGecko</a>',
  src_gt: 'On-chain data provided by <a href="https://www.geckoterminal.com/?utm_source=geckotab&amp;utm_medium=referral">GeckoTerminal</a>',
  btn_alert: "🔔 Price alert",
  btn_whale: "🐋 Whale trades ★",
  btn_is_wallet: "👛 It's a wallet",
  btn_watch_wallet: "👁 Just watch",
  btn_chart: "📈 Chart",
  // rules
  rule_prompt: "When should I ping you about <b>{sym}</b>?",
  btn_above: "Price above…",
  btn_below: "Price below…",
  ask_above: "Send the price for “above”, for example <code>{ex}</code>.",
  ask_below: "Send the price for “below”, for example <code>{ex}</code>.",
  bad_number: "That is not a price. Send a number like <code>{ex}</code>.",
  ask_whale: "Ping me about single trades bigger than…",
  rule_pct: "every ±{pct}% move",
  rule_above: "above {lvl}",
  rule_below: "below {lvl}",
  rule_whale: "whale trades over {usd}",
  watch_added: "✅ Watching <b>{sym}</b>: {rule}. Now {price}.",
  wallet_added: "✅ Watching wallet <code>{addr}</code> on {net}. I check it about every {min} min.",
  // limits
  limit_wallets: "You watch {n} of {max} wallets on Free. ★ Premium gives {pmax}.",
  limit_assets: "You watch {n} of {max} coins and tokens on Free. ★ Premium gives {pmax}.",
  network_locked: "{net} is a ★ Premium network. Free covers Solana and listed coins.",
  network_locked_evm: "Ethereum, Base, BNB and other EVM networks are ★ Premium. Free covers Solana and listed coins.",
  pay_intro:
    "💳 <b>{price} USDC on Solana</b> for {days} days of Premium.\n\nThe button opens a page with a QR code and an “Open in wallet” link. Premium turns on by itself about a minute after the transfer.",
  safety_limit: "You used {max} free checks today. ★ Premium checks without limit.",
  premium_only: "★ This is a Premium feature.",
  // list
  list_empty: "Your list is empty. Paste a token or wallet address to start.",
  list_title: "📋 <b>Your list</b> · {tier}\nWallets {w}/{wmax} · Coins and tokens {a}/{amax} · NFT {nf}/{nmax}\n💼 = in your portfolio. Tap ✖ to remove.",
  removed: "Removed.",
  tier_free: "Free",
  tier_premium: "★ Premium until {date}",
  // premium
  premium_pitch:
    "★ <b>GeckoTab Premium</b> · {price} USDC for {days} days\n\n" +
    "• 50 wallets, 200 coins and tokens, 20 NFT collections\n" +
    "• Portfolio balances every 15 min, prices every 5 min\n" +
    "• 8 networks: Solana, Ethereum, Base, BNB, Polygon, Arbitrum, Optimism, Avalanche\n" +
    "• Wallets checked about every 2 min, prices every minute\n" +
    "• Whale trades on your tokens\n" +
    "• New pool scout with safety filters\n" +
    "• Safety card when a wallet you watch receives a new token\n" +
    "• Unlimited token checks\n\n" +
    "Pay with any Solana wallet (Phantom, Solflare, Backpack). Premium turns on by itself.",
  premium_active: "★ Premium is active until {date}. Paying again adds {days} days.",
  btn_pay: "💳 Pay {price} USDC",
  btn_paid: "I paid, check",
  pay_waiting: "Not seen yet. A payment usually shows up within a minute. I keep checking for an hour.",
  pay_ok: "★ Payment received. Premium is active until {date}. Thank you!",
  pay_unset: "Payments open soon. Everything in Free works today.",
  premium_tag: "★ Premium",
  // scout
  scout_pick:
    "🔭 <b>New pool scout</b>\nFresh Solana pools that pass your filter come straight here.\n\n" +
    "<b>Careful</b>: liquidity ≥ $50K, top 10 ≤ 30%, good score, no honeypot\n" +
    "<b>Balanced</b>: liquidity ≥ $20K, top 10 ≤ 50%, no honeypot\n" +
    "<b>Degen</b>: liquidity ≥ $5K, under 1 hour old",
  scout_now: "Now: {preset}",
  btn_careful: "Careful",
  btn_balanced: "Balanced",
  btn_degen: "Degen",
  btn_off: "Off",
  scout_on: "🔭 Scout on: {preset}.",
  scout_off: "Scout off.",
  scout_locked: "★ The scout is part of Premium. Here is the last pool it found:",
  // alerts
  alert_up: "🚀 <b>{sym}</b> {chg} · {price}",
  alert_down: "🔻 <b>{sym}</b> {chg} · {price}",
  alert_above: "📈 <b>{sym}</b> went above {lvl} · now {price}",
  alert_below: "📉 <b>{sym}</b> went below {lvl} · now {price}",
  why: "💡 {title}",
  wallet_head: "👛 <b>{label}</b> · {net}",
  sent: "Sent {amt} {sym}{usd} to {to}",
  received: "Received {amt} {sym}{usd} from {from}",
  tx: "Tx",
  new_token_safety: "🛡 New token {sym}: {verdict}",
  whale_buy: "🐋 {tag} · <b>{sym}</b> buy {usd} by {who}",
  whale_sell: "🐋 {tag} · <b>{sym}</b> sell {usd} by {who}",
  scout_alert: "🔭 {tag} · New pool <b>{name}</b>\nLiquidity {liq} · {age} old",
  more_events: "…and {n} more.",
  // misc
  paused: "Paused. No alerts until /resume.",
  resumed: "Alerts are back on.",
  lang_set: "Language: English.",
  help:
    "<b>How to use GeckoTab</b>\n" +
    "• /portfolio: your total, 24h, P&L, summary and move alerts\n" +
    "• Paste your wallet address and tap 💼 It's my wallet.\n" +
    "• <code>/hold BTC 0.5 @ 60000</code>: a coin you hold elsewhere (price is optional)\n" +
    "• /nft name or link: floor price, alerts, NFTs you hold\n" +
    "• Paste a token address or link: safety card, then 🔔 for price alerts.\n" +
    "• /list: what you watch, remove items\n" +
    "• /scout: new pool scout (★)\n" +
    "• /premium: plans and payment\n" +
    "• /pause and /resume: stop and start all alerts\n" +
    "• /forget: delete everything I store about you\n\n" +
    "Docs: geckotab.hypnogaba.workers.dev/docs. Data: CoinGecko API. Facts, not financial advice.",
  myid: "Your id: <code>{id}</code>",
  oops: "Something went wrong on my side. Try again in a minute.",
  minutes: "{n} min",
  hours: "{n} h",
  days: "{n} d",
  wallet_card: "👛 <b>Wallet</b> <code>{addr}</code>\nTotal {total}",
  wallet_empty: "👛 <b>Wallet</b> <code>{addr}</code>\nNo token balances found on {net}.",
  // release 2: portfolio
  btn_portfolio: "💼 Portfolio",
  btn_hold: "💼 I hold this",
  btn_mine: "💼 It's my wallet",
  btn_add_coin: "➕ Coin I hold",
  btn_add_nft: "🖼 NFT",
  btn_add_wallet: "👛 My wallet",
  btn_pf_alerts: "🔔 Summary and alerts",
  btn_edit: "✏️ Edit",
  btn_refresh: "🔄 Refresh",
  btn_skip: "Skip",
  btn_floor_alert: "🔔 Floor alert",
  btn_forget_yes: "Yes, delete everything",
  btn_min: "Hide below…",
  pf_title: "💼 <b>Your portfolio</b>",
  pf_total: "<b>{total}</b> · 24h {chg}",
  pf_pnl: "P&L {pnl} ({pct}) on coins with a buy price",
  pf_wallets: "👛 <b>Wallets</b>",
  pf_manual: "✍️ <b>Added by hand</b>",
  pf_nft: "🖼 <b>NFT</b>",
  pf_floor: "floor",
  pf_more: "…and {n} more",
  pf_unpriced: "⚪️ No price yet: {list}",
  pf_pnl_hint: "Add a buy price to see P&L: ✏️ Edit.",
  pf_empty:
    "💼 <b>Your portfolio is empty</b>\n\n" +
    "• 👛 My wallet: paste your address, I count everything in it.\n" +
    "• ➕ Coin I hold: coins on an exchange or anywhere else, with an optional buy price.\n" +
    "• 🖼 NFT: collections you hold, valued at the floor.",
  pf_digest_title: "☀️ <b>Portfolio summary</b>",
  pf_move_up: "📈 <b>Your portfolio is up {pct}</b> {since}",
  pf_move_down: "📉 <b>Your portfolio is down {pct}</b> {since}",
  pf_since_at: "since {when}",
  pf_since_last: "since the last alert",
  pf_up: "📈 Up 24h: {list}",
  pf_down: "📉 Down 24h: {list}",
  pf_open: "/portfolio",
  pf_wallet_note: "Wallet balances update every {snap}.",
  hold_prompt: "Send the ticker, name or address of a coin you hold.",
  ask_amount: "How many <b>{sym}</b> do you hold? For example <code>0.5</code>.",
  ask_avg: "Your average buy price of <b>{sym}</b> in USD? I use it only for P&L. Send a number or tap Skip.",
  hold_saved: "✅ Saved: {amt} <b>{sym}</b>{avg}.",
  hold_avg: " bought at {avg}",
  hold_removed: "Removed <b>{sym}</b> from your portfolio.",
  hold_usage: "Send it like this: <code>/hold BTC 0.5</code> or <code>/hold BTC 0.5 @ 60000</code>. <code>/hold BTC 0</code> removes it.",
  hold_pick: "Which one do you hold?",
  hold_not_token: "That address is not a token I can price. For a wallet, paste it and tap 💼 It's my wallet.",
  limit_manual: "You have {n} of {max} coins added by hand on Free. ★ Premium gives {pmax}.",
  limit_nfts: "You have {n} of {max} NFT collections on Free. ★ Premium gives {pmax}.",
  edit_title: "✏️ <b>Added by hand</b>\nTap ✖ to remove, 💲 to set the buy price.",
  edit_empty: "Nothing added by hand yet.",
  wallet_prompt: "Paste your wallet address, then tap 💼 It's my wallet.",
  wallet_added_mine: "💼 Wallet <code>{addr}</code> on {net} is in your portfolio. Balances update every {snap}, transfers about every {min} min.",
  min_prompt: "Hide transfers of <code>{addr}</code> below:",
  min_set: "✅ Transfers below {usd} are hidden for <code>{addr}</code>.",
  nft_prompt: "Send the NFT collection name or a link (CoinGecko, OpenSea, Magic Eden).",
  nft_card: "🖼 <b>{name}</b>{sym}\nFloor {floor}{native} · 24h {chg} · 7d {chg7}\nOwners {owners} · Supply {supply}",
  nft_pick: "Which collection?",
  nft_not_found: "No NFT collection found for “{q}”. Try the name or a CoinGecko NFT link.",
  ask_nft_amount: "How many <b>{name}</b> NFTs do you hold?",
  nft_up: "🖼 <b>{name}</b> floor {chg} · {floor}",
  nft_down: "🖼 <b>{name}</b> floor {chg} · {floor}",
  nft_above: "🖼 <b>{name}</b> floor went above {lvl} · now {floor}",
  nft_below: "🖼 <b>{name}</b> floor went below {lvl} · now {floor}",
  pfs_title: "🔔 <b>Portfolio alerts</b>\nDaily summary: {digest}\nMove alert: {move}\nTime zone: UTC{tz}",
  pfs_off: "off",
  pfs_move: "when the portfolio moves ±{pct}%",
  pfs_summary: "☀️ Summary at",
  pfs_moves: "📈 Move alert",
  btn_tz_minus: "🕐 −1 h",
  btn_tz_plus: "🕐 +1 h",
  btn_tz_pick: "🕐 Pick my time",
  tz_ask: "🕐 <b>What time is it for you now?</b>\nTap it, and the daily summary will come at {hour} your time.",
  tz_set: "✅ Time zone: UTC{tz}. The daily summary comes at {hour} your time.",
  forget_ask:
    "This deletes everything I store about you: watches, portfolio, settings and language. Records of paid Premium stay for accounting. Delete?",
  forget_done: "Done. Everything is deleted. Send /start to begin again.",
  slow_down: "Too many lookups at once. Try again in a minute.",
  busy: "I am busy right now. Try again a bit later.",
  not_checked: "⚪️ Not checked yet",
  r_honeypot_unknown: "no honeypot check on this network yet",
  r_t22_delegate: "a permanent delegate can move or burn your tokens",
  r_t22_hook: "custom code runs on every transfer and can block selling",
  r_t22_nontransfer: "the token cannot be sent at all",
  r_t22_frozen: "new holders start frozen",
  r_t22_paused: "transfers are paused right now",
  r_t22_fee: "{fee}% of every transfer goes to the creator",
};

export type Key = keyof typeof en;

const uk: Record<Key, string> = {
  hello:
    "🦎 <b>GeckoTab</b> це твій крипто-портфель у кишені.\n\n" +
    "• 💼 Додай свої гаманці й монети, які тримаєш будь-де: сума, 24 год, P&L.\n" +
    "• 🔔 Отримуй повідомлення, коли рухається портфель, монета чи floor NFT, з причиною.\n" +
    "• 🛡 Надішли будь-який токен, гаманець, посилання чи тікер на кшталт <code>SOL</code>, щоб перевірити.\n\n" +
    "Free: {fw} гаманців, {fa} монет, Solana. ★ Premium: більше, швидше, 8 мереж.",
  menu: "Що далі? Надішли адресу або обери кнопку.",
  btn_add: "➕ Додати",
  btn_list: "📋 Мій список",
  btn_check: "🛡 Перевірити токен",
  btn_scout: "🔭 Нові пули ★",
  btn_premium: "⭐ Premium",
  btn_lang: "🌐 English",
  btn_help: "❓ Допомога",
  btn_back: "← Меню",
  add_prompt: "Надішли адресу токена, адресу гаманця, посилання або тікер.",
  check_prompt: "Надішли адресу чи посилання токена. Перевірю за кілька секунд.",
  looking: "🔎 Шукаю…",
  not_found: "Нічого не знайшов за «{q}». Спробуй адресу токена або посилання CoinGecko.",
  pick_coin: "Яку саме?",
  card_price: "Ціна",
  card_liq: "Ліквідність",
  card_vol: "Обсяг 24 год",
  card_holders: "Холдерів",
  card_top10: "Топ-10 тримають",
  card_age: "Вік пулу",
  card_score: "Оцінка",
  card_mcap: "Капіталізація",
  level_ok: "🟢 <b>За базовими ознаками нормально</b>",
  level_caution: "🟡 <b>Будь обережний</b>",
  level_danger: "🔴 <b>Високий ризик</b>",
  level_unknown: "⚪️ <b>Поки замало даних</b>",
  r_honeypot: "може не дати продати (honeypot)",
  r_mint: "творець ще може випускати нові токени",
  r_freeze: "творець може заморозити твої токени",
  r_thin_liquidity: "у пулі дуже мало грошей, продати буде важко",
  r_top10_high: "топ-10 гаманців тримають {top10}%",
  r_new_pool: "пулу менше доби",
  r_low_score: "низька оцінка GeckoTerminal ({score}/100)",
  r_no_data: "занадто новий або малий для оцінки",
  ok_no_mint: "без mint",
  ok_no_freeze: "без freeze",
  ok_top10: "топ-10 тримають {top10}%",
  not_advice: "Це факти, а не фінансова порада.",
  src_cg: 'Дані надає <a href="https://www.coingecko.com/?utm_source=geckotab&amp;utm_medium=referral">CoinGecko</a>',
  src_gt: 'Ончейн-дані надає <a href="https://www.geckoterminal.com/?utm_source=geckotab&amp;utm_medium=referral">GeckoTerminal</a>',
  btn_alert: "🔔 Алерт на ціну",
  btn_whale: "🐋 Угоди китів ★",
  btn_is_wallet: "👛 Це гаманець",
  btn_watch_wallet: "👁 Лише стежити",
  btn_chart: "📈 Графік",
  rule_prompt: "Коли тобі написати про <b>{sym}</b>?",
  btn_above: "Ціна вище…",
  btn_below: "Ціна нижче…",
  ask_above: "Надішли ціну для «вище», наприклад <code>{ex}</code>.",
  ask_below: "Надішли ціну для «нижче», наприклад <code>{ex}</code>.",
  bad_number: "Це не ціна. Надішли число, наприклад <code>{ex}</code>.",
  ask_whale: "Писати про окремі угоди більші за…",
  rule_pct: "кожен рух на ±{pct}%",
  rule_above: "вище {lvl}",
  rule_below: "нижче {lvl}",
  rule_whale: "угоди китів понад {usd}",
  watch_added: "✅ Стежу за <b>{sym}</b>: {rule}. Зараз {price}.",
  wallet_added: "✅ Стежу за гаманцем <code>{addr}</code> у мережі {net}. Перевіряю приблизно раз на {min} хв.",
  limit_wallets: "У тебе {n} з {max} гаманців на Free. ★ Premium дає {pmax}.",
  limit_assets: "У тебе {n} з {max} монет і токенів на Free. ★ Premium дає {pmax}.",
  network_locked: "{net} доступна в ★ Premium. Free покриває Solana і монети зі списку CoinGecko.",
  network_locked_evm: "Ethereum, Base, BNB та інші EVM-мережі доступні в ★ Premium. Free покриває Solana і монети зі списку CoinGecko.",
  pay_intro:
    "💳 <b>{price} USDC у мережі Solana</b> за {days} днів Premium.\n\nКнопка відкриває сторінку з QR-кодом і посиланням «Відкрити в гаманці». Premium вмикається сам приблизно за хвилину після переказу.",
  safety_limit: "Сьогодні вже {max} безкоштовних перевірок. ★ Premium перевіряє без ліміту.",
  premium_only: "★ Це функція Premium.",
  list_empty: "Список порожній. Надішли адресу токена чи гаманця, щоб почати.",
  list_title: "📋 <b>Твій список</b> · {tier}\nГаманці {w}/{wmax} · Монети й токени {a}/{amax} · NFT {nf}/{nmax}\n💼 = у портфелі. Натисни ✖, щоб прибрати.",
  removed: "Прибрав.",
  tier_free: "Free",
  tier_premium: "★ Premium до {date}",
  premium_pitch:
    "★ <b>GeckoTab Premium</b> · {price} USDC на {days} днів\n\n" +
    "• 50 гаманців, 200 монет і токенів, 20 NFT колекцій\n" +
    "• Баланси портфеля кожні 15 хв, ціни кожні 5 хв\n" +
    "• 8 мереж: Solana, Ethereum, Base, BNB, Polygon, Arbitrum, Optimism, Avalanche\n" +
    "• Гаманці перевіряю приблизно раз на 2 хв, ціни щохвилини\n" +
    "• Угоди китів на твоїх токенах\n" +
    "• Сканер нових пулів з фільтрами безпеки\n" +
    "• Картка безпеки, коли на гаманець приходить новий токен\n" +
    "• Перевірка токенів без ліміту\n\n" +
    "Оплата будь-яким Solana-гаманцем (Phantom, Solflare, Backpack). Premium вмикається сам.",
  premium_active: "★ Premium активний до {date}. Нова оплата додає {days} днів.",
  btn_pay: "💳 Оплатити {price} USDC",
  btn_paid: "Я оплатив, перевір",
  pay_waiting: "Поки не бачу. Оплата зазвичай з'являється за хвилину. Я перевірятиму ще годину.",
  pay_ok: "★ Оплату отримано. Premium активний до {date}. Дякую!",
  pay_unset: "Оплата відкриється згодом. Усе з Free вже працює.",
  premium_tag: "★ Premium",
  scout_pick:
    "🔭 <b>Сканер нових пулів</b>\nСвіжі пули Solana, що проходять твій фільтр, приходять сюди.\n\n" +
    "<b>Обережний</b>: ліквідність ≥ $50K, топ-10 ≤ 30%, добра оцінка, не honeypot\n" +
    "<b>Збалансований</b>: ліквідність ≥ $20K, топ-10 ≤ 50%, не honeypot\n" +
    "<b>Degen</b>: ліквідність ≥ $5K, молодші за годину",
  scout_now: "Зараз: {preset}",
  btn_careful: "Обережний",
  btn_balanced: "Збалансований",
  btn_degen: "Degen",
  btn_off: "Вимкнути",
  scout_on: "🔭 Сканер увімкнено: {preset}.",
  scout_off: "Сканер вимкнено.",
  scout_locked: "★ Сканер входить у Premium. Ось останній пул, який він знайшов:",
  alert_up: "🚀 <b>{sym}</b> {chg} · {price}",
  alert_down: "🔻 <b>{sym}</b> {chg} · {price}",
  alert_above: "📈 <b>{sym}</b> піднявся вище {lvl} · зараз {price}",
  alert_below: "📉 <b>{sym}</b> опустився нижче {lvl} · зараз {price}",
  why: "💡 {title}",
  wallet_head: "👛 <b>{label}</b> · {net}",
  sent: "Надіслав {amt} {sym}{usd} на {to}",
  received: "Отримав {amt} {sym}{usd} від {from}",
  tx: "Транзакція",
  new_token_safety: "🛡 Новий токен {sym}: {verdict}",
  whale_buy: "🐋 {tag} · <b>{sym}</b> купівля на {usd}, {who}",
  whale_sell: "🐋 {tag} · <b>{sym}</b> продаж на {usd}, {who}",
  scout_alert: "🔭 {tag} · Новий пул <b>{name}</b>\nЛіквідність {liq} · вік {age}",
  more_events: "…і ще {n}.",
  paused: "Пауза. Алертів не буде до /resume.",
  resumed: "Алерти знову працюють.",
  lang_set: "Мова: українська.",
  help:
    "<b>Як користуватися GeckoTab</b>\n" +
    "• /portfolio: сума, 24 год, P&L, підсумок і сповіщення про рух\n" +
    "• Надішли адресу свого гаманця і натисни 💼 Це мій гаманець.\n" +
    "• <code>/hold BTC 0.5 @ 60000</code>: монета, яку тримаєш деінде (ціна за бажанням)\n" +
    "• /nft назва чи посилання: floor, сповіщення, NFT, які маєш\n" +
    "• Надішли адресу чи посилання токена: картка безпеки, потім 🔔 для алертів на ціну.\n" +
    "• /list: що ти відстежуєш, прибрати зайве\n" +
    "• /scout: сканер нових пулів (★)\n" +
    "• /premium: тарифи й оплата\n" +
    "• /pause і /resume: зупинити й увімкнути всі алерти\n" +
    "• /forget: видалити все, що я про тебе зберігаю\n\n" +
    "Доки: geckotab.hypnogaba.workers.dev/docs. Дані: CoinGecko API. Це факти, а не фінансова порада.",
  myid: "Твій id: <code>{id}</code>",
  oops: "Щось пішло не так на моєму боці. Спробуй за хвилину.",
  minutes: "{n} хв",
  hours: "{n} год",
  days: "{n} дн",
  wallet_card: "👛 <b>Гаманець</b> <code>{addr}</code>\nУсього {total}",
  wallet_empty: "👛 <b>Гаманець</b> <code>{addr}</code>\nУ мережі {net} балансів токенів не знайшов.",
  // release 2: portfolio
  btn_portfolio: "💼 Портфель",
  btn_hold: "💼 Маю цю монету",
  btn_mine: "💼 Це мій гаманець",
  btn_add_coin: "➕ Моя монета",
  btn_add_nft: "🖼 NFT",
  btn_add_wallet: "👛 Мій гаманець",
  btn_pf_alerts: "🔔 Підсумок і сповіщення",
  btn_edit: "✏️ Змінити",
  btn_refresh: "🔄 Оновити",
  btn_skip: "Пропустити",
  btn_floor_alert: "🔔 Сповіщення на floor",
  btn_forget_yes: "Так, видалити все",
  btn_min: "Ховати менше…",
  pf_title: "💼 <b>Твій портфель</b>",
  pf_total: "<b>{total}</b> · 24 год {chg}",
  pf_pnl: "P&L {pnl} ({pct}) по монетах з ціною купівлі",
  pf_wallets: "👛 <b>Гаманці</b>",
  pf_manual: "✍️ <b>Додано вручну</b>",
  pf_nft: "🖼 <b>NFT</b>",
  pf_floor: "floor",
  pf_more: "…і ще {n}",
  pf_unpriced: "⚪️ Ще без ціни: {list}",
  pf_pnl_hint: "Додай ціну купівлі, щоб бачити P&L: ✏️ Змінити.",
  pf_empty:
    "💼 <b>Портфель порожній</b>\n\n" +
    "• 👛 Мій гаманець: надішли адресу, я порахую все, що в ньому.\n" +
    "• ➕ Моя монета: монети на біржі чи деінде, ціна купівлі за бажанням.\n" +
    "• 🖼 NFT: колекції, які маєш, за ціною floor.",
  pf_digest_title: "☀️ <b>Підсумок портфеля</b>",
  pf_move_up: "📈 <b>Портфель виріс на {pct}</b> {since}",
  pf_move_down: "📉 <b>Портфель упав на {pct}</b> {since}",
  pf_since_at: "з {when}",
  pf_since_last: "від останнього сповіщення",
  pf_up: "📈 Зросли за 24 год: {list}",
  pf_down: "📉 Впали за 24 год: {list}",
  pf_open: "/portfolio",
  pf_wallet_note: "Баланси гаманців оновлюю кожні {snap}.",
  hold_prompt: "Надішли тікер, назву або адресу монети, яку маєш.",
  ask_amount: "Скільки <b>{sym}</b> у тебе? Наприклад <code>0.5</code>.",
  ask_avg: "Середня ціна купівлі <b>{sym}</b> у доларах? Потрібна лише для P&L. Надішли число або натисни «Пропустити».",
  hold_saved: "✅ Збережено: {amt} <b>{sym}</b>{avg}.",
  hold_avg: " за ціною {avg}",
  hold_removed: "<b>{sym}</b> прибрав з портфеля.",
  hold_usage: "Пиши так: <code>/hold BTC 0.5</code> або <code>/hold BTC 0.5 @ 60000</code>. <code>/hold BTC 0</code> прибирає монету.",
  hold_pick: "Яку саме маєш?",
  hold_not_token: "Ця адреса не токен з ціною. Якщо це гаманець, надішли його і натисни 💼 Це мій гаманець.",
  limit_manual: "У тебе {n} з {max} монет, доданих вручну, на Free. ★ Premium дає {pmax}.",
  limit_nfts: "У тебе {n} з {max} NFT колекцій на Free. ★ Premium дає {pmax}.",
  edit_title: "✏️ <b>Додано вручну</b>\n✖ прибрати, 💲 вказати ціну купівлі.",
  edit_empty: "Вручну ще нічого не додано.",
  wallet_prompt: "Надішли адресу свого гаманця, потім натисни 💼 Це мій гаманець.",
  wallet_added_mine: "💼 Гаманець <code>{addr}</code> у мережі {net} тепер у портфелі. Баланси оновлюю кожні {snap}, перекази приблизно кожні {min} хв.",
  min_prompt: "Ховати перекази <code>{addr}</code> менші за:",
  min_set: "✅ Перекази менші за {usd} для <code>{addr}</code> приховано.",
  nft_prompt: "Надішли назву NFT колекції або посилання (CoinGecko, OpenSea, Magic Eden).",
  nft_card: "🖼 <b>{name}</b>{sym}\nFloor {floor}{native} · 24 год {chg} · 7 дн {chg7}\nВласників {owners} · Усього {supply}",
  nft_pick: "Яка колекція?",
  nft_not_found: "Не знайшов NFT колекцію «{q}». Спробуй назву або посилання CoinGecko NFT.",
  ask_nft_amount: "Скільки NFT <b>{name}</b> у тебе?",
  nft_up: "🖼 <b>{name}</b> floor {chg} · {floor}",
  nft_down: "🖼 <b>{name}</b> floor {chg} · {floor}",
  nft_above: "🖼 <b>{name}</b> floor піднявся вище {lvl} · зараз {floor}",
  nft_below: "🖼 <b>{name}</b> floor опустився нижче {lvl} · зараз {floor}",
  pfs_title: "🔔 <b>Сповіщення портфеля</b>\nЩоденний підсумок: {digest}\nРух портфеля: {move}\nЧасовий пояс: UTC{tz}",
  pfs_off: "вимкнено",
  pfs_move: "коли портфель зміниться на ±{pct}%",
  pfs_summary: "☀️ Підсумок о",
  pfs_moves: "📈 Рух портфеля",
  btn_tz_minus: "🕐 −1 год",
  btn_tz_plus: "🕐 +1 год",
  btn_tz_pick: "🕐 Вибрати мій час",
  tz_ask: "🕐 <b>Котра у тебе зараз година?</b>\nНатисни її, і щоденний підсумок приходитиме о {hour} за твоїм часом.",
  tz_set: "✅ Часовий пояс: UTC{tz}. Щоденний підсумок приходить о {hour} за твоїм часом.",
  forget_ask:
    "Це видалить усе, що я про тебе зберігаю: стеження, портфель, налаштування і мову. Записи про оплачений Premium лишаються для обліку. Видалити?",
  forget_done: "Готово, усе видалено. Надішли /start, щоб почати знову.",
  slow_down: "Забагато запитів за раз. Спробуй за хвилину.",
  busy: "Я зараз зайнятий. Спробуй трохи пізніше.",
  not_checked: "⚪️ Ще не перевірено",
  r_honeypot_unknown: "перевірки на honeypot у цій мережі поки нема",
  r_t22_delegate: "постійний делегат може переміщати чи спалювати твої токени",
  r_t22_hook: "на кожен переказ запускається свій код, він може заблокувати продаж",
  r_t22_nontransfer: "токен узагалі не можна переказати",
  r_t22_frozen: "нові власники стартують замороженими",
  r_t22_paused: "перекази зараз на паузі",
  r_t22_fee: "{fee}% з кожного переказу йде творцю",
};

export const DICTS: Record<string, Record<Key, string>> = { en, uk };
export type Lang = "en" | "uk";

export function langOf(code: string | undefined | null): Lang {
  return code && /^(uk|ru|be)/i.test(code) ? "uk" : "en";
}

export function t(lang: string, key: Key, vars: Record<string, string | number> = {}): string {
  const s = (DICTS[lang] ?? en)[key] ?? en[key];
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** The "looks fine" line, built only from facts that are actually known. Null when none are. */
export function okLine(lang: string, f: { mint?: string | null; freeze?: string | null; top10Pct?: number | null }): string | null {
  const parts: string[] = [];
  if (f.mint === "no") parts.push(t(lang, "ok_no_mint"));
  if (f.freeze === "no") parts.push(t(lang, "ok_no_freeze"));
  if (typeof f.top10Pct === "number" && Number.isFinite(f.top10Pct)) parts.push(t(lang, "ok_top10", { top10: f.top10Pct.toFixed(1) }));
  if (!parts.length) return null;
  const line = parts.join(", ") + ".";
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** Human age: 45 min, 7 h, 12 d. */
export function age(lang: string, fromIso: string | null, now = Date.now()): string {
  if (!fromIso) return "n/a";
  const min = Math.max(0, Math.round((now - Date.parse(fromIso)) / 60_000));
  if (min < 120) return t(lang, "minutes", { n: min });
  if (min < 48 * 60) return t(lang, "hours", { n: Math.round(min / 60) });
  return t(lang, "days", { n: Math.round(min / 1440) });
}

export function dateStr(lang: string, ms: number): string {
  return new Date(ms).toLocaleDateString(lang === "uk" ? "uk-UA" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

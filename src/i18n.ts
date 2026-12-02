/** All bot texts. English first, Ukrainian second; uk must have every en key (checked by the compiler and a test). */

const en = {
  hello:
    "🦎 <b>GeckoTab</b> watches wallets, coins and fresh tokens for you and explains every alert in plain words.\n\n" +
    "Just paste anything here:\n" +
    "• a <b>token</b> address or link → safety check and price alerts\n" +
    "• a <b>wallet</b> address → every move it makes\n" +
    "• a ticker like <code>SOL</code> or <code>WIF</code>\n\n" +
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
  btn_alert: "🔔 Price alert",
  btn_whale: "🐋 Whale trades ★",
  btn_is_wallet: "👛 It's a wallet",
  btn_watch_wallet: "👁 Watch this wallet",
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
  list_title: "📋 <b>Your list</b> · {tier}\nWallets {w}/{wmax} · Coins and tokens {a}/{amax}\nTap ✖ to remove.",
  removed: "Removed.",
  tier_free: "Free",
  tier_premium: "★ Premium until {date}",
  // premium
  premium_pitch:
    "★ <b>GeckoTab Premium</b> · {price} USDC for {days} days\n\n" +
    "• 50 wallets, 100 coins and tokens\n" +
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
    "• Paste a token address or link: safety card, then tap 🔔 to get price alerts.\n" +
    "• Paste a wallet address: tap 👁 and I report every transfer.\n" +
    "• /list: what you watch, remove items\n" +
    "• /scout: new pool scout (★)\n" +
    "• /premium: plans and payment\n" +
    "• /pause and /resume: stop and start all alerts\n\n" +
    "Data: CoinGecko API. Facts, not financial advice.",
  myid: "Your id: <code>{id}</code>",
  oops: "Something went wrong on my side. Try again in a minute.",
  minutes: "{n} min",
  hours: "{n} h",
  days: "{n} d",
  wallet_card: "👛 <b>Wallet</b> <code>{addr}</code>\nTotal {total}",
  wallet_empty: "👛 <b>Wallet</b> <code>{addr}</code>\nNo token balances found on {net}.",
};

export type Key = keyof typeof en;

const uk: Record<Key, string> = {
  hello:
    "🦎 <b>GeckoTab</b> стежить за гаманцями, монетами і свіжими токенами та пояснює кожен алерт простими словами.\n\n" +
    "Просто надішли сюди:\n" +
    "• адресу чи посилання <b>токена</b> → перевірка безпеки й алерти на ціну\n" +
    "• адресу <b>гаманця</b> → кожен його рух\n" +
    "• тікер, наприклад <code>SOL</code> чи <code>WIF</code>\n\n" +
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
  btn_alert: "🔔 Алерт на ціну",
  btn_whale: "🐋 Угоди китів ★",
  btn_is_wallet: "👛 Це гаманець",
  btn_watch_wallet: "👁 Стежити за гаманцем",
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
  list_title: "📋 <b>Твій список</b> · {tier}\nГаманці {w}/{wmax} · Монети й токени {a}/{amax}\nНатисни ✖, щоб прибрати.",
  removed: "Прибрав.",
  tier_free: "Free",
  tier_premium: "★ Premium до {date}",
  premium_pitch:
    "★ <b>GeckoTab Premium</b> · {price} USDC на {days} днів\n\n" +
    "• 50 гаманців, 100 монет і токенів\n" +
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
    "• Надішли адресу чи посилання токена: картка безпеки, потім 🔔 для алертів на ціну.\n" +
    "• Надішли адресу гаманця: натисни 👁, і я повідомлятиму про кожен переказ.\n" +
    "• /list: що ти відстежуєш, прибрати зайве\n" +
    "• /scout: сканер нових пулів (★)\n" +
    "• /premium: тарифи й оплата\n" +
    "• /pause і /resume: зупинити й увімкнути всі алерти\n\n" +
    "Дані: CoinGecko API. Це факти, а не фінансова порада.",
  myid: "Твій id: <code>{id}</code>",
  oops: "Щось пішло не так на моєму боці. Спробуй за хвилину.",
  minutes: "{n} хв",
  hours: "{n} год",
  days: "{n} дн",
  wallet_card: "👛 <b>Гаманець</b> <code>{addr}</code>\nУсього {total}",
  wallet_empty: "👛 <b>Гаманець</b> <code>{addr}</code>\nУ мережі {net} балансів токенів не знайшов.",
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

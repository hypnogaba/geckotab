/** Telegram update handling: commands, pasted text, button presses. */
import { parseRule, type Rule } from "../alerts/price";
import { isPreset, type Preset } from "../alerts/scout";
import {
  coinInfo,
  coinPrices,
  findTokenNetwork,
  getPool,
  search,
  tokenInfo,
  tokenPools,
  tokenPrices,
  topPool,
  walletBalances,
} from "../cg/api";
import { mintRisks } from "../token2022";
import { isId, isSolanaAddress, isEvmAddress, KNOWN_NETWORKS } from "../detect";
import {
  askAmount,
  askAvgPrice,
  editCallback,
  forgetNow,
  forgetPrompt,
  holdCommand,
  holdPrompt,
  nftPrompt,
  nftQuery,
  resolveAsset,
  saveAvg,
  saveHolding,
  settingsCallback,
  maybeAskTz,
  pickTz,
  tzPrompt,
  showEdit,
  showNftById,
  showPortfolio,
  showSettings,
  walletPrompt,
  type HoldKind,
} from "./pf";
import { lookupAllowed, premiumRow, reply, type Ctx } from "./ctx";
import { countManual, ensurePortfolio, getManual } from "../portfolio-db";
import { nftInfo } from "../cg/api";
import {
  addWatch,
  counts,
  setWalletPrefs,
  getUser,
  getWatch,
  kvGet,
  kvSet,
  listWatches,
  removeWatch,
  setUserField,
  tierOf,
  upsertUser,
  useSafetyCheck,
  type User,
} from "../db";
import { detect, pickCoin } from "../detect";
import type { Env } from "../env";
import { esc, NETWORK_NAME, parseTyped, short, usd, usdCompact } from "../format";
import { dateStr, langOf, t } from "../i18n";
import { statsMessage } from "./stats";
import { newReference } from "../pay/solanapay";
import { EVM_NETWORKS, LIMITS, isPremium, networkAllowed } from "../plan";
import { answer, send, type Keyboard } from "./api";
import { backRow, cb, coinCard, menuKeyboard, parseCb, rulePicker, ruleText, tokenCard, walletCard, whalePicker } from "./views";

interface TgFrom {
  id: number;
  username?: string;
  language_code?: string;
  is_bot?: boolean;
}
interface TgMessage {
  message_id: number;
  text?: string;
  chat: { id: number; type: string };
  from?: TgFrom;
}
interface TgCallback {
  id: string;
  data?: string;
  from: TgFrom;
  message?: { message_id: number; chat: { id: number } };
}
export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallback;
}

export async function handleUpdate(env: Env, u: TgUpdate): Promise<void> {
  if (u.callback_query) {
    await onCallback(env, u.callback_query);
    return;
  }
  const m = u.message;
  if (!m?.text || !m.from || m.from.is_bot || m.chat.type !== "private") return;
  const existing = await getUser(env.DB, m.from.id);
  const startRef = /^\/start\s+ref_(\d+)/.exec(m.text)?.[1];
  const user = await upsertUser(env.DB, {
    id: m.from.id,
    chat_id: m.chat.id,
    username: m.from.username ?? null,
    lang: existing?.lang ?? langOf(m.from.language_code),
    ref_by: existing ? existing.ref_by : startRef && Number(startRef) !== m.from.id ? Number(startRef) : null,
  });
  const c: Ctx = { env, user, lang: user.lang, chat: m.chat.id };
  try {
    await onText(c, m.text.trim());
  } catch (e) {
    console.error("onText", e);
    await send(env, c.chat, t(c.lang, "oops"));
  }
}

async function onText(c: Ctx, text: string) {
  const [cmd, ...rest] = text.split(/\s+/);
  const arg = rest.join(" ");
  switch (cmd.toLowerCase().replace(/@\w+$/, "")) {
    case "/start": {
      // Deep link from the website: t.me/<bot>?start=t_<token address> opens that token's card.
      const token = /^t_([A-Za-z0-9]{32,44})$/.exec(arg)?.[1];
      if (token) return paste(c, token);
      return send(c.env, c.chat, t(c.lang, "hello", { fw: LIMITS.free.wallets, fa: LIMITS.free.assets }), menuKeyboard(c.lang));
    }
    case "/menu":
      return send(c.env, c.chat, t(c.lang, "menu"), menuKeyboard(c.lang));
    case "/portfolio":
    case "/p":
      return showPortfolio(c);
    case "/hold":
      return holdCommand(c, arg);
    case "/nft":
      if (!arg) return nftPrompt(c);
      if (!(await lookupAllowed(c))) return;
      return nftNav(c, arg);
    case "/alerts":
      return showSettings(c);
    case "/forget":
      return forgetPrompt(c);
    case "/add":
      return arg ? paste(c, arg) : send(c.env, c.chat, t(c.lang, "add_prompt"));
    case "/check":
      return arg ? paste(c, arg) : send(c.env, c.chat, t(c.lang, "check_prompt"));
    case "/list":
      return showList(c);
    case "/premium":
      return showPremium(c);
    case "/scout":
      return showScout(c);
    case "/pause":
      await setUserField(c.env.DB, c.user.id, "paused", 1);
      return send(c.env, c.chat, t(c.lang, "paused"));
    case "/resume":
      await setUserField(c.env.DB, c.user.id, "paused", 0);
      return send(c.env, c.chat, t(c.lang, "resumed"));
    case "/help":
      return send(c.env, c.chat, t(c.lang, "help"), [backRow(c.lang)]);
    case "/lang":
      return toggleLang(c);
    case "/myid":
      return send(c.env, c.chat, t(c.lang, "myid", { id: c.user.id }));
    case "/stats":
      // Owner only. Anyone else gets the menu, as if the command did not exist.
      if (c.env.OWNER_CHAT_ID && c.chat === Number(c.env.OWNER_CHAT_ID)) return send(c.env, c.chat, await statsMessage(c.env));
      return send(c.env, c.chat, t(c.lang, "menu"), menuKeyboard(c.lang));
  }
  if (c.user.pending) {
    const done = await answerPending(c, text);
    if (done) return;
  }
  return paste(c, text);
}

// ---------- paste flow ----------

async function nftNav(c: Ctx, text: string) {
  const d = detect(text);
  return nftQuery(c, d.type === "nft" ? d.id : null, d.type === "nft" ? d.text : text.slice(0, 64));
}

async function paste(c: Ctx, text: string) {
  const d = detect(text);
  const premium = isPremium(c.user, Date.now());
  if (d.type === "empty") return send(c.env, c.chat, t(c.lang, "menu"), menuKeyboard(c.lang));
  if (!(await lookupAllowed(c))) return;
  switch (d.type) {
    case "nft":
      return nftQuery(c, d.id, d.text);
    case "solana": {
      const info = await tokenInfo(c.env, "solana", d.address);
      if (info.info) return showToken(c, "solana", d.address, info.info);
      return showWallet(c, d.address, "solana");
    }
    case "evm": {
      if (!premium) return send(c.env, c.chat, t(c.lang, "network_locked_evm"), [premiumRow(c.lang)]);
      const net = await findTokenNetwork(c.env, d.address, EVM_NETWORKS);
      if (net) return showToken(c, net, d.address);
      return showWallet(c, d.address, "evm");
    }
    case "gt_token":
      if (!networkAllowed(tierOf(c.user), d.network)) return lockedNetwork(c, d.network);
      return showToken(c, d.network, d.address);
    case "gt_pool": {
      if (!networkAllowed(tierOf(c.user), d.network)) return lockedNetwork(c, d.network);
      const pool = await getPool(c.env, d.network, d.pool);
      if (!pool?.baseTokenAddress) return send(c.env, c.chat, t(c.lang, "not_found", { q: esc(short(d.pool)) }));
      return showToken(c, d.network, pool.baseTokenAddress);
    }
    case "cg_coin":
      return showCoin(c, d.id);
    case "query": {
      const r = await search(c.env, d.text);
      if (!r.coins.length && !r.nfts.length) return send(c.env, c.chat, t(c.lang, "not_found", { q: esc(d.text) }));
      const clear = pickCoin(d.text, r.coins);
      if (clear) return showCoin(c, clear.id);
      if (!r.coins.length && r.nfts.length) return nftQuery(c, null, d.text);
      const kb: Keyboard = r.coins.map((x) => [
        { text: `${x.symbol} · ${x.name}${x.rank ? ` #${x.rank}` : ""}`, callback_data: cb("cs", "cg", x.id) },
      ]);
      for (const n of r.nfts.slice(0, 2)) {
        if (cb("nf", "nft", n.id).length < 64) kb.push([{ text: `🖼 ${n.name}`, callback_data: cb("nf", "nft", n.id) }]);
      }
      kb.push(backRow(c.lang));
      return send(c.env, c.chat, t(c.lang, "pick_coin"), kb);
    }
  }
}

async function lockedNetwork(c: Ctx, network: string) {
  return reply(c, t(c.lang, "network_locked", { net: NETWORK_NAME[network] ?? network }), [premiumRow(c.lang), backRow(c.lang)]);
}


async function showToken(c: Ctx, network: string, address: string, known?: Awaited<ReturnType<typeof tokenInfo>>["info"]) {
  if (!(await useSafetyCheck(c.env.DB, c.user))) {
    return reply(c, t(c.lang, "safety_limit", { max: LIMITS.free.safetyPerDay }), [premiumRow(c.lang), backRow(c.lang)]);
  }
  const [info, pools, risks] = await Promise.all([
    known ? Promise.resolve(known) : tokenInfo(c.env, network, address).then((r) => r.info),
    tokenPools(c.env, network, address),
    network === "solana" ? mintRisks(c.env.SOLANA_RPC, address) : Promise.resolve([]),
  ]);
  if (!info) return reply(c, t(c.lang, "not_found", { q: esc(short(address)) }));
  const pool = topPool(pools.pools);
  await kvSet(c.env.DB, `sym:${network}:${address}`, JSON.stringify({ sym: info.symbol, pool: pool?.address ?? null }));
  const card = tokenCard(c.lang, info, pool, risks);
  return reply(c, card.text, card.keyboard);
}

async function showCoin(c: Ctx, id: string) {
  const coin = await coinInfo(c.env, id);
  if (!coin.ok) return reply(c, t(c.lang, "not_found", { q: esc(id) }));
  await kvSet(c.env.DB, `sym:cg:${id}`, JSON.stringify({ sym: coin.symbol, pool: null }));
  const card = coinCard(c.lang, coin);
  return reply(c, card.text, card.keyboard);
}

/** network "evm" means: look across all EVM networks and offer the ones with holdings. */
async function showWallet(c: Ctx, address: string, network: string) {
  const nets = network === "evm" ? [...EVM_NETWORKS] : [network];
  const r = await walletBalances(c.env, address, nets);
  const byNet = new Map<string, number>();
  for (const b of r.balances) {
    const n = b.network || nets[0];
    byNet.set(n, (byNet.get(n) ?? 0) + (b.valueUsd ?? 0));
  }
  const watchNets = network === "evm" ? [...byNet.entries()].sort((a, b) => b[1] - a[1]).map(([n]) => n) : [network];
  const card = walletCard(c.lang, address, watchNets[0] ?? nets[0], r.totalUsd, r.balances, watchNets.length ? watchNets : [nets[0]]);
  return reply(c, card.text, card.keyboard);
}

// ---------- list, premium, scout, language ----------

async function showList(c: Ctx) {
  const ws = await listWatches(c.env.DB, c.user.id);
  if (!ws.length) return reply(c, t(c.lang, "list_empty"), [backRow(c.lang)]);
  const tier = tierOf(c.user);
  const n = counts(ws);
  const head = t(c.lang, "list_title", {
    tier: tier === "premium" && c.user.premium_until ? t(c.lang, "tier_premium", { date: dateStr(c.lang, c.user.premium_until) }) : t(c.lang, tier === "premium" ? "premium_tag" : "tier_free"),
    w: n.wallets,
    wmax: LIMITS[tier].wallets,
    a: n.assets,
    amax: LIMITS[tier].assets,
    nf: n.nfts,
    nmax: LIMITS[tier].nfts,
  });
  const lines = ws.map((w) => {
    const icon = w.kind === "wallet" ? (w.mine ? "💼" : "👛") : w.kind === "nft" ? "🖼" : "🔔";
    const net = w.network === "cg" || w.network === "nft" ? "" : ` · ${NETWORK_NAME[w.network] ?? w.network}`;
    const name = w.kind === "wallet" ? `<code>${short(w.target)}</code>` : `<b>${esc(w.label ?? w.target)}</b>`;
    const rule = w.kind === "wallet" ? "" : ` · ${ruleText(c.lang, parseRule(w.rule))}`;
    return `${icon} ${name}${net}${rule}`;
  });
  const kb: Keyboard = [];
  for (let i = 0; i < ws.length; i += 3) {
    kb.push(ws.slice(i, i + 3).map((w) => ({ text: `✖ ${w.kind === "wallet" ? short(w.target) : (w.label ?? w.target).slice(0, 12)}`, callback_data: `rm|${w.id}` })));
  }
  kb.push(backRow(c.lang));
  return reply(c, [head, "", ...lines].join("\n"), kb);
}

async function showPremium(c: Ctx) {
  const price = c.env.PREMIUM_PRICE_USDC;
  const days = c.env.PREMIUM_DAYS;
  const active = isPremium(c.user, Date.now());
  const head =
    active && c.user.premium_until
      ? t(c.lang, "premium_active", { date: dateStr(c.lang, c.user.premium_until), days })
      : active
        ? t(c.lang, "premium_tag")
        : "";
  const soon = c.env.MERCHANT_WALLET ? "" : t(c.lang, "pay_unset");
  const body = [head, t(c.lang, "premium_pitch", { price, days }), soon].filter(Boolean).join("\n\n");
  const kb: Keyboard = c.env.MERCHANT_WALLET ? [[{ text: t(c.lang, "btn_pay", { price }), callback_data: "pay" }]] : [];
  kb.push(backRow(c.lang));
  return reply(c, body, kb);
}

async function startPayment(c: Ctx) {
  if (!c.env.MERCHANT_WALLET || !c.env.PUBLIC_URL) return reply(c, t(c.lang, "pay_unset"), [backRow(c.lang)]);
  // One open link per user: pressing Pay again reuses it, so nobody can flood the payment checks.
  const open = await c.env.DB.prepare("SELECT reference FROM payments WHERE user_id = ? AND status = 'pending' AND amount = ? AND created_at > ? ORDER BY created_at DESC LIMIT 1")
    .bind(c.user.id, c.env.PREMIUM_PRICE_USDC, Date.now() - 20 * 3_600_000)
    .first<{ reference: string }>();
  const ref = open?.reference ?? newReference();
  if (!open) {
    await c.env.DB.prepare("INSERT INTO payments (reference, user_id, amount, created_at) VALUES (?, ?, ?, ?)")
      .bind(ref, c.user.id, c.env.PREMIUM_PRICE_USDC, Date.now())
      .run();
  }
  const url = `${c.env.PUBLIC_URL}/pay?r=${ref}`;
  return send(c.env, c.chat, t(c.lang, "pay_intro", { price: c.env.PREMIUM_PRICE_USDC, days: c.env.PREMIUM_DAYS }), [
    [{ text: t(c.lang, "btn_pay", { price: c.env.PREMIUM_PRICE_USDC }), url }],
    [{ text: t(c.lang, "btn_paid"), callback_data: `pc|${ref}` }],
  ]);
}

async function showScout(c: Ctx) {
  const premium = isPremium(c.user, Date.now());
  const cur = await c.env.DB.prepare("SELECT preset FROM scout_filters WHERE user_id = ?").bind(c.user.id).first<{ preset: string }>();
  if (!premium) {
    const last = await kvGet(c.env.DB, "scout:last");
    const sample = last ? "\n\n" + t(c.lang, "scout_locked") + "\n\n" + last : "\n\n" + t(c.lang, "premium_only");
    return reply(c, t(c.lang, "scout_pick") + sample, [premiumRow(c.lang), backRow(c.lang)]);
  }
  const presetName = (p: string) => t(c.lang, `btn_${p}` as "btn_careful");
  const now = cur ? "\n\n" + t(c.lang, "scout_now", { preset: presetName(cur.preset) }) : "";
  return reply(c, t(c.lang, "scout_pick") + now, [
    (["careful", "balanced", "degen"] as Preset[]).map((p) => ({ text: (cur?.preset === p ? "✓ " : "") + presetName(p), callback_data: `sc|${p}` })),
    [{ text: t(c.lang, "btn_off"), callback_data: "sc|off" }],
    backRow(c.lang),
  ]);
}

async function toggleLang(c: Ctx) {
  const lang = c.lang === "uk" ? "en" : "uk";
  await setUserField(c.env.DB, c.user.id, "lang", lang);
  c.lang = lang;
  return reply(c, t(lang, "lang_set") + "\n\n" + t(lang, "menu"), menuKeyboard(lang));
}

// ---------- watches ----------

async function symOf(env: Env, network: string, target: string): Promise<{ sym: string; pool: string | null }> {
  const v = await kvGet(env.DB, `sym:${network}:${target}`);
  if (v) return JSON.parse(v);
  return { sym: network === "cg" ? target.toUpperCase() : short(target), pool: null };
}

async function currentPrice(env: Env, network: string, target: string): Promise<number | null> {
  if (network === "nft") return (await nftInfo(env, target))?.floorUsd ?? null;
  if (network === "cg") return (await coinPrices(env, [target])).prices.get(target)?.price ?? null;
  return (await tokenPrices(env, network, [target])).prices.get(target)?.price ?? null;
}

/** Check limits for a NEW watch. Returns an error text or null. */
async function limitError(c: Ctx, kind: "wallet" | "asset" | "nft", network: string, isNew: boolean, target = ""): Promise<string | null> {
  const tier = tierOf(c.user);
  if (kind !== "nft" && !networkAllowed(tier, network)) return t(c.lang, "network_locked", { net: NETWORK_NAME[network] ?? network });
  if (!isNew) return null;
  const n = counts(await listWatches(c.env.DB, c.user.id));
  if (kind === "wallet" && n.wallets >= LIMITS[tier].wallets)
    return t(c.lang, "limit_wallets", { n: n.wallets, max: LIMITS[tier].wallets, pmax: LIMITS.premium.wallets });
  if (kind === "nft") {
    // One limit for collections watched or held, the same count as the holdings flow.
    if (await getManual(c.env.DB, c.user.id, "nft", "nft", target)) return null;
    const nf = (await countManual(c.env.DB, c.user.id)).nfts;
    if (nf >= LIMITS[tier].nfts) return t(c.lang, "limit_nfts", { n: nf, max: LIMITS[tier].nfts, pmax: LIMITS.premium.nfts });
  }
  if (kind === "asset" && n.assets >= LIMITS[tier].assets)
    return t(c.lang, "limit_assets", { n: n.assets, max: LIMITS[tier].assets, pmax: LIMITS.premium.assets });
  return null;
}

async function setAssetRule(c: Ctx, network: string, target: string, patch: Rule) {
  const kind = network === "cg" ? "coin" : network === "nft" ? "nft" : "token";
  const existing = await getWatch(c.env.DB, c.user.id, kind, network, target);
  const err = await limitError(c, kind === "nft" ? "nft" : "asset", network, !existing, target);
  if (err) return reply(c, err, [premiumRow(c.lang), backRow(c.lang)]);
  const { sym, pool } = await symOf(c.env, network, target);
  const price = await currentPrice(c.env, network, target);
  const rule: Rule = { ...parseRule(existing?.rule), ...patch };
  await addWatch(
    c.env.DB,
    { user_id: c.user.id, kind, network, target, label: sym, rule, ref_price: price },
    isPremium(c.user, Date.now()),
  );
  if (pool && kind === "token") {
    await c.env.DB.prepare("UPDATE targets SET pool = COALESCE(pool, ?) WHERE kind = 'token' AND network = ? AND target = ?")
      .bind(pool, network, target)
      .run();
  }
  return reply(c, t(c.lang, "watch_added", { sym: esc(sym), rule: ruleText(c.lang, rule), price: usd(price) }), [
    [{ text: t(c.lang, "btn_list"), callback_data: "ls" }],
    backRow(c.lang),
  ]);
}

async function watchWallet(c: Ctx, network: string, address: string, mine = false) {
  const existing = await getWatch(c.env.DB, c.user.id, "wallet", network, address);
  const err = await limitError(c, "wallet", network, !existing);
  if (err) return reply(c, err, [premiumRow(c.lang), backRow(c.lang)]);
  const premium = isPremium(c.user, Date.now());
  const lim = premium ? LIMITS.premium : LIMITS.free;
  await addWatch(
    c.env.DB,
    { user_id: c.user.id, kind: "wallet", network, target: address, label: short(address), rule: {}, ref_price: null, mine },
    premium,
  );
  if (mine) await ensurePortfolio(c.env.DB, c.user.id, c.lang);
  const w = await getWatch(c.env.DB, c.user.id, "wallet", network, address);
  const vars = {
    addr: esc(short(address)),
    net: NETWORK_NAME[network] ?? network,
    min: lim.walletEveryMin,
    snap: lim.snapEveryMin >= 60 ? t(c.lang, "hours", { n: lim.snapEveryMin / 60 }) : t(c.lang, "minutes", { n: lim.snapEveryMin }),
  };
  const kb: Keyboard = [];
  const MIN_LABEL: Record<number, string> = { 1: "$1", 100: "$100", 1000: "$1K", 10000: "$10K" };
  if (w) kb.push([1, 100, 1000, 10000].map((v) => ({ text: `${(w.min_usd ?? 1) === v ? "✓ " : ""}< ${MIN_LABEL[v]}`, callback_data: `mv|${w.id}|${v}` })));
  kb.push(mine ? [{ text: t(c.lang, "btn_portfolio"), callback_data: "pf" }] : [{ text: t(c.lang, "btn_list"), callback_data: "ls" }]);
  kb.push(backRow(c.lang));
  await reply(c, t(c.lang, mine ? "wallet_added_mine" : "wallet_added", vars) + "\n\n" + t(c.lang, "min_prompt", { addr: esc(short(address)) }), kb);
  if (mine) await maybeAskTz(c);
}

type Pending =
  | { k: "above" | "below"; n: string; t: string }
  | { k: "amount"; kind: HoldKind; n: string; t: string; s: string }
  | { k: "avg"; id: number; s: string }
  | { k: "hold" }
  | { k: "nft" };

async function answerPending(c: Ctx, text: string): Promise<boolean> {
  let p: Pending;
  try {
    p = JSON.parse(c.user.pending!);
  } catch {
    await setUserField(c.env.DB, c.user.id, "pending", null);
    return false;
  }
  await setUserField(c.env.DB, c.user.id, "pending", null);
  // Questions that take text, not a number.
  if (p.k === "hold") {
    if (!(await lookupAllowed(c))) return true;
    const a = await resolveAsset(c, text);
    if (a) await askAmount(c, a);
    return true;
  }
  if (p.k === "nft") {
    if (!(await lookupAllowed(c))) return true;
    await nftNav(c, text);
    return true;
  }
  const value = parseTyped(text);
  if (value === null || (p.k !== "amount" && value <= 0)) return false; // not an answer: treat it as a new paste
  if (p.k === "amount") {
    await saveHolding(c, { kind: p.kind, network: p.n, target: p.t, sym: p.s }, value, null, true);
    return true;
  }
  if (p.k === "avg") {
    await saveAvg(c, p.id, p.s, value);
    return true;
  }
  await setAssetRule(c, p.n, p.t, p.k === "above" ? { above: value } : { below: value });
  return true;
}

/** Callback targets come from our own buttons, but check them anyway before they reach an API path. */
function validTarget(network: string | undefined, target: string | undefined): boolean {
  if (!network || !target) return false;
  if (network === "cg" || network === "nft") return isId(target);
  if (network === "solana") return isSolanaAddress(target);
  return KNOWN_NETWORKS.includes(network) && isEvmAddress(target);
}

// ---------- callbacks ----------

async function onCallback(env: Env, q: TgCallback) {
  const user = await getUser(env.DB, q.from.id);
  if (!user || !q.message) {
    await answer(env, q.id);
    return;
  }
  const c: Ctx = { env, user, lang: user.lang, chat: q.message.chat.id, editId: q.message.message_id };
  const { action, network, target, extra } = parseCb(q.data ?? "");
  const premium = isPremium(user, Date.now());
  await answer(env, q.id);
  const parts = (q.data ?? "").split("|");
  // Actions that carry a network and a target must carry valid ones.
  if (["al", "pr", "pa", "pb", "wh", "wv", "iw", "ww", "wm", "cs", "tk", "hd", "nf", "nh"].includes(action) && !validTarget(network, target)) return;
  // Actions that spend CoinGecko calls go through the same per-user limit as typed lookups.
  if (["iw", "cs", "tk", "hd", "nf", "nh", "pa", "pb"].includes(action) && !(await lookupAllowed(c))) return;
  try {
    switch (action) {
      case "pf":
        return showPortfolio(c);
      case "pfa":
        return holdPrompt(c);
      case "pfn":
        return nftPrompt(c);
      case "pfw":
        return walletPrompt(c);
      case "ps":
        return showSettings(c);
      case "ph":
      case "pm":
      case "pz":
        return settingsCallback(c, action, parts[1] ?? "");
      case "pe":
        return showEdit(c);
      case "mr":
      case "me":
        return editCallback(c, action, Number(parts[1]));
      case "sk":
        await setUserField(env.DB, user.id, "pending", null);
        await showPortfolio({ ...c, editId: undefined });
        return maybeAskTz(c);
      case "tz":
        return pickTz(c, parts[1] ?? "");
      case "tzp":
        return tzPrompt(c, true);
      case "hd": {
        c.editId = undefined;
        if (network !== "cg" && !networkAllowed(tierOf(user), network!)) return lockedNetwork(c, network!);
        const { sym } = await symOf(env, network!, target!);
        const kind: HoldKind = network === "cg" ? "coin" : "token";
        // A coin picked from a list has no cached symbol yet: ask the API once.
        if (kind === "coin" && sym === target!.toUpperCase()) {
          const coin = await coinInfo(env, target!);
          if (coin.ok) return askAmount(c, { kind, network: "cg", target: coin.id, sym: coin.symbol });
        }
        return askAmount(c, { kind, network: network!, target: target!, sym });
      }
      case "nf":
        c.editId = undefined;
        return showNftById(c, target!);
      case "nh": {
        c.editId = undefined;
        const n = await nftInfo(env, target!);
        if (!n) return;
        return askAmount(c, { kind: "nft", network: "nft", target: n.id, sym: n.name });
      }
      case "wm":
        return watchWallet(c, network!, target!, true);
      case "mv": {
        const id = Number(parts[1]);
        const v = Number(parts[2]);
        if (!Number.isInteger(id) || ![1, 100, 1000, 10000].includes(v)) return;
        const w = (await listWatches(env.DB, user.id)).find((x) => x.id === id && x.kind === "wallet");
        if (!w) return;
        await setWalletPrefs(env.DB, user.id, id, { min_usd: v });
        return reply(c, t(c.lang, "min_set", { usd: usd(v).replace(/\.00$/, ""), addr: esc(short(w?.target ?? "")) }), [backRow(c.lang)]);
      }
      case "fg":
        return forgetNow(c);
      case "m":
        return reply(c, t(c.lang, "menu"), menuKeyboard(c.lang));
      case "add":
        return send(env, c.chat, t(c.lang, "add_prompt"));
      case "chk":
        return send(env, c.chat, t(c.lang, "check_prompt"));
      case "ls":
        return showList(c);
      case "rm":
        await removeWatch(env.DB, user.id, Number(network ?? q.data?.split("|")[1]));
        return showList(c);
      case "prem":
        return showPremium(c);
      case "pay":
        return startPayment(c);
      case "pc": {
        const ref = parts[1] ?? "";
        if (!isSolanaAddress(ref)) return;
        const { checkPayment } = await import("../scheduler");
        const ok = await checkPayment(env, ref);
        if (!ok) await send(env, c.chat, t(c.lang, "pay_waiting"));
        return;
      }
      case "sc": {
        const preset = q.data!.split("|")[1];
        if (!preset) return showScout(c);
        if (!premium) return showScout(c);
        if (preset === "off") {
          await env.DB.prepare("DELETE FROM scout_filters WHERE user_id = ?").bind(user.id).run();
          return reply(c, t(c.lang, "scout_off"), [backRow(c.lang)]);
        }
        if (!isPreset(preset)) return;
        await env.DB.prepare("INSERT INTO scout_filters (user_id, preset) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET preset = excluded.preset")
          .bind(user.id, preset)
          .run();
        return reply(c, t(c.lang, "scout_on", { preset: t(c.lang, `btn_${preset}` as "btn_careful") }), [backRow(c.lang)]);
      }
      case "lang":
        return toggleLang(c);
      case "help":
        return reply(c, t(c.lang, "help"), [backRow(c.lang)]);
      case "al": {
        const { sym } = await symOf(env, network!, target!);
        const v = rulePicker(c.lang, network!, target!, sym);
        return send(env, c.chat, v.text, v.keyboard);
      }
      case "pr": {
        const p = Number(extra);
        if (![5, 10, 20].includes(p)) return;
        return setAssetRule(c, network!, target!, { pct: p });
      }
      case "pa":
      case "pb": {
        const k = action === "pa" ? "above" : "below";
        const price = await currentPrice(env, network!, target!);
        await setUserField(env.DB, user.id, "pending", JSON.stringify({ k, n: network, t: target }));
        const ex = price ? usd(price * (k === "above" ? 1.2 : 0.8)).replace("$", "") : "1.5";
        return send(env, c.chat, t(c.lang, k === "above" ? "ask_above" : "ask_below", { ex }));
      }
      case "wh":
        if (!premium) return send(env, c.chat, t(c.lang, "premium_only"), [premiumRow(c.lang)]);
        return send(env, c.chat, whalePicker(c.lang, network!, target!).text, whalePicker(c.lang, network!, target!).keyboard);
      case "wv":
        if (!premium) return send(env, c.chat, t(c.lang, "premium_only"), [premiumRow(c.lang)]);
        if (![1000, 5000, 20000, 100000].includes(Number(extra))) return;
        return setAssetRule(c, network!, target!, { whaleUsd: Number(extra) });
      case "iw":
        c.editId = undefined;
        return showWallet(c, target!, network!);
      case "ww":
        return watchWallet(c, network!, target!);
      case "cs":
        return showCoin(c, target!);
      case "tk":
        c.editId = undefined;
        if (!networkAllowed(tierOf(user), network!)) return lockedNetwork(c, network!);
        return showToken(c, network!, target!);
    }
  } catch (e) {
    console.error("callback", action, e);
    await send(env, c.chat, t(c.lang, "oops"));
  }
}

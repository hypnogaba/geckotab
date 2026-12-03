/** Portfolio flows in the bot: the card, manual holdings, NFT collections, alert settings, /forget. */
import { coinInfo, findTokenNetwork, nftInfo, search, tokenInfo } from "../cg/api";
import { getWatch, kvSet, setUserField } from "../db";
import { detect, isId, pickCoin } from "../detect";
import { amount as fmtAmount, esc, NETWORK_NAME, pct, usd, usdCompact, parseTyped } from "../format";
import { t } from "../i18n";
import { EVM_NETWORKS, LIMITS, isPremium, networkAllowed, tier } from "../plan";
import {
  countManual,
  ensurePortfolio,
  forgetUser,
  getManual,
  getPortfolio,
  listManual,
  loadItems,
  removeManual,
  setManualAvg,
  setPortfolioField,
  claimTzQuestion,
  setTz,
  upsertManual,
} from "../portfolio-db";
import { send, type Keyboard } from "./api";
import { lookupAllowed, premiumRow, reply, type Ctx } from "./ctx";
import { portfolioText } from "./portfolio-views";
import { tzChoices } from "../portfolio";
import { backRow, cb, sourceLine } from "./views";

export type HoldKind = "coin" | "token" | "nft";
export interface Asset {
  kind: HoldKind;
  network: string;
  target: string;
  sym: string;
}

const pfRow = (lang: string) => [{ text: t(lang, "btn_portfolio"), callback_data: "pf" }];

function every(lang: string, min: number): string {
  return min >= 60 ? t(lang, "hours", { n: Math.round(min / 60) }) : t(lang, "minutes", { n: min });
}

// ---------- card ----------

export async function showPortfolio(c: Ctx) {
  await ensurePortfolio(c.env.DB, c.user.id, c.lang);
  const items = await loadItems(c.env.DB, c.user.id);
  let text = portfolioText(c.lang, items);
  if (items.some((i) => i.source === "wallet")) {
    const lim = isPremium(c.user, Date.now()) ? LIMITS.premium : LIMITS.free;
    text += "\n\n<i>" + t(c.lang, "pf_wallet_note", { snap: every(c.lang, lim.snapEveryMin) }) + "</i>";
  }
  const kb: Keyboard = [
    [
      { text: t(c.lang, "btn_add_coin"), callback_data: "pfa" },
      { text: t(c.lang, "btn_add_nft"), callback_data: "pfn" },
    ],
    [
      { text: t(c.lang, "btn_add_wallet"), callback_data: "pfw" },
      { text: t(c.lang, "btn_pf_alerts"), callback_data: "ps" },
    ],
    [
      { text: t(c.lang, "btn_edit"), callback_data: "pe" },
      { text: t(c.lang, "btn_refresh"), callback_data: "pf" },
    ],
    backRow(c.lang),
  ];
  return reply(c, text, kb);
}

export async function holdPrompt(c: Ctx) {
  await setUserField(c.env.DB, c.user.id, "pending", JSON.stringify({ k: "hold" }));
  return send(c.env, c.chat, t(c.lang, "hold_prompt"));
}

export async function nftPrompt(c: Ctx) {
  await setUserField(c.env.DB, c.user.id, "pending", JSON.stringify({ k: "nft" }));
  return send(c.env, c.chat, t(c.lang, "nft_prompt"));
}

export function walletPrompt(c: Ctx) {
  return send(c.env, c.chat, t(c.lang, "wallet_prompt"));
}

// ---------- resolving what the user holds ----------

/**
 * Turn typed text into one asset. Sends a pick list (buttons with `pickAction`) or an error and
 * returns null when it cannot decide.
 */
export async function resolveAsset(c: Ctx, text: string, pickAction = "hd"): Promise<Asset | null> {
  const d = detect(text);
  const premium = isPremium(c.user, Date.now());
  switch (d.type) {
    case "solana": {
      const info = (await tokenInfo(c.env, "solana", d.address)).info;
      if (!info) {
        await send(c.env, c.chat, t(c.lang, "hold_not_token"));
        return null;
      }
      return { kind: "token", network: "solana", target: d.address, sym: info.symbol || "?" };
    }
    case "evm": {
      if (!premium) {
        await send(c.env, c.chat, t(c.lang, "network_locked_evm"), [premiumRow(c.lang)]);
        return null;
      }
      const net = await findTokenNetwork(c.env, d.address, EVM_NETWORKS);
      const info = net ? (await tokenInfo(c.env, net, d.address)).info : null;
      if (!net || !info) {
        await send(c.env, c.chat, t(c.lang, "hold_not_token"));
        return null;
      }
      return { kind: "token", network: net, target: d.address, sym: info.symbol || "?" };
    }
    case "gt_token": {
      if (!networkAllowed(tier(c.user, Date.now()), d.network)) {
        await send(c.env, c.chat, t(c.lang, "network_locked", { net: NETWORK_NAME[d.network] ?? d.network }), [premiumRow(c.lang)]);
        return null;
      }
      const info = (await tokenInfo(c.env, d.network, d.address)).info;
      if (!info) {
        await send(c.env, c.chat, t(c.lang, "hold_not_token"));
        return null;
      }
      return { kind: "token", network: d.network, target: d.address, sym: info.symbol || "?" };
    }
    case "cg_coin": {
      const coin = await coinInfo(c.env, d.id);
      if (!coin.ok) break;
      return { kind: "coin", network: "cg", target: coin.id, sym: coin.symbol };
    }
    case "nft": {
      const n = await findNft(c, d.id, d.text, "nh");
      return n ? { kind: "nft", network: "nft", target: n.id, sym: n.name } : null;
    }
    case "query": {
      const r = await search(c.env, d.text);
      const clear = pickCoin(d.text, r.coins);
      if (clear) return { kind: "coin", network: "cg", target: clear.id, sym: clear.symbol };
      if (r.coins.length) {
        const kb: Keyboard = r.coins.map((x) => [{ text: `${x.symbol} · ${x.name}${x.rank ? ` #${x.rank}` : ""}`, callback_data: cb(pickAction, "cg", x.id) }]);
        kb.push(backRow(c.lang));
        await send(c.env, c.chat, t(c.lang, "hold_pick"), kb);
        return null;
      }
      break;
    }
    default:
      await send(c.env, c.chat, t(c.lang, "hold_usage"));
      return null;
  }
  await send(c.env, c.chat, t(c.lang, "not_found", { q: esc(text.slice(0, 64)) }));
  return null;
}

async function limitFor(c: Ctx, kind: HoldKind, network: string, target: string): Promise<string | null> {
  if (await getManual(c.env.DB, c.user.id, kind, network, target)) return null;
  // A collection with a floor alert already counts toward the NFT limit.
  if (kind === "nft" && (await getWatch(c.env.DB, c.user.id, "nft", "nft", target))) return null;
  const tr = tier(c.user, Date.now());
  const n = await countManual(c.env.DB, c.user.id);
  if (kind === "nft" && n.nfts >= LIMITS[tr].nfts) return t(c.lang, "limit_nfts", { n: n.nfts, max: LIMITS[tr].nfts, pmax: LIMITS.premium.nfts });
  if (kind !== "nft" && n.manual >= LIMITS[tr].manual)
    return t(c.lang, "limit_manual", { n: n.manual, max: LIMITS[tr].manual, pmax: LIMITS.premium.manual });
  return null;
}

/** "How many?" for an asset the user holds. */
export async function askAmount(c: Ctx, a: Asset) {
  const err = await limitFor(c, a.kind, a.network, a.target);
  if (err) return send(c.env, c.chat, err, [premiumRow(c.lang), pfRow(c.lang)]);
  await kvSet(c.env.DB, `sym:${a.network}:${a.target}`, JSON.stringify({ sym: a.sym, pool: null }));
  await setUserField(c.env.DB, c.user.id, "pending", JSON.stringify({ k: "amount", kind: a.kind, n: a.network, t: a.target, s: a.sym }));
  return send(c.env, c.chat, t(c.lang, a.kind === "nft" ? "ask_nft_amount" : "ask_amount", { sym: esc(a.sym), name: esc(a.sym) }));
}

/** Save an amount. Zero removes the holding. Coins and tokens then get the optional buy price question. */
export async function saveHolding(c: Ctx, a: Asset, amount: number, avg: number | null, askAvg: boolean) {
  const existing = await getManual(c.env.DB, c.user.id, a.kind, a.network, a.target);
  if (amount === 0) {
    if (existing) await removeManual(c.env.DB, c.user.id, existing.id);
    return send(c.env, c.chat, t(c.lang, "hold_removed", { sym: esc(a.sym) }), [pfRow(c.lang)]);
  }
  const err = await limitFor(c, a.kind, a.network, a.target);
  if (err) return send(c.env, c.chat, err, [premiumRow(c.lang), pfRow(c.lang)]);
  await upsertManual(c.env.DB, { user_id: c.user.id, kind: a.kind, network: a.network, asset: a.target, symbol: a.sym, amount, avg_price: avg });
  await ensurePortfolio(c.env.DB, c.user.id, c.lang);
  if (askAvg && a.kind !== "nft" && avg === null) {
    const row = await getManual(c.env.DB, c.user.id, a.kind, a.network, a.target);
    if (row) return askAvgPrice(c, row.id, a.sym);
  }
  const avgText = avg !== null ? t(c.lang, "hold_avg", { avg: usd(avg) }) : "";
  await send(c.env, c.chat, t(c.lang, "hold_saved", { amt: fmtAmount(amount), sym: esc(a.sym), avg: avgText }), [pfRow(c.lang)]);
  return maybeAskTz(c);
}

export async function askAvgPrice(c: Ctx, id: number, sym: string) {
  await setUserField(c.env.DB, c.user.id, "pending", JSON.stringify({ k: "avg", id, s: sym }));
  return send(c.env, c.chat, t(c.lang, "ask_avg", { sym: esc(sym) }), [[{ text: t(c.lang, "btn_skip"), callback_data: "sk" }]]);
}

export async function saveAvg(c: Ctx, id: number, sym: string, avg: number) {
  await setManualAvg(c.env.DB, c.user.id, id, avg);
  const row = (await listManual(c.env.DB, c.user.id)).find((r) => r.id === id);
  await send(
    c.env,
    c.chat,
    t(c.lang, "hold_saved", { amt: row ? fmtAmount(row.amount) : "", sym: esc(row?.symbol ?? sym), avg: t(c.lang, "hold_avg", { avg: usd(avg) }) }),
    [pfRow(c.lang)],
  );
  return maybeAskTz(c);
}

/** /hold BTC 0.5 @ 60000 */
export async function holdCommand(c: Ctx, arg: string) {
  if (!arg.trim()) return holdPrompt(c);
  const [left, right] = arg.split("@");
  const parts = left.trim().split(/\s+/);
  const assetText = parts[0];
  // Exactly "asset amount": "/hold SOL 10 60" (a forgotten @) must not become 1060 SOL.
  const amount = parts.length === 2 ? parseTyped(parts[1]) : null;
  const avg = right !== undefined ? parseTyped(right) : null;
  if (amount === null || amount < 0 || (right !== undefined && (avg === null || avg <= 0))) return send(c.env, c.chat, t(c.lang, "hold_usage"));
  if (!(await lookupAllowed(c))) return;
  const a = await resolveAsset(c, assetText);
  if (!a) return;
  return saveHolding(c, a, amount, avg, false);
}

// ---------- NFT ----------

/** Find one collection by id or text. Sends a pick list (`pickAction`) or "not found" and returns null otherwise. */
async function findNft(c: Ctx, id: string | null, text: string, pickAction: string) {
  if (id && isId(id)) {
    const n = await nftInfo(c.env, id);
    if (n) return n;
  }
  const r = await search(c.env, text);
  const q = text.toLowerCase().replace(/\s+/g, "");
  const exact = r.nfts.filter((n) => n.name.toLowerCase().replace(/\s+/g, "") === q || n.id === q);
  const pick = r.nfts.length === 1 ? r.nfts : exact.length === 1 ? exact : [];
  if (pick.length === 1) {
    const n = await nftInfo(c.env, pick[0].id);
    if (n) return n;
  }
  if (r.nfts.length > 1) {
    const kb: Keyboard = r.nfts
      .filter((n) => cb(pickAction, "nft", n.id).length < 64)
      .map((n) => [{ text: `🖼 ${n.name}${n.symbol ? ` (${n.symbol})` : ""}`, callback_data: cb(pickAction, "nft", n.id) }]);
    kb.push(backRow(c.lang));
    await send(c.env, c.chat, t(c.lang, "nft_pick"), kb);
    return null;
  }
  await send(c.env, c.chat, t(c.lang, "nft_not_found", { q: esc(text.slice(0, 64)) }));
  return null;
}

export async function nftQuery(c: Ctx, id: string | null, text: string) {
  const n = await findNft(c, id, text, "nf");
  if (n) return showNftCard(c, n);
}

export async function showNftById(c: Ctx, id: string) {
  if (!isId(id)) return;
  const n = await nftInfo(c.env, id);
  if (!n) return reply(c, t(c.lang, "nft_not_found", { q: esc(id) }), [backRow(c.lang)]);
  return showNftCard(c, n);
}

async function showNftCard(c: Ctx, n: NonNullable<Awaited<ReturnType<typeof nftInfo>>>) {
  await kvSet(c.env.DB, `sym:nft:${n.id}`, JSON.stringify({ sym: n.name, pool: null }));
  const text = [
    t(c.lang, "nft_card", {
      name: esc(n.name),
      sym: n.symbol ? ` (${esc(n.symbol)})` : "",
      floor: usd(n.floorUsd),
      native: n.floorNative !== null ? ` (${fmtAmount(n.floorNative)} ${esc(n.nativeSymbol)})` : "",
      chg: pct(n.change24h),
      chg7: pct(n.change7d),
      owners: n.owners !== null ? n.owners.toLocaleString("en-US") : "n/a",
      supply: n.supply !== null ? n.supply.toLocaleString("en-US") : "n/a",
    }),
    `<i>${t(c.lang, "not_advice")}</i>`,
    sourceLine(c.lang, "cg"),
  ].join("\n");
  const kb: Keyboard = [];
  if (cb("al", "nft", n.id).length < 64) {
    kb.push([
      { text: t(c.lang, "btn_floor_alert"), callback_data: cb("al", "nft", n.id) },
      { text: t(c.lang, "btn_hold"), callback_data: cb("nh", "nft", n.id) },
    ]);
  }
  kb.push([{ text: t(c.lang, "btn_chart"), url: `https://www.coingecko.com/en/nft/${encodeURIComponent(n.id)}` }]);
  kb.push(backRow(c.lang));
  return reply(c, text, kb);
}

// ---------- edit manual holdings ----------

export async function showEdit(c: Ctx) {
  const rows = await listManual(c.env.DB, c.user.id);
  if (!rows.length) return reply(c, t(c.lang, "edit_empty"), [pfRow(c.lang)]);
  const kb: Keyboard = rows.slice(0, 40).map((r) => {
    const label = `${r.symbol.slice(0, 14)} ${fmtAmount(r.amount)}`;
    const row = [{ text: `✖ ${label}`, callback_data: `mr|${r.id}` }];
    if (r.kind !== "nft") row.push({ text: `💲 ${r.avg_price ? usdCompact(r.avg_price) : r.symbol.slice(0, 10)}`, callback_data: `me|${r.id}` });
    return row;
  });
  kb.push(pfRow(c.lang));
  return reply(c, t(c.lang, "edit_title"), kb);
}

export async function editCallback(c: Ctx, action: "mr" | "me", id: number) {
  if (!Number.isInteger(id)) return;
  if (action === "mr") {
    await removeManual(c.env.DB, c.user.id, id);
    return showEdit(c);
  }
  const row = (await listManual(c.env.DB, c.user.id)).find((r) => r.id === id);
  if (row) return askAvgPrice(c, row.id, row.symbol);
}

// ---------- alert settings ----------

function tzText(tz: number): string {
  const sign = tz < 0 ? "−" : "+";
  const a = Math.abs(tz);
  return `${sign}${Math.floor(a / 60)}${a % 60 ? ":" + String(a % 60).padStart(2, "0") : ""}`;
}

const hh = (h: number) => `${String(h).padStart(2, "0")}:00`;

/** "What time is it for you?" with one button per local time; the tapped button carries the offset. */
export async function tzPrompt(c: Ctx, edit = false) {
  await ensurePortfolio(c.env.DB, c.user.id, c.lang);
  const p = (await getPortfolio(c.env.DB, c.user.id))!;
  const choices = tzChoices(Date.now());
  const kb: Keyboard = [];
  for (let i = 0; i < choices.length; i += 4)
    kb.push(choices.slice(i, i + 4).map((x) => ({ text: `${x.tz === p.tz ? "✓ " : ""}${x.label}`, callback_data: `tz|${x.tz}` })));
  kb.push([{ text: t(c.lang, "btn_pf_alerts"), callback_data: "ps" }]);
  const text = t(c.lang, "tz_ask", { hour: hh(p.digest_hour ?? 9) });
  return edit ? reply(c, text, kb) : send(c.env, c.chat, text, kb);
}

/** Ask for the time zone once, right after the first thing lands in the portfolio. */
export async function maybeAskTz(c: Ctx) {
  if (await claimTzQuestion(c.env.DB, c.user.id)) await tzPrompt(c);
}

export async function pickTz(c: Ctx, val: string) {
  const tz = Number(val);
  if (!Number.isInteger(tz) || tz % 60 !== 0 || tz < -720 || tz > 840) return;
  await ensurePortfolio(c.env.DB, c.user.id, c.lang);
  await setTz(c.env.DB, c.user.id, tz);
  const p = (await getPortfolio(c.env.DB, c.user.id))!;
  const hour = p.digest_hour !== null ? hh(p.digest_hour) : hh(9);
  return reply(c, t(c.lang, "tz_set", { tz: tzText(tz), hour }), [[{ text: t(c.lang, "btn_pf_alerts"), callback_data: "ps" }], pfRow(c.lang)]);
}

export async function showSettings(c: Ctx) {
  await ensurePortfolio(c.env.DB, c.user.id, c.lang);
  const p = (await getPortfolio(c.env.DB, c.user.id))!;
  const text = t(c.lang, "pfs_title", {
    digest: p.digest_hour !== null ? hh(p.digest_hour) : t(c.lang, "pfs_off"),
    move: p.move_pct ? t(c.lang, "pfs_move", { pct: p.move_pct }) : t(c.lang, "pfs_off"),
    tz: tzText(p.tz),
  });
  const mark = (on: boolean) => (on ? "✓ " : "");
  const kb: Keyboard = [
    [8, 9, 12, 20].map((h) => ({ text: `${mark(p.digest_hour === h)}☀️ ${hh(h)}`, callback_data: `ph|${h}` })),
    [{ text: `${mark(p.digest_hour === null)}☀️ ${t(c.lang, "btn_off")}`, callback_data: "ph|off" }],
    [3, 5, 10].map((v) => ({ text: `${mark(p.move_pct === v)}📈 ±${v}%`, callback_data: `pm|${v}` })),
    [{ text: `${mark(!p.move_pct)}📈 ${t(c.lang, "btn_off")}`, callback_data: "pm|off" }],
    [
      { text: t(c.lang, "btn_tz_minus"), callback_data: "pz|-60" },
      { text: t(c.lang, "btn_tz_plus"), callback_data: "pz|60" },
    ],
    [{ text: t(c.lang, "btn_tz_pick"), callback_data: "tzp" }],
    pfRow(c.lang),
  ];
  return reply(c, text, kb);
}

export async function settingsCallback(c: Ctx, action: "ph" | "pm" | "pz", val: string) {
  await ensurePortfolio(c.env.DB, c.user.id, c.lang);
  if (action === "ph") {
    const h = val === "off" ? null : Number(val);
    if (h !== null && !(Number.isInteger(h) && h >= 0 && h <= 23)) return;
    await setPortfolioField(c.env.DB, c.user.id, "digest_hour", h);
  } else if (action === "pm") {
    const v = val === "off" ? null : Number(val);
    if (v !== null && ![3, 5, 10].includes(v)) return;
    await setPortfolioField(c.env.DB, c.user.id, "move_pct", v);
  } else {
    const d = Number(val);
    if (d !== 60 && d !== -60) return;
    const p = await getPortfolio(c.env.DB, c.user.id);
    const tz = Math.max(-720, Math.min(840, (p?.tz ?? 0) + d));
    await setTz(c.env.DB, c.user.id, tz);
  }
  return showSettings(c);
}

// ---------- /forget ----------

export function forgetPrompt(c: Ctx) {
  return send(c.env, c.chat, t(c.lang, "forget_ask"), [[{ text: t(c.lang, "btn_forget_yes"), callback_data: "fg" }], backRow(c.lang)]);
}

export async function forgetNow(c: Ctx) {
  await forgetUser(c.env.DB, c.user.id);
  return reply(c, t(c.lang, "forget_done"));
}

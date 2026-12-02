/** Message bodies and keyboards. No IO here. */
import type { Balance, PoolInfo, TokenInfo } from "../cg/api";
import type { Rule } from "../alerts/price";
import { esc, gtLink, NETWORK_NAME, pct, short, usd, usdCompact } from "../format";
import { age, okLine, t, type Key } from "../i18n";
import { LEVEL_ICON, verdict, type Level } from "../safety";
import type { MintRisk } from "../token2022";
import type { Keyboard } from "./api";

// Callback data must fit 64 bytes, so networks get one-letter codes.
const NET_CODE: Record<string, string> = {
  solana: "s", eth: "e", base: "b", bsc: "n", polygon_pos: "p", arbitrum: "a", optimism: "o", avax: "x", cg: "c", nft: "f",
};
const CODE_NET = Object.fromEntries(Object.entries(NET_CODE).map(([k, v]) => [v, k]));

export function cb(action: string, network?: string, target?: string, extra?: string | number): string {
  const parts = [action];
  if (network !== undefined) parts.push(NET_CODE[network] ?? network);
  if (target !== undefined) parts.push(target);
  if (extra !== undefined) parts.push(String(extra));
  return parts.join("|").slice(0, 64);
}

export function parseCb(data: string): { action: string; network?: string; target?: string; extra?: string } {
  const [action, n, target, extra] = data.split("|");
  return { action, network: n ? CODE_NET[n] ?? n : undefined, target, extra };
}

export function menuKeyboard(lang: string): Keyboard {
  return [
    [{ text: t(lang, "btn_portfolio"), callback_data: "pf" }],
    [{ text: t(lang, "btn_add"), callback_data: "add" }, { text: t(lang, "btn_list"), callback_data: "ls" }],
    [{ text: t(lang, "btn_check"), callback_data: "chk" }, { text: t(lang, "btn_scout"), callback_data: "sc" }],
    [{ text: t(lang, "btn_premium"), callback_data: "prem" }, { text: t(lang, "btn_help"), callback_data: "help" }],
    [{ text: t(lang, "btn_lang"), callback_data: "lang" }],
  ];
}

export const backRow = (lang: string) => [{ text: t(lang, "btn_back"), callback_data: "m" }];

// ---------- safety ----------

export function safetyText(lang: string, info: TokenInfo | null, pool: PoolInfo | null, token2022: MintRisk[] = []): { level: Level; text: string } {
  const poolAgeHours = pool?.createdAt ? (Date.now() - Date.parse(pool.createdAt)) / 3_600_000 : null;
  const v = verdict({
    gtScore: info?.gtScore,
    mint: info?.mint,
    freeze: info?.freeze,
    top10Pct: info?.top10Pct,
    honeypot: info?.honeypot,
    liquidityUsd: pool?.liquidityUsd,
    poolAgeHours,
    network: info?.network ?? null,
    token2022,
  });
  const head = t(lang, `level_${v.level}` as Key);
  const vars = { top10: info?.top10Pct?.toFixed(1) ?? "?", score: info?.gtScore?.toFixed(0) ?? "?", fee: v.feePct ?? "?" };
  const lines = v.reasons.map((r) => "• " + t(lang, `r_${r}` as Key, vars));
  const ok = v.level === "ok" ? okLine(lang, { mint: info?.mint, freeze: info?.freeze, top10Pct: info?.top10Pct }) : null;
  if (ok) lines.push(ok);
  return { level: v.level, text: [head, ...lines].join("\n") };
}

export function shortVerdict(lang: string, info: TokenInfo | null, pool: PoolInfo | null): string {
  const s = safetyText(lang, info, pool);
  const firstReason = s.text.split("\n")[1]?.replace(/^• /, "") ?? "";
  return `${LEVEL_ICON[s.level]} ${firstReason}`.trim();
}

// ---------- cards ----------

/** CoinGecko attribution line, placed under the data it covers (brand.coingecko.com attribution guide). */
export const sourceLine = (lang: string, src: "cg" | "gt") => `<i>${t(lang, src === "gt" ? "src_gt" : "src_cg")}</i>`;

export function tokenCard(lang: string, info: TokenInfo, pool: PoolInfo | null, token2022: MintRisk[] = []): { text: string; keyboard: Keyboard } {
  const n = info.network;
  const net = NETWORK_NAME[n] ?? n;
  const lines = [
    `<b>${esc(info.name)}</b> (${esc(info.symbol)}) · ${net}`,
    `<code>${esc(info.address)}</code>`,
    "",
    `${t(lang, "card_price")} ${usd(pool?.priceUsd)} · 24h ${pct(pool?.change24h)}`,
    `${t(lang, "card_liq")} ${usdCompact(pool?.liquidityUsd)} · ${t(lang, "card_vol")} ${usdCompact(pool?.volume24h)}`,
    `${t(lang, "card_holders")} ${info.holders?.toLocaleString("en-US") ?? "n/a"} · ${t(lang, "card_top10")} ${
      info.top10Pct !== null ? info.top10Pct.toFixed(1) + "%" : "n/a"
    }`,
    `${t(lang, "card_age")} ${age(lang, pool?.createdAt ?? null)} · ${t(lang, "card_score")} ${
      info.gtScore !== null ? info.gtScore.toFixed(0) + "/100" : "n/a"
    }`,
    "",
    safetyText(lang, info, pool, token2022).text,
    `<i>${t(lang, "not_advice")}</i>`,
    sourceLine(lang, "gt"),
  ];
  const keyboard: Keyboard = [
    [
      { text: t(lang, "btn_alert"), callback_data: cb("al", n, info.address) },
      { text: t(lang, "btn_whale"), callback_data: cb("wh", n, info.address) },
    ],
    [{ text: t(lang, "btn_hold"), callback_data: cb("hd", n, info.address) }],
    [
      { text: t(lang, "btn_chart"), url: gtLink(n, info.address) },
      { text: t(lang, "btn_is_wallet"), callback_data: cb("iw", n, info.address) },
    ],
    backRow(lang),
  ];
  return { text: lines.join("\n"), keyboard };
}

export interface CoinView {
  id: string;
  symbol: string;
  name: string;
  rank: number | null;
  price: number | null;
  change24h: number | null;
  change7d: number | null;
  marketCap: number | null;
  volume24h: number | null;
  solanaAddress: string | null;
}

export function coinCard(lang: string, c: CoinView): { text: string; keyboard: Keyboard } {
  const lines = [
    `<b>${esc(c.name)}</b> (${esc(c.symbol)})${c.rank ? ` · #${c.rank}` : ""}`,
    "",
    `${t(lang, "card_price")} ${usd(c.price)} · 24h ${pct(c.change24h)} · 7d ${pct(c.change7d)}`,
    `${t(lang, "card_mcap")} ${usdCompact(c.marketCap)} · ${t(lang, "card_vol")} ${usdCompact(c.volume24h)}`,
    "",
    sourceLine(lang, "cg"),
  ];
  const keyboard: Keyboard = [
    [
      { text: t(lang, "btn_alert"), callback_data: cb("al", "cg", c.id) },
      { text: t(lang, "btn_hold"), callback_data: cb("hd", "cg", c.id) },
    ],
    [{ text: t(lang, "btn_chart"), url: `https://www.coingecko.com/en/coins/${encodeURIComponent(c.id)}` }],
  ];
  if (c.solanaAddress) keyboard.push([{ text: "🛡 " + t(lang, "btn_check").replace(/^🛡 /, "") + " (Solana)", callback_data: cb("tk", "solana", c.solanaAddress) }]);
  keyboard.push(backRow(lang));
  return { text: lines.join("\n"), keyboard };
}

export function walletCard(
  lang: string,
  address: string,
  network: string,
  totalUsd: number | null,
  balances: (Balance & { network?: string })[],
  watchNetworks: string[],
): { text: string; keyboard: Keyboard } {
  const net = NETWORK_NAME[network] ?? network;
  if (!balances.length) {
    return {
      text: t(lang, "wallet_empty", { addr: address, net }),
      keyboard: [
        [
          { text: t(lang, "btn_mine"), callback_data: cb("wm", network, address) },
          { text: t(lang, "btn_watch_wallet"), callback_data: cb("ww", network, address) },
        ],
        backRow(lang),
      ],
    };
  }
  const top = balances
    .slice(0, 6)
    .map((b) => `• ${esc(b.symbol || "?")} ${usdCompact(b.valueUsd)}${b.change24h !== null ? ` (${pct(b.change24h)})` : ""}`);
  const keyboard: Keyboard = watchNetworks.slice(0, 3).map((n) => {
    const suffix = watchNetworks.length > 1 ? " · " + (NETWORK_NAME[n] ?? n) : "";
    return [
      { text: `${t(lang, "btn_mine")}${suffix}`, callback_data: cb("wm", n, address) },
      { text: `${t(lang, "btn_watch_wallet")}${suffix}`, callback_data: cb("ww", n, address) },
    ];
  });
  keyboard.push(backRow(lang));
  return { text: [t(lang, "wallet_card", { addr: address, total: usdCompact(totalUsd) }), "", ...top, "", sourceLine(lang, "gt")].join("\n"), keyboard };
}

export function rulePicker(lang: string, network: string, target: string, sym: string): { text: string; keyboard: Keyboard } {
  return {
    text: t(lang, "rule_prompt", { sym: esc(sym) }),
    keyboard: [
      [5, 10, 20].map((p) => ({ text: `±${p}%`, callback_data: cb("pr", network, target, p) })),
      [
        { text: t(lang, "btn_above"), callback_data: cb("pa", network, target) },
        { text: t(lang, "btn_below"), callback_data: cb("pb", network, target) },
      ],
      backRow(lang),
    ],
  };
}

export function whalePicker(lang: string, network: string, target: string): { text: string; keyboard: Keyboard } {
  return {
    text: t(lang, "ask_whale"),
    keyboard: [[1000, 5000, 20000, 100000].map((v) => ({ text: usdCompact(v), callback_data: cb("wv", network, target, v) })), backRow(lang)],
  };
}

export function ruleText(lang: string, rule: Rule): string {
  const parts: string[] = [];
  if (rule.pct) parts.push(t(lang, "rule_pct", { pct: rule.pct }));
  if (rule.above !== undefined) parts.push(t(lang, "rule_above", { lvl: usd(rule.above) }));
  if (rule.below !== undefined) parts.push(t(lang, "rule_below", { lvl: usd(rule.below) }));
  if (rule.whaleUsd) parts.push(t(lang, "rule_whale", { usd: usdCompact(rule.whaleUsd) }));
  return parts.join(", ");
}

export function shortAddr(a: string) {
  return short(a);
}

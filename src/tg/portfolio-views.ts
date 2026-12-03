/** Portfolio message bodies. No IO. */
import { amount, esc, pct, usd, usdCompact } from "../format";
import { t } from "../i18n";
import { sourceLine } from "./views";
import { pnl, topMovers, valuate, valueOf, type Item } from "../portfolio";

const MAX_LINES = 8;

function money(n: number): string {
  return n >= 100_000 ? usdCompact(n) : usd(n);
}

function itemLine(lang: string, i: Item): string {
  const v = valueOf(i);
  const chg = i.change24h !== null ? ` (${pct(i.change24h)})` : "";
  if (i.source === "nft") {
    return `• ${esc(i.symbol)} ×${amount(i.amount)} · ${t(lang, "pf_floor")} ${usd(i.price)}${chg}`;
  }
  const p = i.avgPrice && i.price !== null ? ` · P&L ${pct((i.price / i.avgPrice - 1) * 100)}` : "";
  return `• ${esc(i.symbol)} ${amount(i.amount)} · ${i.price === null ? "n/a" : money(v)}${chg}${p}`;
}

function block(lang: string, head: string, items: Item[]): string[] {
  if (!items.length) return [];
  const sorted = [...items].sort((a, b) => valueOf(b) - valueOf(a));
  const total = sorted.reduce((s, i) => s + valueOf(i), 0);
  const lines = [`${head} · ${money(total)}`, ...sorted.slice(0, MAX_LINES).map((i) => itemLine(lang, i))];
  if (sorted.length > MAX_LINES) lines.push(t(lang, "pf_more", { n: sorted.length - MAX_LINES }));
  return ["", ...lines];
}

/** Total, 24 h and P&L lines shared by the card, the summary and the move alert. */
export function headLines(lang: string, items: Item[]): string[] {
  const v = valuate(items);
  const lines = [t(lang, "pf_total", { total: money(v.value), chg: v.change24h !== null ? pct(v.change24h) : "n/a" })];
  const p = pnl(items);
  if (p) lines.push(t(lang, "pf_pnl", { pnl: (p.pnl >= 0 ? "+" : "−") + money(Math.abs(p.pnl)), pct: pct(p.pct) }));
  return lines;
}

export function portfolioText(lang: string, items: Item[]): string {
  if (!items.length) return t(lang, "pf_empty");
  const v = valuate(items);
  const lines = [t(lang, "pf_title"), ...headLines(lang, items)];
  lines.push(...block(lang, t(lang, "pf_wallets"), items.filter((i) => i.source === "wallet")));
  lines.push(...block(lang, t(lang, "pf_manual"), items.filter((i) => i.source === "manual")));
  lines.push(...block(lang, t(lang, "pf_nft"), items.filter((i) => i.source === "nft")));
  if (v.unpriced.length) lines.push("", t(lang, "pf_unpriced", { list: v.unpriced.map((i) => esc(i.symbol)).slice(0, 6).join(", ") }));
  if (!pnl(items) && items.some((i) => i.source === "manual")) lines.push("", t(lang, "pf_pnl_hint"));
  lines.push("", sourceLine(lang, "cg"));
  return lines.join("\n");
}

function moversLines(lang: string, items: Item[]): string[] {
  const m = topMovers(items);
  const fmt = (xs: Item[]) => xs.map((i) => `${esc(i.symbol)} ${pct(i.change24h)}`).join(", ");
  const out: string[] = [];
  if (m.up.length) out.push(t(lang, "pf_up", { list: fmt(m.up) }));
  if (m.down.length) out.push(t(lang, "pf_down", { list: fmt(m.down) }));
  return out;
}

export function digestText(lang: string, items: Item[]): string {
  return [t(lang, "pf_digest_title"), ...headLines(lang, items), ...moversLines(lang, items), t(lang, "pf_open"), sourceLine(lang, "cg")].join("\n");
}

const MONTHS: Record<string, string[]> = {
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
  uk: ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"],
};

/** "07:01" for today, "2 Dec, 16:46" for another day, with the year when it differs. Local time of the user. */
export function whenText(lang: string, at: number, now: number, tz: number): string {
  const d = new Date(at + tz * 60_000);
  const n = new Date(now + tz * 60_000);
  const time = `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
  if (d.toISOString().slice(0, 10) === n.toISOString().slice(0, 10)) return time;
  const year = d.getUTCFullYear() !== n.getUTCFullYear() ? ` ${d.getUTCFullYear()}` : "";
  return `${d.getUTCDate()} ${(MONTHS[lang] ?? MONTHS.en)[d.getUTCMonth()]}${year}, ${time}`;
}

/** `since` is when the alert base was set, already formatted by whenText; null = unknown (an old base). */
export function moveText(lang: string, items: Item[], changePct: number, since: string | null = null): string {
  const head = t(lang, changePct >= 0 ? "pf_move_up" : "pf_move_down", {
    pct: pct(Math.abs(changePct)).replace(/^[+−]/, ""),
    since: since === null ? t(lang, "pf_since_last") : t(lang, "pf_since_at", { when: since }),
  });
  return [head, ...headLines(lang, items), ...moversLines(lang, items), t(lang, "pf_open"), sourceLine(lang, "cg")].join("\n");
}

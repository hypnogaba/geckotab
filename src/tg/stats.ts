/** /stats for the owner: bot sign-ups and site visits. English only, days in UTC. */
import type { Env } from "../env";

const DAY = 86_400_000;
const dayOf = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export interface StatsData {
  users: { total: number; today: number; d7: number; d30: number; tracking: number; portfolio: number; paused: number; premium: number };
  usersByDay: { day: string; n: number }[];
  hits: { day: string; kind: string; key: string; n: number }[];
  allTime: { views: number; visitors: number };
}

export async function loadStats(env: Env, now: number): Promise<StatsData> {
  const today = Date.parse(dayOf(now));
  const [u, byDay, hits, all] = await env.DB.batch([
    env.DB.prepare(
      `SELECT COUNT(*) AS total,
         SUM(created_at >= ?1) AS today, SUM(created_at >= ?2) AS d7, SUM(created_at >= ?3) AS d30,
         SUM(paused = 1) AS paused,
         SUM(plan = 'premium' AND (premium_until IS NULL OR premium_until > ?4)) AS premium,
         (SELECT COUNT(DISTINCT user_id) FROM (SELECT user_id FROM watches UNION SELECT user_id FROM manual_holdings)) AS tracking,
         (SELECT COUNT(DISTINCT user_id) FROM (SELECT user_id FROM watches WHERE mine = 1 UNION SELECT user_id FROM manual_holdings)) AS portfolio
       FROM users`,
    ).bind(today, today - 6 * DAY, today - 29 * DAY, now),
    env.DB.prepare("SELECT date(created_at / 1000, 'unixepoch') AS day, COUNT(*) AS n FROM users WHERE created_at >= ? GROUP BY day").bind(today - 6 * DAY),
    env.DB.prepare("SELECT day, kind, key, n FROM site_hits WHERE day >= ?").bind(dayOf(today - 6 * DAY)),
    env.DB.prepare("SELECT kind, SUM(n) AS n FROM site_hits WHERE kind IN ('views', 'visitors') GROUP BY kind"),
  ]);
  const r = (u.results[0] ?? {}) as Record<string, number | null>;
  const num = (k: string) => Number(r[k] ?? 0);
  const allRows = all.results as { kind: string; n: number }[];
  return {
    users: {
      total: num("total"),
      today: num("today"),
      d7: num("d7"),
      d30: num("d30"),
      tracking: num("tracking"),
      portfolio: num("portfolio"),
      paused: num("paused"),
      premium: num("premium"),
    },
    usersByDay: byDay.results as { day: string; n: number }[],
    hits: hits.results as StatsData["hits"],
    allTime: {
      views: Number(allRows.find((x) => x.kind === "views")?.n ?? 0),
      visitors: Number(allRows.find((x) => x.kind === "visitors")?.n ?? 0),
    },
  };
}

/** Pure text of the stats message, newest day first. */
export function statsText(d: StatsData, now: number): string {
  const days = Array.from({ length: 7 }, (_, i) => dayOf(now - i * DAY));
  const short = (day: string) => `${day.slice(8, 10)}.${day.slice(5, 7)}`;
  const sum = (kind: string) => d.hits.filter((h) => h.kind === kind && days.includes(h.day)).reduce((s, h) => s + h.n, 0);
  const on = (kind: string, day: string) => d.hits.filter((h) => h.kind === kind && h.day === day).reduce((s, h) => s + h.n, 0);
  const byKey = (kind: string) => {
    const m = new Map<string, number>();
    for (const h of d.hits) if (h.kind === kind) m.set(h.key, (m.get(h.key) ?? 0) + h.n);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const perDay = (f: (day: string) => number) => days.map((day) => `${short(day)} ${f(day)}`).join(" · ");
  const u = d.users;
  const pages = byKey("page").map(([k, n]) => `${k} ${n}`).join(" · ") || "none";
  const refs = byKey("ref").slice(0, 6).map(([k, n]) => `${k} ${n}`).join(" · ") || "none";
  return [
    "📊 <b>GeckoTab stats</b> (days in UTC)",
    "",
    `👥 <b>Bot users: ${u.total}</b> · today +${u.today} · 7 days +${u.d7} · 30 days +${u.d30}`,
    `Tracking something: ${u.tracking} · with a portfolio: ${u.portfolio} · paused: ${u.paused} · Premium: ${u.premium}`,
    `New by day: ${perDay((day) => d.usersByDay.find((x) => x.day === day)?.n ?? 0)}`,
    "",
    `🌐 <b>Site today: ${on("visitors", days[0])} visitors</b> · ${on("views", days[0])} views`,
    `7 days: ${sum("visitors")} visitors · ${sum("views")} views`,
    `All time: ${d.allTime.visitors} visitors · ${d.allTime.views} views`,
    `Visitors by day: ${perDay((day) => on("visitors", day))}`,
    `Pages, 7 days: ${pages}`,
    `Sources of new visitors, 7 days: ${refs}`,
    "<i>A visitor counts once a day, so week totals add up daily visitors.</i>",
  ].join("\n");
}

export async function statsMessage(env: Env, now = Date.now()): Promise<string> {
  return statsText(await loadStats(env, now), now);
}

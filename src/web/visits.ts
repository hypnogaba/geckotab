/**
 * Site visit counters in D1, no cookies and no third-party scripts.
 * Counts real browser page loads of the landing and the docs: views, unique visitors per UTC day
 * (a salted hash of IP and browser, never stored raw), views per page and the referrer host of each new visitor.
 */
import type { Env } from "../env";

// Only the canonical paths: /index.html and /docs.html redirect here and would count twice.
const PAGES: Record<string, string> = { "/": "/", "/docs": "/docs" };
const BOT_UA = /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|curl|wget|python|httpclient|headless|lighthouse/i;

/** The page to count, or null for anything that is not a person opening a page. */
export function pageOf(req: Request): string | null {
  if (req.method !== "GET") return null;
  const path = PAGES[new URL(req.url).pathname];
  if (!path) return null;
  // Browsers mark page loads; link previews, crawlers and scripts do not send this header.
  if (req.headers.get("sec-fetch-dest") !== "document") return null;
  if ((req.headers.get("sec-purpose") ?? req.headers.get("purpose") ?? "").includes("prefetch")) return null;
  const ua = req.headers.get("user-agent") ?? "";
  if (!ua || BOT_UA.test(ua)) return null;
  return path;
}

/** Host of an outside referrer without "www.", or null for none or our own site. */
export function refHost(req: Request): string | null {
  const r = req.headers.get("referer");
  if (!r) return null;
  try {
    const host = new URL(r).hostname.replace(/^www\./, "");
    return host && host !== new URL(req.url).hostname ? host.slice(0, 64) : null;
  } catch {
    return null;
  }
}

async function visitorId(day: string, ip: string, ua: string, salt: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${day}|${ip}|${ua}|${salt}`));
  return [...new Uint8Array(buf).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function countVisit(env: Env, req: Request, now = Date.now()): Promise<void> {
  const path = pageOf(req);
  if (!path) return;
  const day = new Date(now).toISOString().slice(0, 10);
  const vid = await visitorId(day, req.headers.get("cf-connecting-ip") ?? "", req.headers.get("user-agent") ?? "", env.TG_WEBHOOK_SECRET ?? "");
  const first = await env.DB.prepare("INSERT OR IGNORE INTO site_visitors (day, vid) VALUES (?, ?)").bind(day, vid).run();
  const bump = (kind: string, key = "") =>
    env.DB.prepare("INSERT INTO site_hits (day, kind, key, n) VALUES (?, ?, ?, 1) ON CONFLICT (day, kind, key) DO UPDATE SET n = n + 1").bind(day, kind, key);
  const stmts = [bump("views"), bump("page", path)];
  if ((first.meta?.changes ?? 0) > 0) {
    stmts.push(bump("visitors"));
    // At most 50 sources a day; after that new hosts go to "other", so forged referrers cannot grow the table.
    stmts.push(
      env.DB.prepare(
        `INSERT INTO site_hits (day, kind, key, n)
         SELECT ?1, 'ref', CASE WHEN EXISTS (SELECT 1 FROM site_hits WHERE day = ?1 AND kind = 'ref' AND key = ?2)
                             OR (SELECT COUNT(*) FROM site_hits WHERE day = ?1 AND kind = 'ref') < 50 THEN ?2 ELSE 'other' END, 1
         WHERE 1
         ON CONFLICT (day, kind, key) DO UPDATE SET n = n + 1`,
      ).bind(day, refHost(req) ?? "direct"),
    );
  }
  await env.DB.batch(stmts);
}

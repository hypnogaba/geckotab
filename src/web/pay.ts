/** /pay page: QR code and "open in wallet" link for a Solana Pay request, with live status. */
import type { Env } from "../env";
import { esc } from "../format";
import { PAGE_HEADERS } from "./headers";
import { buildPayUrl } from "../pay/solanapay";
import { checkPayment } from "../scheduler";

export async function handlePayPage(req: Request, env: Env): Promise<Response> {
  const ref = new URL(req.url).searchParams.get("r") ?? "";
  const p = await env.DB.prepare("SELECT reference, amount, status FROM payments WHERE reference = ?").bind(ref).first<{
    reference: string;
    amount: string;
    status: string;
  }>();
  if (!p || !env.MERCHANT_WALLET) return new Response("Payment link not found.", { status: 404 });
  const payUrl = buildPayUrl({
    recipient: env.MERCHANT_WALLET,
    amount: p.amount,
    splToken: env.USDC_MINT,
    reference: p.reference,
    label: "GeckoTab",
    message: `Premium ${env.PREMIUM_DAYS} days`,
  });
  const bot = env.BOT_USERNAME ? `https://t.me/${env.BOT_USERNAME}` : "/";
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>GeckoTab Premium</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/tokens.css"><link rel="stylesheet" href="/styles.css"></head>
<body class="pay"><main class="pay-card">
<a class="brand" href="/"><img src="/logo.svg" alt="" width="28" height="28"> GeckoTab</a>
<h1>Premium · ${esc(p.amount)} USDC</h1>
<p class="muted">${esc(env.PREMIUM_DAYS)} days. Scan with a Solana wallet or open it on this phone.</p>
<div id="qr" class="qr" aria-label="Payment QR code" data-url="${esc(payUrl)}" data-ref="${esc(p.reference)}"></div>
<a class="btn btn-primary" href="${esc(payUrl)}">Open in wallet</a>
<p id="status" class="status" data-state="${esc(p.status)}">${p.status === "paid" ? "Paid. Premium is on." : "Waiting for the payment…"}</p>
<a class="btn" href="${esc(bot)}">Back to Telegram</a>
<p class="fine">USDC on Solana to ${esc(env.MERCHANT_WALLET.slice(0, 4))}…${esc(env.MERCHANT_WALLET.slice(-4))}. Premium turns on by itself after the transfer confirms.</p>
</main>
<script src="/vendor/qrcode.js"></script>
<script src="/pay.js"></script></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", ...PAGE_HEADERS } });
}

const lastCheck = new Map<string, number>();
const REF_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export async function handlePayStatus(req: Request, env: Env): Promise<Response> {
  const ref = new URL(req.url).searchParams.get("r") ?? "";
  if (!REF_RE.test(ref)) return Response.json({ paid: false }, { status: 400 });
  const ip = req.headers.get("cf-connecting-ip") ?? "local";
  if (env.RL && !(await env.RL.limit({ key: `pay:${ip}` })).success) return Response.json({ paid: false }, { status: 429 });
  const row = await env.DB.prepare("SELECT status FROM payments WHERE reference = ?").bind(ref).first<{ status: string }>();
  if (!row) return Response.json({ paid: false }, { status: 404 });
  if (row.status === "paid") return Response.json({ paid: true });
  // At most one RPC lookup per reference every 5 seconds.
  const prev = lastCheck.get(ref) ?? 0;
  if (Date.now() - prev < 5000) return Response.json({ paid: false });
  lastCheck.set(ref, Date.now());
  if (lastCheck.size > 1000) lastCheck.clear();
  return Response.json({ paid: await checkPayment(env, ref) });
}

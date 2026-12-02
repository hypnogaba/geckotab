// GeckoTab landing: a live chat with the bot. The answer uses the same lines the bot sends in Telegram.
(function () {
  "use strict";

  var BOT = "geckotab_bot";
  var form = document.getElementById("check-form");
  var input = document.getElementById("q");
  var go = document.getElementById("go");
  var log = document.getElementById("log");
  var intro = log.firstElementChild;

  var NET_NAME = { solana: "Solana", eth: "Ethereum", base: "Base", bsc: "BNB Chain", polygon_pos: "Polygon", arbitrum: "Arbitrum", optimism: "Optimism", avax: "Avalanche" };
  var ICON = { ok: "🟢", caution: "🟡", danger: "🔴", unknown: "⚪️" };
  var ERRORS = {
    need_address: "Type a token name or ticker, or paste an address or link. Wallets and NFTs work inside the bot.",
    premium_network: "Ethereum, Base and other EVM tokens are checked inside the bot with Premium. Here: Solana tokens and listed coins.",
    not_found: "I could not find anything by that name. Try the token address or a CoinGecko link.",
    not_token: "No token found at that address. If it is a wallet, paste it into the bot to watch it.",
    slow_down: "That is a lot of checks in one minute. Wait a moment and try again.",
    busy: "The website has used its share of data for today. The bot in Telegram still works.",
    upstream: "The data source did not answer. Try again in a minute.",
    network: "Could not reach GeckoTab. Check your connection and try again."
  };

  // ---------- Formatting: same rules as src/format.ts ----------
  function usd(n) {
    if (n == null || !isFinite(n)) return "n/a";
    var a = Math.abs(n);
    if (a >= 1000) return "$" + Math.round(n).toLocaleString("en-US");
    if (a >= 1) return "$" + n.toFixed(2);
    if (a === 0) return "$0";
    return "$" + n.toFixed(Math.min(12, Math.max(2, -Math.floor(Math.log10(a)) + 3)));
  }
  function usdCompact(n) {
    if (n == null || !isFinite(n)) return "n/a";
    var units = [[1e12, "T"], [1e9, "B"], [1e6, "M"], [1e3, "K"]];
    for (var i = 0; i < units.length; i++) if (Math.abs(n) >= units[i][0]) return "$" + (n / units[i][0]).toFixed(1) + units[i][1];
    return "$" + Math.round(n);
  }
  function pct(n) {
    if (n == null || !isFinite(n)) return "n/a";
    var s = Math.abs(n).toFixed(Math.abs(n) >= 10 ? 1 : 2);
    return (n > 0 ? "+" : n < 0 ? "−" : "") + s + "%";
  }
  function age(h) {
    if (h == null || !isFinite(h)) return "n/a";
    var min = Math.max(0, Math.round(h * 60));
    if (min < 120) return min + " min";
    if (min < 48 * 60) return Math.round(min / 60) + " h";
    return Math.round(min / 1440) + " d";
  }
  function shortAddr(a) { return a.length > 12 ? a.slice(0, 4) + "…" + a.slice(-4) : a; }

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") e.textContent = attrs[k];
      else if (k === "class") e.className = attrs[k];
      else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) {
      if (c == null) return;
      e.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return e;
  }
  var br = function () { return document.createElement("br"); };

  // ---------- Messages ----------
  function msg(who, kids, extra) {
    var li = el("li", { class: "msg msg-" + who }, [el("div", { class: "bubble" }, kids)].concat(extra || []));
    return li;
  }

  function card(d) {
    var lines = [
      el("b", { text: d.name || d.symbol || "Token" }), " (" + (d.symbol || "?") + ") · " + (NET_NAME[d.network] || d.network), br(),
      el("code", { class: "addr", text: d.address }), br(), br(),
      "Price " + usd(d.price) + " · 24h " + pct(d.change24h), br(),
      "Liquidity " + usdCompact(d.liquidity) + " · Volume 24h " + usdCompact(d.volume24h), br(),
      "Holders " + (d.holders != null ? Number(d.holders).toLocaleString("en-US") : "n/a") + " · Top 10 hold " + (d.top10 != null ? d.top10.toFixed(1) + "%" : "n/a"), br(),
      "Pool age " + age(d.ageHours) + " · Score " + (d.score != null ? Math.round(d.score) + "/100" : "n/a"), br(), br(),
      (ICON[d.level] || ICON.unknown) + " ", el("b", { text: d.headline || "Not enough data yet" })
    ];
    (d.reasons || []).forEach(function (r) { lines.push(br(), "• " + r); });
    if (d.okLine) lines.push(br(), d.okLine);
    lines.push(br(), el("i", { text: "Facts, not financial advice." }));

    var start = "https://t.me/" + BOT + "?start=t_" + d.address;
    var keys = [
      el("div", { class: "keys" }, [
        el("a", { href: start, "data-tg-start": d.address, text: "🔔 Price alert" }),
        el("a", { href: start, "data-tg-start": d.address, text: "🐋 Whale trades ★" })
      ]),
      el("div", { class: "keys" }, [
        el("a", { href: "https://www.geckoterminal.com/" + d.network + "/tokens/" + d.address, target: "_blank", rel: "noopener", text: "📈 Chart" })
      ])
    ];
    var li = msg("bot", lines, keys);
    li.dataset.level = d.level || "unknown";
    return li;
  }

  function coinCard(d) {
    var lines = [
      el("b", { text: d.name || d.symbol }), " (" + d.symbol + ")" + (d.rank ? " \u00b7 #" + d.rank : ""), br(), br(),
      "Price " + usd(d.price) + " \u00b7 24h " + pct(d.change24h) + " \u00b7 7d " + pct(d.change7d), br(),
      "Market cap " + usdCompact(d.marketCap) + " \u00b7 Volume 24h " + usdCompact(d.volume24h)
    ];
    var keys = [el("div", { class: "keys" }, [
      el("a", { href: "https://t.me/" + BOT, "data-tg": "", text: "\uD83D\uDD14 Price alert" }),
      el("a", { href: "https://www.coingecko.com/en/coins/" + encodeURIComponent(d.id), target: "_blank", rel: "noopener", text: "\uD83D\uDCC8 Chart" })
    ])];
    return msg("bot", lines, keys);
  }

  function chooser(d) {
    var keys = (d.options || []).map(function (o) {
      var label = o.symbol + " \u00b7 " + o.name + (o.rank ? " #" + o.rank : "");
      var b = el("button", { type: "button", text: label });
      b.addEventListener("click", function () {
        check("https://www.coingecko.com/en/coins/" + encodeURIComponent(o.id), { label: o.symbol + " \u00b7 " + o.name });
      });
      return el("div", { class: "keys" }, [b]);
    });
    return msg("bot", ["Which one do you mean?"], keys);
  }

  // Keep the chat short: the greeting plus the latest question and answer.
  function reset() { while (log.lastElementChild && log.lastElementChild !== intro) log.lastElementChild.remove(); }

  // ---------- Check ----------
  var pending = null;

  function check(q, opts) {
    opts = opts || {};
    q = q.trim();
    if (!q) return;
    if (pending && pending.abort) pending.abort();
    var ctrl = typeof AbortController === "function" ? new AbortController() : {};
    pending = ctrl;

    reset();
    log.appendChild(msg("user", [opts.label ? opts.label : q.length > 24 ? el("code", { text: shortAddr(q) }) : q]));
    var wait = msg("bot", [el("span", { class: "typing", text: "Checking" })]);
    wait.setAttribute("aria-busy", "true");
    log.appendChild(wait);
    go.setAttribute("aria-busy", "true");

    fetch("/api/check?q=" + encodeURIComponent(q), ctrl.signal ? { signal: ctrl.signal } : undefined)
      .then(function (r) { return r.json().catch(function () { return { error: "upstream" }; }); })
      .catch(function (e) { return e && e.name === "AbortError" ? null : { error: "network" }; })
      .then(function (d) {
        if (!d || pending !== ctrl) return;
        pending = null;
        go.removeAttribute("aria-busy");
        wait.remove();
        if (d.error) { log.appendChild(msg("bot", [ERRORS[d.error] || ERRORS.network])); return; }
        log.appendChild(d.kind === "choose" ? chooser(d) : d.kind === "coin" ? coinCard(d) : card(d));
        if (!opts.quiet) input.value = "";
      });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    check(input.value);
  });
  document.querySelectorAll(".tries button").forEach(function (b) {
    b.addEventListener("click", function () { check(b.dataset.q); });
  });

  // ---------- Bot link from the server ----------
  fetch("/api/stats").then(function (r) { return r.json(); }).then(function (s) {
    if (!s || !s.bot || !/^\w{5,32}$/.test(s.bot)) return;
    BOT = s.bot;
    document.querySelectorAll("[data-tg]").forEach(function (a) { a.href = "https://t.me/" + BOT; });
    document.querySelectorAll("[data-tg-start]").forEach(function (a) { a.href = "https://t.me/" + BOT + "?start=t_" + a.dataset.tgStart; });
  }).catch(function () {});

  // ---------- One real check when the widget scrolls into view (saves the shared data budget) ----------
  var box = document.getElementById("check");
  var first = function () { check("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263", { quiet: true }); };
  if (box && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { io.disconnect(); first(); }
    }, { rootMargin: "200px" });
    io.observe(box);
  } else first();
})();

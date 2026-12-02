// Solana Pay page: draws the QR and polls the payment status. No inline script (CSP).
(function () {
  var box = document.getElementById("qr");
  if (!box || typeof qrcode !== "function") return;
  var q = qrcode(0, "M");
  q.addData(box.dataset.url);
  q.make();
  box.innerHTML = q.createSvgTag({ scalable: true, margin: 2 });
  var s = document.getElementById("status");
  if (!s || s.dataset.state === "paid") return;
  var tries = 0;
  var timer = setInterval(function () {
    if (++tries > 120) return clearInterval(timer);
    fetch("/api/pay/status?r=" + encodeURIComponent(box.dataset.ref))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (j.paid) {
          s.textContent = "Paid. Premium is on. You can go back to Telegram.";
          s.dataset.state = "paid";
          clearInterval(timer);
        }
      })
      .catch(function () {});
  }, 6000);
})();

/* sf-feedback.js — feedback/ideas widget (FormSubmit, no backend). Additive; loads deferred after the app. */
(function () {
  "use strict";
  // Locked on 2026-11-30 at his request: the form is off, and his Gmail is no longer in the code.
  // To activate: set FEEDBACK_ON to true, put the FormSubmit endpoint back in ENDPOINT
  // (https://formsubmit.co/ajax/<address>), then bump ?v= in index.html and the SW version in sw.js.
  var FEEDBACK_ON = false;
  var ENDPOINT = "";
  var SITE = "StudyFlow";
  function css(t) { var s = document.createElement("style"); s.textContent = t; document.head.appendChild(s); }
  css(
    ".fb-launch{position:fixed;left:14px;bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:90000;" +
    "border:0;cursor:pointer;font-family:Cairo,sans-serif;font-size:13px;font-weight:700;color:#fff;" +
    "padding:10px 14px;border-radius:999px;background:linear-gradient(135deg,#6485f4,#3b82f6);" +
    "box-shadow:0 6px 18px rgba(100,133,244,.45);display:flex;align-items:center;gap:6px;direction:rtl}" +
    ".fb-launch:active{transform:scale(.96)}" +
    ".fb-ov{position:fixed;inset:0;background:rgba(3,7,18,.66);z-index:95000;display:flex;align-items:center;justify-content:center;padding:16px}" +
    ".fb-card{background:#1f2937;border:1px solid #374151;border-radius:16px;width:100%;max-width:420px;padding:20px;direction:rtl;color:#f3f4f6;font-family:Cairo,sans-serif}" +
    ".fb-card h3{margin:0 0 4px;font-size:17px}" +
    ".fb-card p{margin:0 0 14px;font-size:13px;color:#9ca3af;line-height:1.6}" +
    ".fb-card input,.fb-card textarea{width:100%;box-sizing:border-box;background:#111827;border:1px solid #374151;border-radius:10px;" +
    "color:#f3f4f6;padding:10px 12px;font-size:14px;font-family:Cairo,sans-serif;margin-bottom:10px;resize:vertical}" +
    ".fb-card input:focus,.fb-card textarea:focus{outline:none;border-color:#6485f4}" +
    ".fb-row{display:flex;gap:10px;align-items:center}" +
    ".fb-send{flex:1;border:0;cursor:pointer;font-family:Cairo,sans-serif;font-size:14px;font-weight:700;color:#fff;" +
    "padding:11px;border-radius:10px;background:linear-gradient(135deg,#6485f4,#3b82f6)}" +
    ".fb-send:disabled{opacity:.55;cursor:default}" +
    ".fb-x{border:1px solid #374151;background:transparent;color:#9ca3af;border-radius:10px;padding:11px 14px;cursor:pointer;font-family:Cairo,sans-serif}" +
    ".fb-status{font-size:13px;min-height:18px;margin:6px 0 0;text-align:center}" +
    ".fb-ok{color:#4ade80}.fb-err{color:#f87171}" +
    ".fb-honey{position:absolute;left:-9999px;top:-9999px;opacity:0;height:0;overflow:hidden}"
  );
  function build() {
    if (!FEEDBACK_ON || !ENDPOINT) return; // locked: no button, nothing sent anywhere
    if (document.getElementById("fb-launch")) return;
    var btn = document.createElement("button");
    btn.id = "fb-launch"; btn.className = "fb-launch"; btn.type = "button";
    btn.innerHTML = "💡 رأي أو فكرة";
    btn.addEventListener("click", open);
    document.body.appendChild(btn);
  }
  function open() {
    if (document.getElementById("fb-ov")) return;
    var ov = document.createElement("div");
    ov.id = "fb-ov"; ov.className = "fb-ov";
    ov.innerHTML =
      '<div class="fb-card" role="dialog" aria-label="إرسال رأي أو فكرة">' +
      "<h3>رأيك يهمّنا 💡</h3>" +
      "<p>اكتب اقتراحاً أو فكرة جديدة أو مشكلة لاحظتها، وستصلنا مباشرة.</p>" +
      '<input id="fb-name" type="text" maxlength="60" placeholder="اسمك (اختياري)">' +
      '<input id="fb-mail" type="email" maxlength="80" placeholder="بريدك إن أردت رداً (اختياري)">' +
      '<textarea id="fb-msg" rows="4" maxlength="2000" placeholder="رسالتك…"></textarea>' +
      '<input id="fb-honey" class="fb-honey" type="text" name="_honey" tabindex="-1" autocomplete="off">' +
      '<div class="fb-row"><button id="fb-send" class="fb-send" type="button">إرسال</button>' +
      '<button id="fb-x" class="fb-x" type="button">إغلاق</button></div>' +
      '<div id="fb-status" class="fb-status"></div></div>';
    document.body.appendChild(ov);
    function close() { ov.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    document.addEventListener("keydown", onKey);
    ov.addEventListener("click", function (e) { if (e.target === ov) close(); });
    ov.querySelector("#fb-x").addEventListener("click", close);
    ov.querySelector("#fb-send").addEventListener("click", function () { send(ov, close); });
    var m = ov.querySelector("#fb-msg"); if (m && m.focus) m.focus();
  }
  function send(ov, close) {
    if (!FEEDBACK_ON || !ENDPOINT) return; // locked
    var status = ov.querySelector("#fb-status");
    var msg = ov.querySelector("#fb-msg").value.trim();
    if (msg.length < 3) { status.className = "fb-status fb-err"; status.textContent = "اكتب رسالة أولاً 🙂"; return; }
    var last = +(localStorage.getItem("fb-last") || 0);
    if (Date.now() - last < 60000) { status.className = "fb-status fb-err"; status.textContent = "أرسلت للتو، انتظر دقيقة من فضلك."; return; }
    var sendBtn = ov.querySelector("#fb-send");
    sendBtn.disabled = true; status.className = "fb-status"; status.textContent = "جارٍ الإرسال…";
    var payload = {
      _subject: "💡 رأي/فكرة — " + SITE,
      _template: "table",
      _captcha: "false",
      "الاسم": ov.querySelector("#fb-name").value.trim() || "بدون اسم",
      "الرسالة": msg,
      "الصفحة": (location.hash || location.pathname),
      "_honey": ov.querySelector("#fb-honey").value
    };
    var mail = ov.querySelector("#fb-mail").value.trim();
    if (mail) { payload["البريد"] = mail; payload._replyto = mail; }
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status);
      return r.json().catch(function () { return {}; });
    }).then(function () {
      localStorage.setItem("fb-last", String(Date.now()));
      status.className = "fb-status fb-ok"; status.textContent = "شكراً! وصلتنا رسالتك 🙏";
      setTimeout(close, 2200);
    }).catch(function () {
      sendBtn.disabled = false;
      status.className = "fb-status fb-err"; status.textContent = "تعذّر الإرسال، تحقق من الاتصال وجرّب مجدداً.";
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
  else build();
})();

/* StudyFlow — تصدير الملخص PDF عن طريق HTML + طباعة المتصفح.
   بدل ما نرسم الصفحات على canvas (اللي كان بيلخبط اتجاه العربي والجداول)، بنبني
   مستند HTML نضيف بـ CSS طباعة A4: المتصفح هو اللي بيرتب RTL، الجداول، والخطوط،
   والمستخدم بيختار «حفظ كـ PDF» من نافذة الطباعة. المعادلات بتتنسخ زي ما هي
   مرسومة بـ KaTeX جوه عناصر dir="ltr".
   لو النافذة الجديدة اتعملهالها block أو الطباعة مش متاحة، SFPrint بيرجّع false
   عشان sf-export.js يكمّل بالطريقة القديمة (pdf-lib) — القديم متشالش. */
(function () {
  "use strict";
  if (window.SFPrint) return;

  var KATEX_CSS = "https://cdn.jsdelivr.net/npm/katex@0.16.47/dist/katex.min.css";

  var CSS = "" +
    "@page{size:A4;margin:15mm 13mm 16mm}" +
    "*{box-sizing:border-box}" +
    "html,body{margin:0;padding:0}" +
    "body{direction:rtl;text-align:right;color:#111827;background:#fff;" +
    "font:12.5pt/1.85 Cairo,\"Noto Naskh Arabic\",\"Segoe UI\",Tahoma,sans-serif;" +
    "-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
    ".sf-doc-head{border-bottom:2px solid #4f46e5;padding-bottom:6pt;margin-bottom:12pt}" +
    ".sf-doc-head h1{font-size:20pt;line-height:1.35;margin:0 0 3pt;font-weight:800;color:#111827}" +
    ".sf-doc-head .sf-doc-sub{margin:0;font-size:10.5pt;color:var(--sf-muted)}" +
    "main{display:block}" +
    "h1,h2,h3,h4,h5,h6{break-after:avoid;page-break-after:avoid;margin:14pt 0 6pt;line-height:1.4}" +
    "h1{font-size:18pt}h2{font-size:15pt;color:#312e81;border-bottom:1px solid #e5e7eb;padding-bottom:3pt}" +
    "h3{font-size:13pt;color:#1f2937}h4{font-size:12pt}h5,h6{font-size:11.5pt}" +
    "p{margin:0 0 7pt}" +
    "ul,ol{margin:0 0 8pt;padding-inline-start:20pt}" +
    "li{margin:0 0 3pt}" +
    "strong{font-weight:800}" +
    "blockquote{margin:8pt 0;padding:6pt 10pt;border-inline-start:3px solid #c7d2fe;background:#f8fafc;color:#374151}" +
    "hr{border:0;border-top:1px solid #e5e7eb;margin:12pt 0}" +
    "code{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:10.5pt;background:#f3f4f6;border-radius:4px;padding:0 3pt}" +
    "a{color:#1d4ed8;text-decoration:none}" +
    ".sf-tbl{overflow:visible!important;margin:8pt 0}" +
    "table{width:100%;border-collapse:collapse;font-size:10.5pt;break-inside:avoid;page-break-inside:avoid}" +
    "thead{display:table-header-group}" +
    "th,td{border:1px solid #cbd5e1;padding:5pt 7pt;text-align:center;vertical-align:middle}" +
    "th{background:#eef2ff;font-weight:800}" +
    "tbody tr:nth-child(even) td{background:#f8fafc}" +
    /* اتجاه المعادلات دايمًا LTR */
    "[dir=ltr],.sf-tex,.sf-tex-d,.katex,.katex-display{direction:ltr;unicode-bidi:isolate}" +
    ".sf-tex{display:inline-block;max-width:100%;vertical-align:middle}" +
    ".sf-tex-d{display:block;text-align:center;margin:7pt 0;overflow:visible}" +
    ".sf-tex-raw{display:inline-block;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.95em;background:#f3f4f6;border-radius:5px;padding:0 4pt}" +
    ".katex-display{margin:7pt 0;overflow:visible}" +
    ".katex{font-size:1.05em}" +
    ".sf-page-foot{position:fixed;bottom:0;inset-inline:0;font-size:9pt;color:#9ca3af;text-align:center}";

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function docHtml(title, subtitle, inner) {
    /* لو الملخص فيه غلاف بطاقات، الغلاف نفسه هو الترويسة (زي ملف الفيزياء) */
    var hasCover = /class="sfc-cover"/.test(String(inner || ""));
    var head = hasCover ? "" :
      '<header class="sf-doc-head"><h1 dir="auto">' + esc(title) + "</h1>" +
      (subtitle ? '<p class="sf-doc-sub" dir="auto">' + esc(subtitle) + "</p>" : "") + "</header>";
    return "<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\">" +
      "<title>" + esc(title) + "</title>" +
      "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
      "<link rel=\"stylesheet\" href=\"" + KATEX_CSS + "\" crossorigin=\"anonymous\">" +
      "<style>" + CSS + (window.SFCards ? window.SFCards.css : "") + "</style></head><body>" + head +
      "<main class=\"summary-md\">" + inner + "</main></body></html>";
  }

  function viaWindow(html) {
    var w = null;
    try { w = window.open("", "_blank"); } catch (e) { w = null; }
    if (!w) return false;
    try {
      w.document.open();
      w.document.write(html);
      w.document.close();
      var fired = false;
      var fire = function () {
        if (fired) return;
        fired = true;
        try { w.focus(); } catch (e) {}
        try { w.print(); } catch (e) {}
      };
      try { w.addEventListener("load", function () { setTimeout(fire, 500); }); } catch (e) {}
      setTimeout(fire, 2000);
      return true;
    } catch (e) {
      try { w.close(); } catch (_) {}
      return false;
    }
  }

  function viaFrame(html) {
    var f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.setAttribute("title", "طباعة الملخص");
    f.style.cssText = "position:fixed;left:-10000px;top:0;width:820px;height:1160px;border:0;visibility:hidden";
    document.body.appendChild(f);
    try {
      var d = f.contentWindow.document;
      d.open();
      d.write(html);
      d.close();
    } catch (e) {
      if (f.parentNode) f.parentNode.removeChild(f);
      return false;
    }
    setTimeout(function () {
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {}
      setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 90000);
    }, 700);
    return true;
  }

  /* المعادلات بتترسم بـ KaTeX بعد الرندر بميللي ثانية، فبنستنى لحد ما تلاقيها
     قبل ما ننسخ الـ HTML — وإلا الـ PDF يطلع فيه $...$ خام */
  function waitForMath(md, ms) {
    return new Promise(function (res) {
      var text = md.textContent || "";
      if (!/\$[^$\n]+\$/.test(text)) return res(true);
      var t0 = Date.now();
      (function tick() {
        if (md.querySelector(".katex,.sf-tex,.sf-tex-d")) return res(true);
        if (Date.now() - t0 > (ms || 1800)) return res(true);
        setTimeout(tick, 100);
      })();
    });
  }

  function norm(s) {
    return String(s || "").replace(/[\s\u200b-\u200f]+/g, " ").replace(/[-_.]+/g, " ").trim().toLowerCase();
  }

  /* عنوان المستند مكتوب فوق، فبنشيل أول H1 جوه المحتوى لو هو نفسه أو اسم ملف */
  function stripLeadingTitle(inner, title) {
    try {
      var box = document.createElement("div");
      box.innerHTML = inner;
      var hs = box.querySelectorAll("h1,h2,h3,h4,h5,h6");
      for (var hi = 0; hi < hs.length; hi++) hs[hi].setAttribute("dir", "auto");
      var first = box.firstElementChild;
      while (first && !/^H[1-6]$/i.test(first.tagName) && first.nextElementSibling) {
        if (first.textContent && first.textContent.trim()) break;
        first = first.nextElementSibling;
      }
      if (first && /^H1$/i.test(first.tagName)) {
        var t = (first.textContent || "").trim();
        var slug = /^[A-Za-z0-9._-]+$/.test(t) && /[-_.]/.test(t);
        if (!t || norm(t) === norm(title) || slug) {
          first.parentNode.removeChild(first);
          return box.innerHTML;
        }
      }
      return inner;
    } catch (e) {
      return inner;
    }
  }

  /* بيرجّع Promise<boolean>: true لو اتبعت أمر طباعة، false لو نرجع للطريقة القديمة */
  async function print(row, title, subtitle) {
    if (!row) return false;
    var md = row.querySelector(".summary-md");
    if (!md) return false;
    await waitForMath(md, 1800);
    var inner = stripLeadingTitle(md.innerHTML, title || "");
    if (!inner || inner.length < 20) return false;
    var html = docHtml(title || "ملخص", subtitle || "", inner);
    if (viaWindow(html)) return true;
    return viaFrame(html);
  }

  window.SFPrint = { print: print, docHtml: docHtml, css: CSS, version: 1 };
})();

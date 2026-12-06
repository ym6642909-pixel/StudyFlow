/* StudyFlow — تنسيق الملخص على شكل بطاقات (زي ملف الفيزياء اللي المستخدم بعته).
   البنية اللي النموذج بيكتبها:
     :::غلاف / العنوان / السطر / شرائح
     :::مقدمة …
     ## اسم القسم            ← شريط قسم بلون + رقم + «صفحات: 1-8»
     ### عنوان فرعي
     :::قانون اسم القانون
     $الصيغة$
     الوحدة: …
     :::
     :::نمط 3 عنوان            :::خطوة 1 عنوان
     :::احفظ  /  :::أخطاء  /  :::ملاحظة  /  :::بطاقات (اسم | رمز | قيمة)
   كل قسم بياخد لون من دورة ألوان، والملخص كله على خلفية فاتحة تنفع للطباعة.
   لو النص مش فيه أي ::: خالص، الباندل بيرجّع ماركداون عادي زي الأول. */
(function () {
  "use strict";
  if (window.SFCards) return;

  var CSS = "" +
    ".summary-md{background:#f7f8fc;color:#1e2a44;border-radius:16px;padding:16px 14px;line-height:1.95}" +
    /* الملخص ورقة فاتحة، فالنص يفضل غامق حتى لو التطبيق في الوضع الغامق */
    ".summary-md p,.summary-md li,.summary-md td,.summary-md th,.summary-md blockquote{color:#333a4d!important}" +
    ".summary-md h1,.summary-md h2,.summary-md h3,.summary-md h4,.summary-md h5{color:#182033!important}" +
    ".summary-md strong{color:#111827!important}" +
    ".summary-md .sfc-sec-title{color:var(--sfc-deep,#1d4ed8)!important}" +
    ".summary-md .sfc-law-name{color:#1f2937!important}" +
    ".summary-md .sfc-law-unit{color:#5b6378!important}" +
    ".summary-md .sfc-box h4{color:#1f7a43!important}" +
    ".summary-md .sfc-mistakes h4{color:#b3261e!important}" +
    ".summary-md .sfc-chip{color:#4b3f8f!important}" +
    ".summary-md .sfc-unit b{color:var(--sfc-deep,#1d4ed8)!important}" +
    ".summary-md .sfc-unit i{color:var(--sfc,#2f6fed)!important}" +
    ".summary-md p{margin:0 0 7px}" +
    ".summary-md ul,.summary-md ol{margin:0 0 8px;padding-inline-start:20px}" +
    ".summary-md li{margin:0 0 4px}" +
    /* غلاف */
    ".sfc-cover{background:linear-gradient(180deg,#f4f1ff,#ece6fb);border:1px solid #e2daf7;border-radius:18px;padding:20px 16px;text-align:center}" +
    ".sfc-cover h1,.sfc-cover .sfc-cover-title{font-size:26px;line-height:1.35;margin:0 0 6px;font-weight:800;color:#1b1f3b}" +
    ".sfc-cover .sfc-sub{color:#5b6478;font-size:13px}" +
    ".sfc-chips{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px}" +
    ".sfc-chip{background:#fff;border:1px solid #ded7f7;color:#4b3f8f;border-radius:999px;padding:5px 12px;font-size:12px;font-weight:700}" +
    /* مقدمة */
    ".sfc-intro{border:1px dashed #c9c3e6;background:#f6f4ff;border-radius:14px;padding:12px 14px;margin:14px 0;font-size:13px;color:#3f4757}" +
    /* قسم */
    ".sfc-sec{margin:16px 0 4px}" +
    ".sfc-sec[data-i=\"0\"]{--sfc:#2f6fed;--sfc-tint:#eaf1ff;--sfc-line:#d5e2ff;--sfc-deep:#1d4ed8}" +
    ".sfc-sec[data-i=\"1\"]{--sfc:#2f9e63;--sfc-tint:#e9f7ef;--sfc-line:#cfe9da;--sfc-deep:#1f7a49}" +
    ".sfc-sec[data-i=\"2\"]{--sfc:#c98a0e;--sfc-tint:#fdf4e3;--sfc-line:#f2e0bb;--sfc-deep:#9a6a08}" +
    ".sfc-sec[data-i=\"3\"]{--sfc:#7c3aed;--sfc-tint:#f3edff;--sfc-line:#e2d6fb;--sfc-deep:#6428c9}" +
    ".sfc-sec[data-i=\"4\"]{--sfc:#d6455f;--sfc-tint:#fdeef1;--sfc-line:#f6d3da;--sfc-deep:#b02a44}" +
    ".sfc-sec[data-i=\"5\"]{--sfc:#0f8b8d;--sfc-tint:#e6f6f6;--sfc-line:#c8e8e8;--sfc-deep:#0b6b6d}" +
    ".sfc-sec-head{display:flex;align-items:center;gap:10px;background:var(--sfc-tint,#eaf1ff);border-radius:12px;padding:8px 12px;margin:0 0 8px}" +
    ".sfc-badge{width:26px;height:26px;border-radius:9px;background:var(--sfc,#2f6fed);color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center;font-size:13px;flex:0 0 auto}" +
    ".sfc-sec-title{font-size:17px;font-weight:800;color:var(--sfc-deep,#1d4ed8);margin:0;flex:1 1 auto;text-align:right}" +
    ".summary-md h2.sfc-sec-title,.sfc-sec-title{border:0!important;padding:0!important;margin:0!important;line-height:1.45}" +
    ".sfc-pages{background:#fff;border:1px solid var(--sfc-line,#d5e2ff);color:var(--sfc-deep,#1d4ed8);border-radius:999px;padding:3px 10px;font-size:11px;font-weight:700;flex:0 0 auto}" +
    ".sfc-h3{display:flex;align-items:center;gap:7px;font-size:14px;font-weight:800;color:var(--sfc-deep,#1d4ed8);margin:12px 0 6px;padding:0}" +
    ".sfc-h3::before{content:\"\";width:4px;height:14px;border-radius:2px;background:var(--sfc,#2f6fed);flex:0 0 auto}" +
    /* بطاقة قانون */
    ".sfc-law{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid var(--sfc-line,#d5e2ff);border-inline-start:4px solid var(--sfc,#2f6fed);border-radius:12px;padding:9px 12px;margin:6px 0;break-inside:avoid}" +
    ".sfc-law-main{flex:1 1 auto;text-align:right}" +
    ".sfc-law-name{font-weight:800;color:#1f2937;font-size:13.5px}" +
    ".sfc-law-unit{display:block;color:#5b6378;font-size:11.5px;margin-top:2px}" +
    ".sfc-law-formula{direction:ltr;unicode-bidi:isolate;background:var(--sfc-tint,#eaf1ff);border-radius:8px;padding:5px 10px;font-size:13px;white-space:nowrap;flex:0 0 auto;max-width:62%}" +
    ".sfc-law-formula p{margin:0}" +
    ".sfc-law-note{flex-basis:100%;color:#5b6378;font-size:11.5px;margin-top:2px}" +
    /* ملاحظة / احفظ / أخطاء */
    ".sfc-note{background:#f1f2f6;color:#3d4557;border-radius:10px;padding:8px 12px;font-size:12px;margin:6px 0}" +
    ".sfc-note p{margin:0}" +
    ".sfc-box{border-radius:12px;padding:10px 12px;margin:8px 0;font-size:12.5px}" +
    ".sfc-box h4{margin:0 0 6px;font-size:13px;font-weight:800}" +
    ".sfc-keep{background:#eef8ef;border:1px solid #cfe9d4}" +
    ".sfc-keep h4{color:#1f7a43}" +
    ".sfc-mistakes{background:#fdf0f0;border:1px solid #f3d0d0}" +
    ".sfc-mistakes h4{color:#b3261e}" +
    /* نمط / خطوة */
    ".sfc-pattern{display:flex;gap:10px;background:#fff;border:1px solid var(--sfc-line,#e3e6ef);border-radius:12px;padding:9px 12px;margin:6px 0;break-inside:avoid}" +
    ".sfc-num{width:24px;height:24px;border-radius:8px;background:var(--sfc,#2f6fed);color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;flex:0 0 auto}" +
    ".sfc-pattern-body{flex:1 1 auto;text-align:right}" +
    ".sfc-pattern-title{font-weight:800;color:#1f2937;font-size:13px}" +
    ".sfc-pattern-body p{margin:2px 0 0;font-size:12.5px;color:#3d4557}" +
    /* شبكة بادئات/وحدات */
    ".sfc-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px;margin:6px 0 10px}" +
    ".sfc-unit{background:#fff;border:1px solid var(--sfc-line,#d5e2ff);border-radius:10px;text-align:center;padding:8px 6px;break-inside:avoid}" +
    ".sfc-unit b{display:block;color:var(--sfc-deep,#1d4ed8);font-size:12.5px}" +
    ".sfc-unit i{font-style:normal;font-weight:800;color:var(--sfc,#2f6fed);display:block;margin:2px 0;direction:ltr}" +
    ".sfc-unit span{color:#5b6378;font-size:11px;direction:ltr;display:block;white-space:nowrap}" +
    ".sfc-unit-ref{font-style:normal;color:#5b6378;font-size:10px;display:block;margin-top:2px}" +
    /* جداول */
    ".summary-md table{width:100%;border-collapse:collapse;font-size:12.5px;margin:8px 0;background:#fff}" +
    ".summary-md th,.summary-md td{border:1px solid #e5e7ef;padding:6px 8px;text-align:right;vertical-align:middle}" +
    ".summary-md thead th{background:var(--sfc-tint,#eaf1ff);color:var(--sfc-deep,#1d4ed8);font-weight:800}" +
    ".summary-md tbody tr:nth-child(even) td{background:#fafbfe}" +
    "@media print{" +
    ".summary-md{background:#fff;padding:0;border-radius:0}" +
    ".sfc-cover,.sfc-intro,.sfc-law,.sfc-pattern,.sfc-unit,.sfc-box,.sfc-note{border-radius:10px}" +
    ".sfc-sec-head{break-after:avoid;page-break-after:avoid}" +
    ".sfc-h3{break-after:avoid;page-break-after:avoid}" +
    "}";

  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function inline(s) {
    return esc(String(s || "").trim())
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  var KINDS = {
    "غلاف": "cover", "cover": "cover",
    "مقدمة": "intro", "intro": "intro",
    "قانون": "law", "law": "law",
    "نمط": "pattern", "pattern": "pattern",
    "خطوة": "step", "step": "step",
    "احفظ": "keep", "keep": "keep",
    "أخطاء": "mistakes", "اخطاء": "mistakes", "mistakes": "mistakes",
    "ملاحظة": "note", "note": "note",
    "بطاقات": "units", "units": "units",
    "جدول": "table", "table": "table"
  };

  function splitBlocks(src) {
    var lines = String(src || "").split(/\r?\n/), out = [], buf = [], i = 0;
    function flush() {
      if (!buf.length) return;
      var text = buf.join("\n");
      if (text.trim()) out.push({ t: "md", text: text });
      buf = [];
    }
    while (i < lines.length) {
      var m = /^\s*:::\s*([^\s:]+)\s*(.*)$/.exec(lines[i]);
      if (m) {
        flush();
        var body = [];
        i++;
        while (i < lines.length && !/^\s*:::\s*$/.test(lines[i])) { body.push(lines[i]); i++; }
        i++;
        out.push({ t: "blk", kind: KINDS[m[1]] || m[1], arg: m[2].trim(), body: body });
        continue;
      }
      buf.push(lines[i]);
      i++;
    }
    flush();
    return out;
  }

  /* قيم صغيرة جوه بطاقات الوحدات: نحوّل LaTeX البسيط لرموز يونيكود بدل KaTeX */
  var SUP = { "-": "\u207B", "0": "\u2070", "1": "\u00B9", "2": "\u00B2", "3": "\u00B3", "4": "\u2074", "5": "\u2075", "6": "\u2076", "7": "\u2077", "8": "\u2078", "9": "\u2079" };
  function sup(str) {
    var ok = true, out = "";
    String(str).split("").forEach(function (ch) {
      if (SUP[ch]) out += SUP[ch]; else ok = false;
    });
    return ok ? out : null;
  }
  function plainUnit(v) {
    var t = String(v == null ? "" : v).trim();
    t = t.replace(/\$+/g, "");
    t = t.replace(/\\(?:mu|text\{?\}?|mathrm\{)/g, function (m) { return m.indexOf("mu") > -1 ? "\u03BC" : ""; });
    t = t.replace(/\\Omega/g, "\u03A9").replace(/\\rho/g, "\u03C1").replace(/\\sigma/g, "\u03C3");
    t = t.replace(/\\times/g, "\u00D7").replace(/\\cdot/g, "\u00B7").replace(/\\div/g, "\u00F7");
    t = t.replace(/\^\{([^}]*)\}/g, function (m, g) { var u = sup(g); return u == null ? "^" + g : u; });
    t = t.replace(/\^(-?[0-9])/g, function (m, g) { var u = sup(g); return u == null ? m : u; });
    t = t.replace(/\{/g, "").replace(/\}/g, "").replace(/\s+/g, " ").trim();
    return t;
  }

  function listHtml(body) {
    var items = body.map(function (l) {
      var t = String(l).replace(/^\s*(?:[-*\u2022]|\d+[.)])\s*/, "").trim();
      return t;
    }).filter(Boolean);
    if (!items.length) return "";
    return "<ul>" + items.map(function (t) { return "<li>" + inline(t) + "</li>"; }).join("") + "</ul>";
  }

  function renderBlock(b, md) {
    var arg = b.arg || "";
    var body = b.body || [];
    switch (b.kind) {
      case "cover": {
        var title = "", sub = "", chips = [];
        body.forEach(function (l) {
          var t = String(l).trim();
          if (!t) return;
          var m = /^(?:العنوان|title)\s*[:：]\s*(.+)$/i.exec(t);
          if (m) { title = m[1]; return; }
          m = /^(?:السطر|subtitle)\s*[:：]\s*(.+)$/i.exec(t);
          if (m) { sub = m[1]; return; }
          m = /^(?:شرائح|chips)\s*[:：]\s*(.+)$/i.exec(t);
          if (m) { chips = m[1].split(/[|·]/).map(function (x) { return x.trim(); }).filter(Boolean); return; }
        });
        if (!title) title = arg;
        return '<div class="sfc-cover">' +
          (title ? '<div class="sfc-cover-title">' + inline(title) + "</div>" : "") +
          (sub ? '<div class="sfc-sub">' + inline(sub) + "</div>" : "") +
          (chips.length ? '<div class="sfc-chips">' + chips.map(function (c) { return '<span class="sfc-chip">' + inline(c) + "</span>"; }).join("") + "</div>" : "") +
          "</div>";
      }
      case "intro":
        return '<div class="sfc-intro">' + (md(body.join("\n")) || "") + "</div>";
      case "note":
        return '<div class="sfc-note">' + (md(body.join("\n")) || "") + "</div>";
      case "keep":
        return '<div class="sfc-box sfc-keep"><h4>احفظها كويس</h4>' + listHtml(body) + "</div>";
      case "mistakes":
        return '<div class="sfc-box sfc-mistakes"><h4>أخطاء شائعة</h4>' + listHtml(body) + "</div>";
      case "law": {
        var formula = "", unit = "", notes = [];
        body.forEach(function (l) {
          var t = String(l).trim();
          if (!t) return;
          if (!formula && /\$[^$]+\$/.test(t)) { formula = t.replace(/^[-*]\s*/, ""); return; }
          var mu = /^(?:الوحدة|unit)\s*[:：]\s*(.+)$/i.exec(t);
          if (mu) { unit = mu[1]; return; }
          notes.push(t);
        });
        return '<div class="sfc-law">' +
          '<div class="sfc-law-main"><span class="sfc-law-name">' + inline(arg || "قانون") + "</span>" +
          (unit ? '<span class="sfc-law-unit">الوحدة: ' + inline(unit) + "</span>" : "") + "</div>" +
          (formula ? '<div class="sfc-law-formula">' + esc(formula) + "</div>" : "") +
          (notes.length ? '<div class="sfc-law-note">' + inline(notes.join(" ")) + "</div>" : "") +
          "</div>";
      }
      case "pattern":
      case "step": {
        var m2 = /^(\d+)\s*[.)\-:]?\s*(.*)$/.exec(arg);
        var num = m2 ? m2[1] : "";
        var name = m2 ? m2[2] : arg;
        return '<div class="sfc-pattern"><div class="sfc-num">' + esc(num || "+") + "</div>" +
          '<div class="sfc-pattern-body">' + (name ? '<div class="sfc-pattern-title">' + inline(name) + "</div>" : "") +
          (md(body.join("\n")) || "") + "</div></div>";
      }
      case "units": {
        var cards = body.map(function (l) {
          var parts = String(l).replace(/^\s*[-*]\s*/, "").split("|").map(function (x) { return x.trim(); });
          if (parts.length < 2) return "";
          var val = parts[2] || "", ref = "";
          var mr = /\[\s*ص\s*([^\]]+)\]\s*$/.exec(val);
          if (mr) { ref = mr[1].trim(); val = val.replace(mr[0], "").trim(); }
          return '<div class="sfc-unit"><b>' + inline(parts[0]) + "</b><i>" + esc(plainUnit(parts[1])) + "</i>" +
            (val ? "<span>" + esc(plainUnit(val)) + "</span>" : "") +
            (ref ? '<em class="sfc-unit-ref">ص ' + esc(ref) + "</em>" : "") + "</div>";
        }).filter(Boolean);
        return cards.length ? '<div class="sfc-grid">' + cards.join("") + "</div>" : (md(body.join("\n")) || "");
      }
      case "table":
        return md(body.join("\n")) || "";
      default:
        return md(body.join("\n")) || "";
    }
  }

  /* ---- تحويل ## لأقسام ملونة و ### لعناوين فرعية ---- */
  function sectionize(html) {
    var out = "";
    var re = /<h2[^>]*>([\s\S]*?)<\/h2>/g;
    var last = 0, m, idx = -1;
    var pieces = [];
    while ((m = re.exec(html))) {
      pieces.push({ text: html.slice(last, m.index), head: m[1] });
      last = m.index + m[0].length;
    }
    pieces.push({ text: html.slice(last), head: null });

    function stripTags(s) { return String(s).replace(/<[^>]+>/g, "").trim(); }
    function cleanPages(v) {
      return String(v || "").replace(/[\[\]«»]/g, "").replace(/^\s*ص\s*/, "").replace(/\s+/g, " ").trim();
    }

    out += pieces[0].text;
    for (var i = 1; i < pieces.length; i++) {
      var isPlain = /خريطة|فهرس|map|contents/i.test(stripTags(pieces[i - 1].head));
      if (!isPlain) idx++;
      var title = stripTags(pieces[i - 1].head).replace(/^القسم\s+\S+\s*[:：]\s*/, "").replace(/^\d+\s*[.)\-]\s*/, "");
      var pages = "";
      var mp = /^(.*?)[\s|·]*صفحات?\s*[:：]?\s*([0-9\u0660-\u0669\s\-–]+)$/.exec(title);
      if (mp) { title = mp[1].trim(); pages = cleanPages(mp[2]); }
      var body = pieces[i].text;
      var mp2 = /^\s*<p>\s*صفحات?\s*[:：]\s*([^<]+)<\/p>/.exec(body);
      if (mp2 && !pages) { pages = cleanPages(mp2[1]); body = body.slice(mp2[0].length); }
      out += '<section class="sfc-sec' + (isPlain ? " sfc-sec-plain" : "") + '" data-i="' + (idx % 6) + '">' +
        '<div class="sfc-sec-head">' + (isPlain ? "" : '<div class="sfc-badge">' + (idx + 1) + "</div>") +
        '<h2 class="sfc-sec-title">' + inline(title) + "</h2>" +
        (pages ? '<span class="sfc-pages">صفحات ' + esc(pages) + "</span>" : "") +
        "</div>" + body + "</section>";
    }
    return out.replace(/<h3([^>]*)>([\s\S]*?)<\/h3>/g, function (all, attrs, inner) {
      return '<div class="sfc-h3">' + inline(stripTags(inner)) + "</div>";
    });
  }

  function hasBlocks(src) {
    return /^\s*:::\s*\S/m.test(String(src || ""));
  }

  /* src: نص الملخص بعد التنضيف، md: دالة ترجّع HTML لمقطع ماركداون */
  function render(src, md) {
    if (!hasBlocks(src)) return null;
    var parts = splitBlocks(src);
    var html = parts.map(function (p) {
      if (p.t === "md") return md(p.text) || "";
      return renderBlock(p, md);
    }).join("");
    return sectionize(html);
  }

  function ensureCss() {
    if (document.getElementById("sf-cards-css")) return;
    var st = document.createElement("style");
    st.id = "sf-cards-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensureCss);
  else ensureCss();

  window.SFCards = { render: render, css: CSS, hasBlocks: hasBlocks, version: 1 };
})();

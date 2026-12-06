/* StudyFlow — عرض الملخصات بمكتبة markdown جاهزة (markdown-it) + تنضيف المحتوى.
   1) بيلغي المحوّل اليدوي القديم (sfMd) ويستخدم markdown-it من vendor/ — عناوين
      بترتيبها الصح (h1..h6 بدل h4 لكل حاجة)، قوايم متداخلة، جداول، اقتباسات.
   2) المعادلات بتتحمي قبل الـ markdown وبعدها بترجع زي ما هي ($...$) عشان
      sf-math.js يرسمها KaTeX جوه عنصر dir="ltr" — مفيش \frac يتحوّل (a)/(b).
   3) sfSanitizeSummary: بيشيل [ملاحظة: … ]، وأي <br> أو ### أو \1 سايبة من
      النموذج، وبيشيل قسم الأسئلة لو مالوش إجابات/حلول، وقسم «نقاط متوقعة في
      الامتحان».
   4) sfSummaryIssues: بيكشف البواقي اللي لسه موجودة (للاختبار واللوج). */
(function () {
  "use strict";
  if (window.__sfMd2Ready) return;
  window.__sfMd2Ready = true;

  /* ---------------- 1. كشف وتنضيف ---------- */
  var ANSWER_RE = /(الإجابة|الاجابة|الجواب|الحل|answer|solution)\s*[:：]/i;

  function headingLevel(line) {
    var m = /^(#{1,6})\s+/.exec(line);
    return m ? m[1].length : 0;
  }

  /* يمشي على الأقسام: drop(text, testFn, requireAnswers) */
  function dropSections(text, test, requireAnswers) {
    var lines = String(text || "").split(/\r?\n/);
    var out = [], i = 0;
    while (i < lines.length) {
      var lv = headingLevel(lines[i]);
      if (lv && test(lines[i])) {
        var j = i + 1, body = [];
        while (j < lines.length) {
          var l2 = headingLevel(lines[j]);
          if (l2 && l2 <= lv) break;
          body.push(lines[j]);
          j++;
        }
        if (requireAnswers && ANSWER_RE.test(body.join("\n"))) {
          for (var k = i; k < j; k++) out.push(lines[k]);
        }
        i = j;
        continue;
      }
      out.push(lines[i]);
      i++;
    }
    return out.join("\n");
  }

  /* جداول Markdown: سطر فاضي قبلها وبعدها، وصف فاصل لو النموذج نسيه —
     من غير كده الجدول بيتاكل جوه القوايم */
  function normalizeTables(text) {
    var lines = String(text || "").split(/\r?\n/);
    var out = [], i = 0;
    while (i < lines.length) {
      if (!/^\s*\|/.test(lines[i])) { out.push(lines[i]); i++; continue; }
      var block = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) { block.push(lines[i]); i++; }
      var cells = function (row) {
        return row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").length;
      };
      var isSep = function (row) {
        var cs = row.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
        return cs.length > 0 && cs.every(function (c) { return /^\s*:?-{2,}:?\s*$/.test(c); });
      };
      if (block.length && !isSep(block[1] || "")) {
        var n = cells(block[0]);
        var sep = "|";
        for (var k = 0; k < n; k++) sep += " --- |";
        block.splice(1, 0, sep);
      }
      if (out.length && out[out.length - 1].trim() !== "") out.push("");
      for (var j = 0; j < block.length; j++) out.push(block[j]);
      if (i < lines.length && lines[i].trim() !== "") out.push("");
    }
    return out.join("\n");
  }
  window.sfNormalizeTables = normalizeTables;

  function sfSanitizeSummary(src) {
    var s = String(src == null ? "" : src);
    if (!s) return "";
    /* [ملاحظة: …] بأي صياغة، ومعاها صيغة إنجليزي */
    s = s.replace(/\[\s*(?:ملاحظ[ةه]|ملحوظ[ةه])\s*:[^\]]*\]?/g, " ");
    s = s.replace(/\[\s*note\s*:[^\]]*\]?/gi, " ");
    /* وسوم HTML سايبة كنص */
    s = s.replace(/<\s*br\s*\/?\s*>/gi, "\n");
    s = s.replace(/<\s*\/?\s*(?:p|div|span|strong|b|i|em|u|ul|ol|li|h[1-6]|table|tr|td|th)\b[^>]*>/gi, " ");
    /* آثار backreference من regex غلط */
    s = s.replace(/\\[1-9](?![0-9])/g, "");
    /* ### في وسط سطر (مش عنوان) */
    s = s.replace(/([^\s#])[ \t]*#{3,}[ \t]*([^\s#])/g, "$1 $2");
    s = s.replace(/([^\s#])[ \t]*#{3,}[ \t]*$/gm, "$1");
    s = s.replace(/^[ \t]*#{4,}[ \t]*(?=\S)/gm, "### ");
    /* أقسام مش مسموح بيها في الملخص */
    s = dropSections(s, function (h) { return /أسئل|اسئل|questions?/i.test(h); }, true);
    s = dropSections(s, function (h) { return /نقاط\s+متوقعة\s+في\s+الامتحان|أسئلة\s+متوقعة\s+في\s+الامتحان/i.test(h); }, false);
    /* جداول نضيفة */
    s = normalizeTables(s);
    /* مسافات زيادة */
    s = s.replace(/[ \t]+\n/g, "\n");
    s = s.replace(/\n{3,}/g, "\n\n");
    return s.trim();
  }
  window.sfSanitizeSummary = sfSanitizeSummary;

  /* بيرجّع قايمة بالبواقي اللي لسه موجودة (بعد التنضيف المفروض تبقى فاضية) */
  function sfSummaryIssues(src) {
    var s = String(src == null ? "" : src);
    var out = [];
    if (/\[\s*ملاحظ[ةه]\s*:/.test(s)) out.push("note-block");
    if (/<\s*br\s*\/?\s*>/i.test(s)) out.push("br-tag");
    if (/(^|\s)#{3,}\s*$|####/.test(s)) out.push("hash-run");
    if (/\\[1-9](?![0-9])/.test(s)) out.push("backref");
    if (/\$[^$\n]*$/.test(s)) out.push("open-dollar");
    return out;
  }
  window.sfSummaryIssues = sfSummaryIssues;

  /* ---------------- 2. عناوين بشكل اسم ملف نضيف ---------- */
  function looksLikeFile(t) {
    var s = String(t || "");
    return /\.(pdf|docx?|pptx?|txt|md|rtf)$/i.test(s) ||
      /_{1,}/.test(s) ||
      /\b[0-9a-f]{8,}\b/i.test(s) ||
      /* اسم ملف بشرطات وأرقام من غير مسافات: physics-30-pages-2، 3-long_ar */
      (/^[A-Za-z0-9._-]+$/.test(s) && /[-._]/.test(s) && s.length >= 8) ||
      s.length > 90;
  }
  function cleanTitle(t) {
    var s = String(t || "").trim();
    if (!s || !looksLikeFile(s)) return s;
    var c = window.sfCleanTitle ? window.sfCleanTitle(s) : s.replace(/\.(pdf|docx?|txt|md)$/i, "");
    c = String(c || s).trim() || s;
    /* اسم ملف لاتيني بشرطات/نقط لسه زي ما هو: 2-physics-30-pages */
    if (/^[A-Za-z0-9._-]+$/.test(c)) c = c.replace(/[-_.]+/g, " ").replace(/\s{2,}/g, " ").trim() || c;
    return c;
  }
  window.sfCleanTitleLoose = cleanTitle;

  function cleanHeadings(mdText) {
    return String(mdText || "").split(/\r?\n/).map(function (line) {
      var m = /^(#{1,6})\s+(.*)$/.exec(line);
      if (!m) return line;
      return m[1] + " " + cleanTitle(m[2]);
    }).join("\n");
  }

  /* ---------------- 3. markdown-it ---------- */
  var MATH_RE = /\$\$([\s\S]+?)\$\$|\\\[([\s\S]+?)\\\]|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)/g;

  function protectMath(src) {
    var store = [];
    var text = String(src || "").replace(MATH_RE, function (m) {
      store.push(m);
      return "SFEQM" + (store.length - 1) + "ZZ";
    });
    return { text: text, store: store };
  }

  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function restoreMath(html, store) {
    if (!store.length) return html;
    return html.replace(/SFEQM(\d+)ZZ/g, function (m, n) {
      var v = store[Number(n)];
      return v == null ? m : esc(v);
    });
  }

  var engine = null;
  function getEngine() {
    if (engine) return engine;
    if (!window.markdownit) return null;
    engine = window.markdownit({
      html: false,        /* مفيش HTML خام جوه الملخص */
      linkify: true,
      breaks: true,       /* كل سطر يفضل سطر زي ما النموذج كتبه */
      typographer: false
    });
    return engine;
  }

  /* المحوّل الجديد. بيرجّع null لو المكتبة مش متاحة (وقتها الباندل يستخدم القديم) */
  window.SFMd2 = function (src) {
    try {
      var md = getEngine();
      if (!md) return null;
      var clean = sfSanitizeSummary(src);
      clean = cleanHeadings(clean);
      var renderMd = function (text) {
        var p = protectMath(text);
        return restoreMath(md.render(p.text), p.store);
      };
      /* لو الملخص مكتوب ببلوكات ::: (ستايل البطاقات) نستخدم محوّل البطاقات */
      if (window.SFCards && window.SFCards.hasBlocks(clean)) {
        var carded = window.SFCards.render(clean, renderMd);
        if (carded) return carded;
      }
      return renderMd(clean);
    } catch (e) {
      return null;
    }
  };

  /* ---------------- 4. تنضيف عنوان الملخص في القايمة ---------- */
  function cleanRowTitles() {
    var nodes = document.querySelectorAll(".summary-head b");
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      var t = el.textContent || "";
      var c = cleanTitle(t);
      if (c && c !== t.trim()) el.textContent = c;
    }
  }
  window.sfCleanRowTitles = cleanRowTitles;

  function schedule() {
    if (schedule.t) return;
    schedule.t = setTimeout(function () { schedule.t = null; cleanRowTitles(); }, 300);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule);
  else schedule();
  try {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { /* متصفح قديم */ }
})();

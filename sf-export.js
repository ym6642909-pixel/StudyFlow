/* StudyFlow — تصدير الملخص كملف PDF منظم
   يقرأ الملخص المعروض (.summary-md) ويرسمه على صفحات A4 بترتيب عربي صحيح
   (RTL، عناوين، نقاط، هوامش، ترقيم صفحات) ثم يبني الـ PDF بـ pdf-lib. */
(function () {
  "use strict";
  if (window.SFExport) return;

  var A4 = { w: 1240, h: 1754 };            /* A4 بحجم 150 dpi */
  var MARGIN = 92;
  var CONTENT_W = A4.w - MARGIN * 2;
  var FOOTER_H = 64;
  var FONT = 'Cairo, "Noto Naskh Arabic", "Segoe UI", Tahoma, sans-serif';
  var INK = "#111827", MUTED = "var(--sf-muted)", ACCENT = "#4f46e5", RULE = "#e5e7eb";

  function font(weight, size) { return weight + " " + size + "px " + FONT; }

  /* ---------------- اتجاه النص ---------------- */
  var RTL_RE = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
  var LTR_RE = /[A-Za-z\u00C0-\u024F]/;

  function wordDir(w) {
    if (RTL_RE.test(w)) return "rtl";
    if (LTR_RE.test(w) || /[0-9]/.test(w)) return "ltr";
    return "neu";
  }

  /* ترتيب الكلمات بصريًا لسطر عربي: اعكس الكلمات، ثم أعِد ترتيب مقاطع اللاتيني داخليًا */
  function visualWords(words) {
    var out = words.slice().reverse();
    var i = 0;
    while (i < out.length) {
      if (out[i].dir === "ltr") {
        var j = i;
        while (j < out.length && out[j].dir === "ltr") j++;
        var run = out.slice(i, j).reverse();
        for (var k = 0; k < run.length; k++) out[i + k] = run[k];
        i = j;
      } else i++;
    }
    return out;
  }

  /* ---------------- قراءة المحتوى من الـ DOM ---------------- */
  function collectRuns(node, bold, out) {
    for (var i = 0; i < node.childNodes.length; i++) {
      var n = node.childNodes[i];
      if (n.nodeType === 3) {
        if (n.nodeValue) out.push({ text: n.nodeValue, bold: bold });
      } else if (n.nodeType === 1) {
        var t = n.tagName.toLowerCase();
        if (t === "br") out.push({ text: "\n", bold: bold });
        else if (t === "script" || t === "style" || t === "svg") continue;
        else collectRuns(n, bold || t === "strong" || t === "b", out);
      }
    }
    return out;
  }

  function runsToWords(runs) {
    var words = [];
    for (var i = 0; i < runs.length; i++) {
      var r = runs[i];
      if (r.text === "\n") { words.push({ br: true }); continue; }
      var parts = r.text.split(/(\s+)/);
      for (var j = 0; j < parts.length; j++) {
        var p = parts[j];
        if (!p) continue;
        if (/^\s+$/.test(p)) { if (p.indexOf("\n") >= 0) words.push({ br: true }); continue; }
        var clean = p.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, "");
        if (!clean) continue;
        words.push({ text: clean, bold: r.bold, dir: wordDir(clean) });
      }
    }
    return words;
  }

  function wordsOf(el) { return runsToWords(collectRuns(el, false, [])); }

  /* ---------------- محرك التنسيق ---------------- */
  function Job(opts) {
    this.title = opts.title || "ملخص";
    this.subtitle = opts.subtitle || "";
    this.pages = [];
    this.ctx = null;
    this.y = 0;
  }

  Job.prototype.bottom = function () { return A4.h - MARGIN - FOOTER_H; };

  Job.prototype.newPage = function () {
    var c = document.createElement("canvas");
    c.width = A4.w; c.height = A4.h;
    var x = c.getContext("2d");
    x.fillStyle = "#ffffff";
    x.fillRect(0, 0, A4.w, A4.h);
    x.textBaseline = "middle";
    this.pages.push({ canvas: c, ctx: x });
    this.ctx = x;
    this.y = this.pages.length === 1 ? MARGIN + 168 : MARGIN + 48;
  };

  Job.prototype.ensure = function (h) {
    if (!this.ctx || this.y + h > this.bottom()) this.newPage();
  };

  /* قياس عرض الكلمات */
  Job.prototype.measure = function (words, size, baseWeight) {
    var ctx = this.ctx;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.br) { w.width = 0; continue; }
      ctx.font = font(w.bold ? 700 : baseWeight, size);
      w.width = ctx.measureText(w.text).width;
    }
    return words;
  };

  Job.prototype.spaceWidth = function (size, weight) {
    this.ctx.font = font(weight || 400, size);
    return this.ctx.measureText(" ").width;
  };

  /* تقسيم الكلمات على سطور */
  Job.prototype.wrap = function (words, size, baseWeight, maxW) {
    this.measure(words, size, baseWeight);
    var space = this.spaceWidth(size, baseWeight);
    var lines = [], cur = [], curW = 0;
    for (var i = 0; i < words.length; i++) {
      var w = words[i];
      if (w.br) { if (cur.length) lines.push(cur); cur = []; curW = 0; continue; }
      var add = cur.length ? space + w.width : w.width;
      if (cur.length && curW + add > maxW) { lines.push(cur); cur = [w]; curW = w.width; }
      else { cur.push(w); curW += add; }
    }
    if (cur.length) lines.push(cur);
    return lines;
  };

  /* رسم سطر واحد داخل نطاق [left, right] */
  Job.prototype.drawLine = function (words, size, baseWeight, right, left, baseline, color) {
    var ctx = this.ctx;
    var baseRTL = false;
    for (var i = 0; i < words.length; i++) if (words[i].dir === "rtl") { baseRTL = true; break; }
    var seq = baseRTL ? visualWords(words) : words.slice();
    var space = this.spaceWidth(size, baseWeight);
    var total = 0;
    for (var j = 0; j < seq.length; j++) total += seq[j].width + (j ? space : 0);
    var x = baseRTL ? right - total : left;
    if (baseRTL && x < left) x = left;
    ctx.fillStyle = color || INK;
    ctx.textAlign = "left";
    var dir = baseRTL ? "rtl" : "ltr";
    for (var k = 0; k < seq.length; k++) {
      var w = seq[k];
      ctx.direction = dir;
      ctx.font = font(w.bold ? 700 : baseWeight, size);
      ctx.fillText(w.text, x, baseline);
      x += w.width + space;
    }
    ctx.direction = "ltr";
  };

  /* فقرة/عنوان: يرسم كتلة نصية كاملة مع تقسيم الصفحات */
  Job.prototype.textBlock = function (words, o) {
    var size = o.size, weight = o.weight, lineH = o.lineH;
    var indent = o.indent || 0;
    var right = A4.w - MARGIN - indent;
    var left = MARGIN + (o.bulletIndent || 0);
    var lines = this.wrap(words, size, weight, right - left);
    if (!lines.length) return;
    for (var i = 0; i < lines.length; i++) {
      this.ensure(lineH);
      var baseline = this.y + lineH / 2;
      if (i === 0 && o.bullet) {
        var ctx = this.ctx;
        ctx.fillStyle = o.bulletColor || ACCENT;
        ctx.font = font(700, size);
        ctx.textAlign = "left";
        ctx.direction = "ltr";
        ctx.fillText(o.bullet, A4.w - MARGIN - (o.bulletX || 0), baseline);
      }
      this.drawLine(lines[i], size, weight, right, left, baseline, o.color);
      this.y += lineH;
    }
    this.y += o.after || 0;
  };

  Job.prototype.heading = function (el, level) {
    var words = wordsOf(el);
    if (!words.length) return;
    var sizes = { 1: 32, 2: 29, 3: 26, 4: 24, 5: 22, 6: 21 };
    var size = sizes[level] || 24;
    var gapBefore = level <= 2 ? 26 : 22;
    var lineH = Math.round(size * 1.55);
    this.ensure(gapBefore + lineH * 2);
    this.y += gapBefore;
    /* شريط لون على يمين العنوان */
    var barTop = this.y + 6;
    this.ctx.fillStyle = level <= 2 ? ACCENT : "#8b5cf6";
    var barH = lineH - 14;
    if (barH > 0) {
      this.ctx.beginPath();
      if (this.ctx.roundRect) this.ctx.roundRect(A4.w - MARGIN - 5, barTop, 5, barH, 3);
      else this.ctx.rect(A4.w - MARGIN - 5, barTop, 5, barH);
      this.ctx.fill();
    }
    this.textBlock(words, {
      size: size, weight: 700, lineH: lineH, indent: 20, after: 8,
      color: level <= 3 ? "#1e1b4b" : INK
    });
  };

  Job.prototype.paragraph = function (el) {
    var words = wordsOf(el);
    if (!words.length) return;
    this.textBlock(words, { size: 20, weight: 400, lineH: 34, after: 14, color: "#1f2937" });
  };

  Job.prototype.list = function (el, depth) {
    var ordered = el.tagName.toLowerCase() === "ol";
    var kids = el.children;
    var n = 0;
    for (var i = 0; i < kids.length; i++) {
      var li = kids[i];
      if (li.tagName.toLowerCase() !== "li") continue;
      n++;
      var indent = 22 + (depth || 0) * 30;
      /* النص المباشر فقط (بدون قوائم متداخلة) */
      var holder = document.createElement("div");
      for (var c = 0; c < li.childNodes.length; c++) {
        var ch = li.childNodes[c];
        if (ch.nodeType === 1 && /^(ul|ol)$/i.test(ch.tagName)) continue;
        holder.appendChild(ch.cloneNode(true));
      }
      var words = wordsOf(holder);
      if (words.length) {
        this.textBlock(words, {
          size: 20, weight: 400, lineH: 34, after: 8,
          indent: indent + 26, bulletIndent: 0,
          bullet: ordered ? (n + ".") : "•", bulletX: indent, color: "#1f2937"
        });
      }
      for (var c2 = 0; c2 < li.children.length; c2++) {
        var sub = li.children[c2];
        if (/^(ul|ol)$/i.test(sub.tagName)) this.list(sub, (depth || 0) + 1);
      }
    }
    this.y += 8;
  };

  Job.prototype.rule = function () {
    this.ensure(24);
    this.y += 10;
    this.ctx.fillStyle = RULE;
    this.ctx.fillRect(MARGIN, this.y, CONTENT_W, 2);
    this.y += 14;
  };

  Job.prototype.render = function (root) {
    this.newPage();
    var kids = root.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      var tag = el.tagName.toLowerCase();
      if (tag === "ul" || tag === "ol") this.list(el, 0);
      else if (tag === "hr") this.rule();
      else if (/^h[1-6]$/.test(tag)) this.heading(el, parseInt(tag.charAt(1), 10));
      else if (tag === "p" || tag === "div" || tag === "blockquote") this.paragraph(el);
      else if (tag === "table") this.paragraph(el);
      else this.paragraph(el);
    }
    if (!this.pages.length || (this.pages.length === 1 && this.y <= MARGIN + 168)) {
      /* لا يوجد محتوى: اكتب سطرًا بديلًا */
      this.ensure(40);
      this.textBlock([{ text: "(الملخص فاضي)", dir: "rtl", bold: false, width: 0 }], {
        size: 20, weight: 400, lineH: 34, after: 0, color: MUTED
      });
    }
  };

  /* نص سطر واحد مع محاذاة (يُستخدم للترويسة والتذييل) */
  Job.prototype.singleLine = function (ctx, text, o) {
    var words = runsToWords([{ text: text, bold: !!o.bold }]);
    if (!words.length) return;
    var size = o.size, weight = o.bold ? 700 : 400;
    for (var i = 0; i < words.length; i++) {
      ctx.font = font(words[i].bold ? 700 : weight, size);
      words[i].width = ctx.measureText(words[i].text).width;
    }
    var baseRTL = false;
    for (var j = 0; j < words.length; j++) if (words[j].dir === "rtl") { baseRTL = true; break; }
    var seq = baseRTL ? visualWords(words) : words.slice();
    var space = (ctx.font = font(weight, size), ctx.measureText(" ").width);
    var total = 0;
    for (var k = 0; k < seq.length; k++) total += seq[k].width + (k ? space : 0);
    var x = o.align === "right" ? o.x - total : (o.align === "center" ? o.x - total / 2 : o.x);
    ctx.fillStyle = o.color || INK;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    var dir = baseRTL ? "rtl" : "ltr";
    for (var m = 0; m < seq.length; m++) {
      var w = seq[m];
      ctx.direction = dir;
      ctx.font = font(w.bold ? 700 : weight, size);
      ctx.fillText(w.text, x, o.y);
      x += w.width + space;
    }
    ctx.direction = "ltr";
  };

  /* ترقيم الصفحات + ترويسة */
  Job.prototype.decorate = function () {
    var total = this.pages.length;
    for (var i = 0; i < total; i++) {
      var ctx = this.pages[i].ctx;
      if (i === 0) {
        ctx.fillStyle = "#eef0ff";
        ctx.fillRect(0, 0, A4.w, 156);
        ctx.fillStyle = ACCENT;
        ctx.fillRect(0, 152, A4.w, 4);
        ctx.font = font(800, 30);
        ctx.fillStyle = ACCENT;
        ctx.textAlign = "left";
        ctx.direction = "ltr";
        ctx.fillText("StudyFlow", MARGIN, 56);
        ctx.font = font(400, 17);
        ctx.fillStyle = MUTED;
        ctx.direction = "rtl";
        this.singleLine(ctx, "ملخص دراسي مُنظَّم", { x: MARGIN, y: 96, size: 17, align: "left", color: MUTED });
        /* العنوان على اليمين */
        var size = 27;
        var words = runsToWords([{ text: this.title, bold: true }]);
        for (var s = 0; s < 4; s++) {
          var wsum = 0;
          for (var q = 0; q < words.length; q++) {
            ctx.font = font(700, size);
            words[q].width = ctx.measureText(words[q].text).width;
            wsum += words[q].width;
          }
          if (wsum <= CONTENT_W * 0.62 || size <= 17) break;
          size -= 3;
        }
        this.singleLine(ctx, this.title, { x: A4.w - MARGIN, y: 54, size: size, bold: true, align: "right", color: INK });
        if (this.subtitle) {
          this.singleLine(ctx, this.subtitle, { x: A4.w - MARGIN, y: 96, size: 16, align: "right", color: MUTED });
        }
      } else {
        ctx.fillStyle = MUTED;
        this.singleLine(ctx, this.title, { x: A4.w - MARGIN, y: MARGIN - 8, size: 15, align: "right", color: MUTED });
        ctx.fillStyle = RULE;
        ctx.fillRect(MARGIN, MARGIN + 8, CONTENT_W, 1);
      }
      /* التذييل */
      ctx.fillStyle = RULE;
      ctx.fillRect(MARGIN, A4.h - MARGIN + 6, CONTENT_W, 1);
      this.singleLine(ctx, "الملخص من StudyFlow", { x: A4.w - MARGIN, y: A4.h - MARGIN + 34, size: 15, align: "right", color: MUTED });
      ctx.font = font(400, 15);
      ctx.fillStyle = MUTED;
      ctx.textAlign = "left";
      ctx.direction = "ltr";
      ctx.fillText((i + 1) + " / " + total, MARGIN, A4.h - MARGIN + 34);
    }
  };

  /* ---------------- بناء الـ PDF ---------------- */
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = function () { resolve(true); };
      s.onerror = function () { reject(new Error("script-failed")); };
      document.head.appendChild(s);
    });
  }

  function ensurePdfLib() {
    if (window.PDFLib) return Promise.resolve(true);
    if (!window.__sfExportPdfLib) {
      window.__sfExportPdfLib = loadScript("/StudyFlow/vendor/pdf-lib.min.js");
    }
    return window.__sfExportPdfLib.then(function () {
      if (!window.PDFLib) throw new Error("pdf-lib-missing");
      return true;
    });
  }

  function canvasToBytes(canvas) {
    var dataUrl = canvas.toDataURL("image/jpeg", 0.9);
    var bin = atob(dataUrl.split(",")[1]);
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  async function buildPdf(job) {
    await ensurePdfLib();
    var doc = await PDFLib.PDFDocument.create();
    doc.setTitle(job.title);
    doc.setSubject("ملخص دراسي من StudyFlow");
    doc.setProducer("StudyFlow");
    doc.setCreator("StudyFlow");
    for (var i = 0; i < job.pages.length; i++) {
      var img = await doc.embedJpg(canvasToBytes(job.pages[i].canvas));
      var page = doc.addPage([595.28, 841.89]);
      page.drawImage(img, { x: 0, y: 0, width: 595.28, height: 841.89 });
    }
    return await doc.save();
  }

  function safeName(s) {
    return String(s || "ملخص").replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim().slice(0, 60) || "ملخص";
  }

  function download(bytes, name) {
    var blob = new Blob([bytes], { type: "application/pdf" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(url);
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 5000);
  }

  function toast(msg, bad) {
    var d = document.createElement("div");
    d.textContent = msg;
    d.style.cssText = "position:fixed;inset-inline:0;bottom:24px;margin:auto;max-width:min(92vw,520px);" +
      "background:" + (bad ? "#b91c1c" : "#111827") + ";color:#fff;font:600 15px/1.6 Cairo,sans-serif;" +
      "padding:12px 18px;border-radius:14px;text-align:center;z-index:100050;box-shadow:0 12px 30px rgba(0,0,0,.28)";
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 4200);
  }

  async function fontsReady() {
    try {
      if (document.fonts && document.fonts.load) {
        await document.fonts.load(font(400, 20));
        await document.fonts.load(font(700, 20));
        await document.fonts.load(font(800, 30));
      }
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
    } catch (e) { /* الخط الافتراضي يكفي */ }
  }

  /* يبني الـ PDF من عنصر .summary-md ويرجّع {pages, bytes} */
  async function build(mdEl, meta) {
    meta = meta || {};
    await fontsReady();
    var job = new Job({ title: meta.title || "ملخص", subtitle: meta.subtitle || "" });
    /* المعادلات بترسم بـ KaTeX على الشاشة، والـ PDF بيترسم على canvas فبياخد نسخة نصية */
    job.render(window.sfMathPlainClone ? window.sfMathPlainClone(mdEl) : mdEl);
    job.decorate();
    var bytes = await buildPdf(job);
    return { pages: job.pages.length, bytes: bytes, job: job };
  }

  function findRow(title) {
    var rows = document.querySelectorAll(".summary-row");
    for (var i = 0; i < rows.length; i++) {
      var b = rows[i].querySelector(".summary-head b");
      if (b && b.textContent.trim() === title) return rows[i];
    }
    return null;
  }

  function waitBody(row, ms) {
    return new Promise(function (resolve) {
      var t0 = Date.now();
      (function tick() {
        var body = row.querySelector(".summary-body");
        if (body || Date.now() - t0 > ms) return resolve(body);
        setTimeout(tick, 100);
      })();
    });
  }

  /* يفتح الملخص لو مقفول، ثم يصدّره */
  /* نافذة صغيرة تعدّل العنوان قبل التصدير (بيرجّع null لو المستخدم لغى) */
  function askTitle(initial) {
    return new Promise(function (resolve) {
      var bg = document.createElement("div");
      bg.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:100060;display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl;font-family:Cairo,sans-serif";
      var card = document.createElement("div");
      card.style.cssText = "background:#fff;color:#182033;border-radius:16px;max-width:440px;width:100%;padding:18px;box-shadow:0 18px 44px rgba(0,0,0,.28)";
      card.innerHTML = '<h3 style="margin:0 0 6px;font-size:17px">عنوان الملخص في الـ PDF</h3>' +
        '<p style="margin:0 0 12px;font-size:13px;line-height:1.8;color:var(--sf-muted)">العنوان اتنضّف من اسم الملف. تقدر تعدّله قبل التصدير، وهيكتب في رأس وتذييل الصفحات.</p>';
      var inp = document.createElement("input");
      inp.type = "text";
      inp.value = initial || "";
      inp.setAttribute("dir", "auto");
      inp.style.cssText = "width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #d1d5db;border-radius:10px;font:inherit;font-size:15px";
      card.appendChild(inp);
      var bar = document.createElement("div");
      bar.style.cssText = "display:flex;gap:8px;margin-top:14px;flex-wrap:wrap";
      var ok = document.createElement("button");
      ok.type = "button"; ok.className = "primary-btn"; ok.textContent = "تصدير PDF";
      var no = document.createElement("button");
      no.type = "button"; no.className = "primary-btn"; no.textContent = "إلغاء";
      no.style.background = "#eef0f4"; no.style.color = "#182033";
      bar.appendChild(ok); bar.appendChild(no);
      card.appendChild(bar);
      bg.appendChild(card);
      document.body.appendChild(bg);
      var done = false;
      function close(v) { if (done) return; done = true; if (bg.parentNode) bg.parentNode.removeChild(bg); resolve(v); }
      ok.onclick = function () { close(inp.value); };
      no.onclick = function () { close(null); };
      bg.addEventListener("click", function (e) { if (e.target === bg) close(null); });
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") { e.preventDefault(); close(inp.value); }
        else if (e.key === "Escape") close(null);
      });
      setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) {} }, 60);
    });
  }

  async function exportRow(row, btn) {
    var headEl = row.querySelector(".summary-head b");
    var title = headEl ? headEl.textContent.trim() : "ملخص";
    /* عنوان منضّف + قابل للتعديل قبل التصدير */
    var suggested = window.sfCleanTitleLoose ? window.sfCleanTitleLoose(title)
      : (window.sfCleanTitle ? window.sfCleanTitle(title) : title);
    var edited = await askTitle(suggested);
    if (edited === null) return null;
    var pdfTitle = String(edited || "").trim() || suggested || "ملخص";
    var old = btn ? btn.innerHTML : "";
    if (btn) { btn.innerHTML = "بنجهّز الـ PDF…"; btn.style.opacity = "0.7"; }
    try {
      if (!row.querySelector(".summary-body")) {
        var h = row.querySelector(".summary-head");
        if (h) h.click();
        await new Promise(function (r) { setTimeout(r, 150); });
        row = findRow(title) || row;
      }
      var body = await waitBody(row, 1500);
      var md = body ? body.querySelector(".summary-md") : row.querySelector(".summary-md");
      if (!md) { toast("مفيش ملخص للتصدير", true); return null; }
      var head2 = row.querySelector(".summary-head b");
      var small = row.querySelector(".summary-head small");
      /* الطريقة الجديدة: HTML + طباعة المتصفح — بتخلي المتصفح يرتب RTL والجداول
         والمعادلات. لو فشلت (نافذة متقفلة/طباعة مش متاحة) بنكمّل بالطريقة القديمة. */
      if (window.SFPrint) {
        var printed = false;
        var sub = small ? small.textContent.trim() : "";
        if (window.sfCleanTitleLoose) {
          sub = sub.replace(/«([^»]+)»/g, function (m, inner) { return "«" + window.sfCleanTitleLoose(inner) + "»"; });
          sub = sub.replace(/[A-Za-z0-9._\-]+\.pdf/gi, function (m) { return window.sfCleanTitleLoose(m); });
        }
        try { printed = await window.SFPrint.print(row, pdfTitle, sub); } catch (e) { printed = false; }
        if (printed) {
          toast("اتفتحت نافذة الطباعة — اختار «حفظ كـ PDF» من قائمة الطابعات.");
          return { printed: true, pages: null };
        }
      }
      var res = await build(md, {
        title: pdfTitle,
        subtitle: small ? small.textContent.trim() : ""
      });
      download(res.bytes, safeName(pdfTitle) + " - ملخص StudyFlow.pdf");
      toast("تم تنزيل الملخص PDF (" + res.pages + (res.pages === 1 ? " صفحة" : " صفحات") + ")");
      return res;
    } catch (err) {
      toast("التصدير ما نجحش: " + (err && err.message ? err.message : "خطأ غير متوقع"), true);
      return null;
    } finally {
      if (btn) { btn.innerHTML = old; btn.style.opacity = ""; }
    }
  }

  /* ---------------- زرار التصدير ---------------- */
  var ICON = '<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" ' +
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>' +
    '<polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>';

  function inject() {
    var rows = document.querySelectorAll(".summary-row");
    for (var i = 0; i < rows.length; i++) {
      var row = rows[i];
      if (row.querySelector(".sf-export-btn")) continue;
      var head = row.querySelector(".summary-head");
      if (!head) continue;
      var btn = document.createElement("span");
      btn.className = "sf-export-btn";
      btn.setAttribute("role", "button");
      btn.setAttribute("tabindex", "0");
      btn.setAttribute("title", "نزّل الملخص كملف PDF منظم");
      btn.innerHTML = ICON + " <span>تصدير PDF</span>";
      btn.style.cssText = "display:inline-flex;align-items:center;gap:6px;margin-inline-end:12px;padding:6px 11px;" +
        "border-radius:10px;background:#eef0ff;color:#4f46e5;font:700 13px/1 Cairo,sans-serif;cursor:pointer;white-space:nowrap";
      btn.addEventListener("click", function (ev) {
        ev.preventDefault();
        ev.stopPropagation();
        exportRow(this.closest(".summary-row"), this);
      });
      btn.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          ev.stopPropagation();
          exportRow(this.closest(".summary-row"), this);
        }
      });
      var chev = head.querySelector("svg");
      if (chev && chev.parentNode === head) head.insertBefore(btn, chev);
      else head.appendChild(btn);
    }
  }

  var pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; inject(); }, 250);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", schedule);
  else schedule();
  try {
    new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) { /* متصفح قديم */ }

  window.SFExport = { build: build, exportRow: exportRow, inject: inject, version: 1 };
})();

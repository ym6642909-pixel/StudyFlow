/* sf-summary.js — ملخصات أطول وأدق لمكتبة الملفات.
   - تقسيم الملف بالصفحات (5-8 صفحات في الدفعة) وتلخيص كل جزء لوحده (map).
   - دمج الأجزاء في ملخص واحد بفهرس (reduce) مع مراجع [ص N] في كل نقطة.
   - اختيار مستوى الملخص قبل التوليد: مختصر / مفصّل / قوانين وأمثلة فقط.
   - القوانين بمعاني الرموز والوحدات، والجداول كاملة، والأمثلة المحلولة بخطواتها.
   - ممنوع تأليف نقاط امتحان أو أسئلة من خارج الملف.
   - كشف النص العربي التالف بعد الاستخراج، وقراءة الصفحات كصور (OCR) مع رسالة واضحة.
   يتكلم مع التطبيق من خلال دالتين عامتين يستخدمهما الباندل لو موجودتين:
   window.sfPageText(buf) و window.sfDeepSummaryV2(text, name). */
(function () {
  if (window.sfSummaryV2) return;

  var AI_DEFAULT = { url: "https://studyflow-ai.ym6642909.workers.dev", model: "gemini-3.5-flash-lite", key: "" };
  var CMAP = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/";
  var TESS_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js";
  var TESS_SRI = "sha384-2BQ3U3OdKOb0Uczxqr41I9UvZkzr4V9Hv8uSzMMZAlmhsFClvdZX5wi5fDCzG+tM";

  var LEVELS = {
    brief: { name: "مختصر", per: 70, min: 700, max: 1400 },
    detailed: { name: "مفصّل", per: 90, min: 1500, max: 5000 },
    laws: { name: "قوانين وأمثلة فقط", per: 45, min: 600, max: 2500 }
  };
  var PAGES_PER_BATCH = 6;
  var MAX_BATCH_CHARS = 11000;
  var MAX_CHUNKS = 14;
  var MAX_OCR_PAGES = 80;
  var MAX_VISION_PAGES = 6;

  var calls = 0;
  var busy = false;

  /* ---------- واجهة صغيرة ---------- */
  function box(id, css) {
    var d = document.getElementById(id);
    if (d) return d;
    d = document.createElement("div");
    d.id = id;
    d.style.cssText = css;
    document.body.appendChild(d);
    return d;
  }

  function toast(msg, ms) {
    var d = box("sf-sum-toast",
      "position:fixed;inset-inline:0;bottom:24px;margin:auto;max-width:min(92vw,560px);" +
      "background:#111827;color:#fff;font:600 15px/1.7 Cairo,sans-serif;padding:12px 18px;" +
      "border-radius:14px;text-align:center;z-index:2147482000;box-shadow:0 12px 30px rgba(0,0,0,.28);direction:rtl");
    d.textContent = msg;
    d.style.display = "block";
    clearTimeout(d._t);
    d._t = setTimeout(function () { d.style.display = "none"; }, ms || 5000);
  }

  function prog(text) {
    var d = box("sf-sum-prog",
      "position:fixed;inset-inline:0;bottom:88px;margin:auto;max-width:min(92vw,560px);" +
      "background:#4c3fb8;color:#fff;font:700 14px/1.6 Cairo,sans-serif;padding:10px 16px;" +
      "border-radius:12px;text-align:center;z-index:2147482000;direction:rtl;box-shadow:0 10px 26px rgba(0,0,0,.25)");
    if (!text) { d.style.display = "none"; return; }
    d.textContent = text;
    d.style.display = "block";
  }

  /* ---------- إعدادات المساعد ---------- */
  function cfg() {
    var c = { url: AI_DEFAULT.url, model: AI_DEFAULT.model, key: AI_DEFAULT.key };
    try {
      var s = JSON.parse(localStorage.getItem("sf_ai_v2") || "{}");
      if (s && typeof s === "object") {
        if (typeof s.url === "string" && s.url) c.url = s.url;
        if (typeof s.model === "string" && s.model) c.model = s.model;
        if (typeof s.key === "string") c.key = s.key;
      }
    } catch (e) { /* الافتراضي يكفي */ }
    if (!String(c.key).trim() && c.url === "https://generativelanguage.googleapis.com/v1beta/openai") c.url = AI_DEFAULT.url;
    return c;
  }

  function devId() {
    try {
      var k = localStorage.getItem("sf_device_id");
      if (!k || k.length < 6) {
        k = "d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
        localStorage.setItem("sf_device_id", k);
      }
      return k;
    } catch (e) { return "anon"; }
  }

  function known(msg) {
    var e = new Error(msg);
    e.sfKnown = true;
    return e;
  }

  function limitMsg() {
    return "وصلت للحد اليومي للمساعد المجاني (30 رسالة في اليوم). تقدر ترجع بكرة، أو تحط مفتاح Gemini بتاعك من «الإعدادات» وتستخدم المساعد من غير حد يومي.";
  }

  /* نداء واحد للمساعد، بنفس طريقة التطبيق (X-SF-Device + عدّاد sf_ai_daily) */
  async function aiCall(messages) {
    var c = cfg();
    var shared = !String(c.key).trim() || c.url.indexOf("studyflow-ai.ym6642909.workers.dev") >= 0;
    var day = new Date().toISOString().slice(0, 10);
    var q = { day: day, n: 0 };
    try {
      var q0 = JSON.parse(localStorage.getItem("sf_ai_daily") || "null");
      if (q0 && q0.day === day) q = q0;
    } catch (e) { /* عدّاد جديد */ }
    if (shared && (q.n || 0) >= 30) throw known(limitMsg());
    var res = await fetch(String(c.url).replace(/\/+$/, "") + "/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-SF-Device": devId(),
        Authorization: "Bearer " + String(c.key || "").trim()
      },
      body: JSON.stringify({ model: String(c.model).trim(), messages: messages })
    });
    if (!res.ok) {
      var p = "";
      try { p = await res.text(); } catch (e) { p = ""; }
      if (res.status === 429 && /SF_DAILY_LIMIT/.test(p)) throw known(limitMsg());
      if (res.status === 429 || res.status === 503 || /quota|rate.?limit|exceeded|RESOURCE_EXHAUSTED/i.test(p)) {
        throw known("المساعد المجاني مشغول دلوقتي: عدد الرسائل المسموح خلص مؤقتًا. استنى دقيقة وجرّب تاني، ولو اتكرر حط مفتاح Gemini من «الإعدادات».");
      }
      throw known("خطأ " + res.status + " من الخدمة" + (p ? ": " + p.slice(0, 160) : ""));
    }
    if (shared) {
      q.n = (q.n || 0) + 1;
      try { localStorage.setItem("sf_ai_daily", JSON.stringify(q)); } catch (e) { /* مساحة ممتلئة */ }
    }
    calls++;
    var data = await res.json();
    var txt = data && data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : "";
    if (typeof txt !== "string" || !txt.trim()) throw known("رد فارغ أو غير متوقع من الخدمة");
    return txt.trim();
  }

  /* ---------- استخراج النص صفحة بصفحة ---------- */
  async function openPdf(buf) {
    var lib = window.pdfjsLib;
    if (!lib) throw known("قارئ PDF مش محمّل. حدّث الصفحة وجرّب تاني.");
    var data = buf instanceof ArrayBuffer ? buf.slice(0) : buf;
    return await lib.getDocument({ data: data, cMapUrl: CMAP, cMapPacked: true }).promise;
  }

  function pageText(items) {
    var s = "";
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (!it || typeof it.str !== "string") continue;
      var z = it.str;
      if (s && z && !/[\u3000-\u9fff\uff00-\uffef]$/.test(s) && !/^[\u3000-\u9fff\uff00-\uffef]/.test(z) && !/\s$/.test(s)) s += " ";
      s += z;
      if (it.hasEOL) s += "\n";
    }
    return s.replace(/[ \t]{3,}/g, "  ").replace(/\n{3,}/g, "\n\n").trim();
  }

  async function extractPages(buf) {
    var pdf = await openPdf(buf);
    var out = [];
    try {
      for (var p = 1; p <= pdf.numPages; p++) {
        var page = await pdf.getPage(p);
        var tc = await page.getTextContent();
        out.push({ n: p, text: pageText(tc.items) });
      }
    } finally {
      try { pdf.destroy(); } catch (e) { /* خلاص */ }
    }
    return out;
  }

  /* ---------- صحة النص العربي ---------- */
  function health(text) {
    var t = String(text || "").replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "");
    var letters = (t.match(/[A-Za-z\u0621-\u064A\uFB50-\uFDFF\uFE70-\uFEFF]/g) || []).length;
    var arabic = (t.match(/[\u0621-\u064A]/g) || []).length;
    var pres = (t.match(/[\uFB50-\uFDFF\uFE70-\uFEFF]/g) || []).length;
    var words = t.split(/\s+/).filter(function (w) { return w.length > 0; });
    var arWords = words.filter(function (w) { return /[\u0621-\u064A]/.test(w); });
    var clean = arWords.filter(function (w) {
      var s = w.replace(/[.,:;()\[\]{}«»"'!?؟،…\-–—/\\]/g, "");
      return s.length >= 2 && /^[\u0621-\u064A\u064B-\u0652\u0670\u0640]+$/.test(s);
    });
    var ratio = arWords.length ? clean.length / arWords.length : 0;
    var al = arWords.filter(function (w) { return /^ال/.test(w); }).length;
    var alShare = arWords.length ? al / arWords.length : 0;
    var reason = "";
    if (pres > 30 && pres > arabic * 0.5) reason = "presentation";
    else if (t.replace(/\s/g, "").length < 60) reason = "empty";
    else if (arWords.length >= 12 && ratio < 0.45) reason = "garbled";
    else if (arWords.length === 0 && pres > 10) reason = "presentation";
    else if (arWords.length >= 25 && alShare < 0.04) reason = "reversed";
    return { ok: !reason, reason: reason, ratio: ratio, alShare: alShare, arabicWords: arWords.length, pres: pres, letters: letters };
  }

  /* ---------- OCR لما النص يطلع تالف ---------- */
  function loadTess() {
    if (window.Tesseract) return Promise.resolve();
    if (window.__sfTessP) return window.__sfTessP;
    window.__sfTessP = new Promise(function (ok, no) {
      var s = document.createElement("script");
      s.src = TESS_URL;
      s.integrity = TESS_SRI;
      s.crossOrigin = "anonymous";
      s.onload = function () { ok(); };
      s.onerror = function () { window.__sfTessP = null; no(known("تعذر تحميل أداة قراءة الصور.")); };
      document.head.appendChild(s);
    });
    return window.__sfTessP;
  }

  async function ocrPages(buf, limit) {
    await loadTess();
    var T = window.Tesseract;
    if (!T) throw known("أداة قراءة الصور مش متاحة.");
    var pdf = await openPdf(buf);
    var total = Math.min(pdf.numPages, limit || MAX_OCR_PAGES);
    var worker = await T.createWorker(["ara", "eng"], 1, {});
    var out = [];
    try {
      for (var p = 1; p <= total; p++) {
        prog("بنقرا الصفحات كصور: صفحة " + p + " من " + total);
        var page = await pdf.getPage(p);
        var vp = page.getViewport({ scale: 2 });
        var cv = document.createElement("canvas");
        cv.width = Math.ceil(vp.width);
        cv.height = Math.ceil(vp.height);
        await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
        var r = await worker.recognize(cv);
        out.push({ n: p, text: ((r && r.data && r.data.text) || "").trim() });
        cv.width = cv.height = 0;
      }
    } finally {
      try { await worker.terminate(); } catch (e) { /* خلاص */ }
      try { pdf.destroy(); } catch (e) { /* خلاص */ }
    }
    return out;
  }

  /* ---------- قراءة الصفحات بالرؤية (لما OCR يفشل) ---------- */
  async function visionPages(buf, pages) {
    var pdf = await openPdf(buf);
    var out = [];
    try {
      for (var i = 0; i < pages.length; i++) {
        var page = await pdf.getPage(pages[i].n);
        var vp = page.getViewport({ scale: 1.6 });
        var cv = document.createElement("canvas");
        cv.width = Math.ceil(vp.width);
        cv.height = Math.ceil(vp.height);
        await page.render({ canvasContext: cv.getContext("2d"), viewport: vp }).promise;
        var img = cv.toDataURL("image/jpeg", 0.82);
        cv.width = cv.height = 0;
        var txt = await aiCall([
          {
            role: "system",
            content: "أنت تقرأ صفحة من ملف دراسي عربي. اكتب كل النص اللي فيها بالعربية زي ما هو، وحوّل أي جدول لجدول Markdown كامل، وأي معادلة اكتبها LaTeX جوه $...$. متضيفش شرح من عندك ومتلخصش، ده استخراج نص."
          },
          {
            role: "user",
            content: [
              { type: "text", text: "الصفحة رقم " + pages[i].n + " من الملف." },
              { type: "image_url", image_url: { url: img } }
            ]
          }
        ]);
        out.push({ n: pages[i].n, text: txt });
      }
    } finally {
      try { pdf.destroy(); } catch (e) { /* خلاص */ }
    }
    return out;
  }

  /* ---------- علامات الصفحات ---------- */
  function marked(pages) {
    return pages.map(function (p) { return "«ص " + p.n + "»\n" + p.text; }).join("\n\n");
  }

  function parseMarked(text) {
    var s = String(text || "");
    var re = /«ص\s*(\d+)»/g;
    var hits = [];
    var m;
    while ((m = re.exec(s))) hits.push({ n: parseInt(m[1], 10), at: m.index, end: re.lastIndex });
    if (!hits.length) return [];
    var pages = [];
    for (var i = 0; i < hits.length; i++) {
      var to = i + 1 < hits.length ? hits[i + 1].at : s.length;
      pages.push({ n: hits[i].n, text: s.slice(hits[i].end, to).trim() });
    }
    return pages;
  }

  /* النص اللي الباندل بيستخدمه بدل kC */
  async function sfPageText(buf) {
    var pages = await extractPages(buf);
    var joined = pages.map(function (p) { return p.text; }).join("\n");
    var h = health(joined);
    var total = joined.replace(/\s/g, "").length;

    if (h.ok && total >= 60) return marked(pages);

    /* النص تالف أو الملف صور: نقرا الصفحات كصور */
    if (window.sfPageTextNotice !== false) {
      toast("النص في هذا الملف غير قابل للقراءة مباشرة، جارٍ قراءة الصفحات كصور", 9000);
    }
    var best = pages;
    var bestRatio = h.ratio;
    try {
      var ocr = await ocrPages(buf, MAX_OCR_PAGES);
      var ocrHealth = health(ocr.map(function (p) { return p.text; }).join("\n"));
      var ocrLen = ocr.map(function (p) { return p.text; }).join("").replace(/\s/g, "").length;
      if (ocrLen > total * 0.5 && (!ocrHealth.ok ? bestRatio === 0 : true)) { best = ocr; bestRatio = ocrHealth.ratio; }
      if (!ocrHealth.ok && ocrLen > 0) {
        /* الصفحات اللي لسه وحشة: نجرب الرؤية على أول كام صفحة */
        var bad = ocr.filter(function (p) { return !health(p.text).ok; }).slice(0, MAX_VISION_PAGES);
        if (bad.length) {
          try {
            var vis = await visionPages(buf, bad);
            var map = {};
            vis.forEach(function (v) { map[v.n] = v.text; });
            best = ocr.map(function (p) { return map[p.n] ? { n: p.n, text: map[p.n] } : p; });
          } catch (e) { /* نكمل بنص الـ OCR */ }
        }
      }
    } catch (e) {
      /* لو الـ OCR نفسه فشل (مفيش نت مثلًا) نكمل بالنص اللي عندنا */
      if (total < 60) throw known("النص في هذا الملف غير قابل للقراءة، وتعذرت قراءة الصفحات كصور. جرّب ملف فيه نص أوضح.");
    }
    prog("");
    var out = marked(best);
    if (out.replace(/[\s«ص\d»]/g, "").length < 40) throw known("النص في هذا الملف غير قابل للقراءة، وتعذرت قراءة الصفحات كصور. جرّب ملف فيه نص أوضح.");
    return out;
  }

  /* ---------- تقسيم الصفحات ---------- */
  function batchPages(pages) {
    var units = [];
    var cur = { from: 0, to: 0, pages: [], chars: 0 };
    function flush() {
      if (!cur.pages.length) return;
      units.push({
        from: cur.from,
        to: cur.to,
        text: cur.pages.map(function (p) { return "«ص " + p.n + "»\n" + p.text; }).join("\n\n")
      });
      cur = { from: 0, to: 0, pages: [], chars: 0 };
    }
    for (var i = 0; i < pages.length; i++) {
      var p = pages[i];
      var len = p.text.length;
      var tooBig = cur.pages.length && (cur.pages.length >= PAGES_PER_BATCH || cur.chars + len > MAX_BATCH_CHARS);
      if (tooBig) flush();
      if (!cur.pages.length) { cur.from = p.n; }
      cur.pages.push(p);
      cur.to = p.n;
      cur.chars += len;
    }
    flush();
    /* لو الأجزاء كتير جدًا، نلمّ الصفحات في أجزاء أكبر شوية */
    if (units.length > MAX_CHUNKS) {
      var per = Math.ceil(pages.length / MAX_CHUNKS);
      units = [];
      for (var k = 0; k < pages.length; k += per) {
        var group = pages.slice(k, k + per);
        units.push({
          from: group[0].n,
          to: group[group.length - 1].n,
          text: group.map(function (q) { return "«ص " + q.n + "»\n" + q.text; }).join("\n\n")
        });
      }
    }
    return units;
  }

  function charBatches(text, size) {
    var s = String(text || "");
    var units = [];
    for (var p = 0; p < s.length; p += size) {
      var q = Math.min(s.length, p + size);
      if (q < s.length) {
        var w = s.lastIndexOf("\n", q);
        if (w > p + size * 0.6) q = w;
      }
      units.push({ from: 0, to: 0, text: s.slice(p, q) });
      p = q - size;
    }
    return units;
  }

  /* ---------- الـ prompts ---------- */
  function mathRule() {
    return "\nالمعادلات: اكتب كل معادلة بصيغة LaTeX جوه $...$ (والمعادلة الكبيرة لوحدها بين $$...$$)، بأوامر صحيحة زي \\rho و \\omega و \\frac{a}{b} و \\cdot. ممنوع \\text{\\1} أو شرطة مائلة قبل رقم، وممنوع $ مفتوح. لو مش متأكد اكتبها نص عربي عادي.";
  }

  function pageRule() {
    return "\nمراجع الصفحات: النص جايلك مقسوم بعلامات زي «ص 12». لازم تنهي كل نقطة أو جدول أو مثال بمرجع الصفحة اللي جبت منه المعلومة، بالشكل ده بالظبط: [ص 12]. لو المعلومة من أكتر من صفحة اكتب [ص 12، 13].";
  }

  function noInventRule() {
    return "\nممنوع تمامًا: تأليف أي معلومة مش في النص، أو كتابة «نقاط متوقعة في الامتحان»، أو اختراع أسئلة مراجعة. لو النص فيه أسئلة، انقلها زي ما هي بمرجع صفحتها؛ ولو مفيش أسئلة متكتبش أي أسئلة خالص.";
  }

  function mapSys(level, base) {
    var head = "أنت مساعد دراسي عربي خبير. هيوصلك جزء من ملف PDF (صفحات محددة)، والمطلوب تلخيص دراسي بالعربية الفصحى للجزء ده بس.\n";
    var common =
      "- ابدأ بعنوان الجزء: ## " + "الصفحات …\n" +
      "- تحت كل عنوان فرعي (###) اكتب نقاط مفصّلة تشرح الفكرة، مش كلمات مفتاحية.\n" +
      "- اذكر التعريفات والأرقام والتواريخ والأمثلة والأسماء اللي في النص، والمصطلح بصيغة «المصطلح: التعريف».\n" +
      "- لو فيه خطوات أو تصنيفات اكتبها بالترتيب المرقّم.\n" +
      "- متضيفش معلومة من عندك، ولو حاجة مش واضحة اكتب [غير واضح].\n" +
      "- من غير مقدمات ولا كلام عن نفسك.\n";
    var laws =
      "- كل قانون أو معادلة: اكتبه بـ LaTeX جوه $...$، وبعده معنى كل رمز ووحدته. مثال: $R = \\frac{\\rho L}{A}$ حيث R المقاومة بالأوم، ρ المقاومة النوعية بـ Ω·m، L الطول بالمتر، A مساحة المقطع بالمتر المربع.\n" +
      "- كل جدول في النص (زي بادئات الوحدات): أعد كتابته كجدول Markdown كامل بكل صفوفه وأعمدته، ومتسيبش صف.\n" +
      "- كل مثال محلول: المعطيات، ثم الخطوات مرقّمة بالأرقام، ثم الناتج النهائي بوحدته.\n" +
      "- قواعد العلاقات صريحة (زي: لو السلك اتسحب لضعف طوله مع ثبوت الحجم تبقى المقاومة 4 أمثال).\n";
    if (level === "laws") {
      return head + "المطلوب في هذا المستوى: القوانين والجداول والأمثلة المحلولة وأسئلة الملف فقط، من غير شرح نظري طويل.\n" +
        common + laws + pageRule() + noInventRule() + mathRule() + "\nاسم الملف: «" + base + "».";
    }
    if (level === "brief") {
      return head + "المطلوب في هذا المستوى: مختصر مركّز، أهم التعريفات والقوانين والنتائج بس، من غير تفاصيل فرعية.\n" +
        common + laws + pageRule() + noInventRule() + mathRule() + "\nاسم الملف: «" + base + "».";
    }
    return head + "المطلوب في هذا المستوى: تغطية كاملة ومفصّلة لكل محتوى الجزء، مفيش فكرة تنسى.\n" +
      common + laws + pageRule() + noInventRule() + mathRule() + "\nاسم الملف: «" + base + "».";
  }

  /* بنية الملخص النهائي على ستايل البطاقات (زي ملف الفيزياء اللي المستخدم بعته) */
  function cardRule() {
    return "\nتنسيق البطاقات (لازم تلتزم بيه حرفيًا):\n" +
      "- الملخص كله مكتوب ببلوكات بتبدأ بسطر ::: وبتقفل بسطر ::: لوحدها. متكتبش ::: جوه أي بلوك.\n" +
      "- غلاف في الأول:\n:::غلاف\nالعنوان: ملخص <اسم المادة أو الملف>\nالسطر: <تفاصيل قصيرة> • <عدد الصفحات> صفحة\nشرائح: <٣ أو ٤ عناوين من أقسام الملخص مفصولة بـ |>\n:::\n" +
      "- بعده مقدمة قصيرة:\n:::مقدمة\n<جملتين أو ٣: إيه اللي في الملخص وإزاي تستخدمه>\n:::\n" +
      "- كل قانون أو معادلة أو علاقة لازم تكون جوه بلوك قانون، والصيغة لوحدها في سطر بـ $...$ وبعدها سطر الوحدة:\n:::قانون <اسم القانون بالعربي>\n$<الصيغة>$\nالوحدة: <الوحدة>\n:::\n" +
      "- ممنوع أي قانون أو معادلة بره بلوك :::قانون. ولو القانون مالوش وحدة سيب سطر الوحدة فاضي.\n" +
      "- أي مجموعة قيم أو بادئات أو رموز (زي بادئات الوحدات) تبقى شبكة بطاقات:\n:::بطاقات\n<الاسم بالعربي> | <الرمز بالإنجليزي> | <القيمة>\n:::\n" +
      "- المقارنات (توالي/توازي، أميتر/فولتميتر، قبل/بعد) تبقى جدول Markdown كامل، والملاحظات القصيرة في :::ملاحظة.\n" +
      "- خطوات الحل المتكررة تبقى :::خطوة 1 <العنوان> … :::، وأنماط المسائل تبقى :::نمط 1 <العنوان> … :::.\n" +
      "- في الآخر بلوك :::احفظ (قواعد تحفظها) وبلوك :::أخطاء (الأخطاء الشائعة) بنقط تبدأ بـ -.\n" +
      "- اللغة: أسماء الكميات والقوانين والأجهزة بالعربي، والإنجليزي للرموز والحروف والوحدات بس (زي $V$، $I$، Ω، m). متكتبش كلمة إنجليزية كاملة في مكان ينفع عربي.\n" +
      "- العنوان الرئيسي لكل قسم ## على سطر لوحده، وتحته على طول سطر «صفحات: <من-إلى>» (من غير أقواس)، والعناوين الفرعية ### .\n" +
      "- اسم القسم من غير «القسم الأول» أو أي رقم — الرقم بيتحسب لوحده، وممنوع تكتب اسم الملف (زي 2-physics-30-pages) في الغلاف أو في أي عنوان.";
  }

  function mergeStruct(level, base, words, pages) {
    return ":::غلاف\n" +
      "العنوان: ملخص <المادة>: <الموضوع الرئيسي بالعربي>\n" +
      "السطر: <المادة أو نوع الملف> • " + (pages ? pages + " صفحة" : "<عدد> صفحة") + "\n" +
      "شرائح: <٣ أو ٤ عناوين من الأقسام>\n" +
      ":::\n\n" +
      ":::مقدمة\n(جملتين أو ٣: إيه اللي في الملخص وإزاي تستخدمه)\n" +
      ":::\n\n" +
      "## خريطة الملزمة\n" +
      "| الجزء | الصفحات | المحتوى |\n| --- | --- | --- |\n| <اسم الجزء> | <من-إلى> | <سطر واحد> |\n\n" +
      "## <القسم الأول: اسمه من الملف>\n" +
      "صفحات: <من-إلى>\n" +
      ":::ملاحظة\n<سطر واحد يوضح فكرة القسم>\n:::\n" +
      "### <عنوان فرعي>\n" +
      ":::قانون <اسم القانون>\n$<الصيغة>$\nالوحدة: <الوحدة>\n:::\n" +
      ":::بطاقات\n<الاسم> | <الرمز> | <القيمة>\n:::\n" +
      "| <جدول مقارنة كامل> |\n\n" +
      "## أنماط المسائل اللي بتتكرر\n" +
      ":::نمط 1 <عنوان النمط>\n<إزاي تعرف إن ده النمط وإيه أول خطوة>\n:::\n\n" +
      "## ورقة مراجعة سريعة\n" +
      "| الكمية | الرمز | القانون | الوحدة | جهاز القياس |\n| --- | --- | --- | --- | --- |\n| ... |\n\n" +
      ":::احفظ\n- <قاعدة تحفظها>\n:::\n\n" +
      ":::أخطاء\n- <غلطة شائعة>\n:::\n";
  }

  function mergeSys(level, base, words, pages) {
    return "أنت مساعد دراسي عربي. عندك تلخيصات أجزاء متتالية من نفس ملف PDF، مكتوبة بنفس الترتيب.\n" +
      "المطلوب: ادمجهم في ملخص واحد منظّم على شكل بطاقات يغطي الملف كله، من غير ما تضيّع أي قانون أو جدول أو مثال.\n" +
      "الترتيب بالظبط:\n" + mergeStruct(level, base, words, pages) + "\n" +
      "القواعد:\n" +
      "- حافظ على كل قانون وجدول ومثال محلول زي ما هو، وامنع التكرار.\n" +
      "- حافظ على مراجع الصفحات [ص N] اللي في الأجزاء، وحطها في نهاية كل نقطة.\n" +
      "- قسم لكل جزء رئيسي من الملف (محاضرة أو وحدة)، بالترتيب، ورقمه بيتحسب لوحده فمتكتبش أرقام قبل أسماء الأقسام.\n" +
      "- متضيفش أي معلومة من عندك، ومتألفش نقاط امتحان ولا أسئلة.\n" +
      "- الطول المستهدف حوالي " + words + " كلمة" + (level === "detailed" ? "، وده ملخص مفصّل مش مختصر" : "") + ".\n" +
      "- من غير مقدمات ولا كلام عن نفسك." + cardRule() + pageRule() + noInventRule() + mathRule();
  }

  /* ---------- الدمج ---------- */
  async function mergeAll(parts, level, base, pages) {
    var words = Math.max(LEVELS[level].min, Math.min(LEVELS[level].max, Math.round((pages || 12) * LEVELS[level].per)));
    var joined = parts.join("\n\n---\n\n");
    var sys = mergeSys(level, base, words, pages);
    if (joined.length <= 55000 || parts.length <= 2) {
      prog("بنجمع الأجزاء في ملخص واحد…");
      return await aiCall([{ role: "system", content: sys }, { role: "user", content: "اسم الملف: " + base + "\n\n" + joined }]);
    }
    /* الملف كبير: دمج على مرحلتين */
    var groups = [];
    for (var i = 0; i < parts.length; i += 3) {
      var g = parts.slice(i, i + 3);
      if (g.length === 1) { groups.push(g[0]); continue; }
      prog("دمج أولي: " + (groups.length + 1));
      groups.push(await aiCall([
        { role: "system", content: "أنت مساعد دراسي عربي. ادمج تلخيصات الأجزاء دي في جزء واحد مترابط بنفس ترتيبها، وحافظ على كل قانون وجدول ومثال ومراجع [ص N]، ومن غير أي إضافة من عندك." + mathRule() },
        { role: "user", content: g.join("\n\n---\n\n") }
      ]));
    }
    prog("بنجمع الأجزاء في ملخص واحد…");
    return await aiCall([{ role: "system", content: sys }, { role: "user", content: "اسم الملف: " + base + "\n\n" + groups.join("\n\n---\n\n") }]);
  }

  /* تنضيف بعد التوليد: [ملاحظة: … ] و ### و <br> و \1 وأقسام أسئلة من غير حلول */
  function sanitizeOut(s) {
    var f = window.sfSanitizeSummary;
    var out = f ? f(s) : s;
    try {
      var issues = window.sfSummaryIssues ? window.sfSummaryIssues(out) : [];
      if (issues.length && window.console) console.warn("sf-summary: بقايا بعد التنضيف:", issues);
    } catch (e) { /* مش مشكلة */ }
    return out;
  }

  /* ---------- الخلاصة بالخريطة والدمج ---------- */
  async function deepSummary(text, name) {
    var level = LEVELS[window.sfSummaryLevel] ? window.sfSummaryLevel : "detailed";
    var base = (window.sfCleanTitle ? window.sfCleanTitle(name) : String(name || "").replace(/\.pdf$/i, "")).trim() || "ملخص";
    var pages = parseMarked(text);
    var units = pages.length ? batchPages(pages) : charBatches(text, MAX_BATCH_CHARS);
    if (!units.length) throw known("مفيش نص أتلخّصه في الملف ده.");
    calls = 0;
    var parts = [];
    for (var i = 0; i < units.length; i++) {
      var u = units[i];
      var label = u.from ? "الصفحات " + u.from + "–" + u.to : "الجزء " + (i + 1) + " من " + units.length;
      prog("بنلخّص " + label + " (" + (i + 1) + " من " + units.length + ") · " + LEVELS[level].name);
      try {
        parts.push(await aiCall([
          { role: "system", content: mapSys(level, base) },
          { role: "user", content: "اسم الملف: " + base + "\n" + label + ":\n\n" + u.text }
        ]));
      } catch (e) {
        if (!parts.length) throw e;
        /* جزء فشل: نكمل بالباقي ونقول للمستخدم */
        toast("جزء " + label + " ماخلصش (" + (e && e.message ? e.message : "خطأ") + ")، كملنا بالباقي.");
      }
    }
    var out = await mergeAll(parts, level, base, pages.length || Math.round(units.length * PAGES_PER_BATCH));
    prog("");
    out = sanitizeOut(out);
    toast("خلص الملخص: " + units.length + " جزء + دمج = " + calls + " نداء للمساعد.", 7000);
    return out;
  }

  /* ---------- اختيار المستوى ---------- */
  function pickLevel(done) {
    var old = document.getElementById("sf-lvl");
    if (old) old.remove();
    var wrap = document.createElement("div");
    wrap.id = "sf-lvl";
    wrap.style.cssText = "position:fixed;inset:0;background:rgba(15,23,42,.45);z-index:2147482500;display:flex;align-items:center;justify-content:center;padding:16px;direction:rtl";
    var card = document.createElement("div");
    card.style.cssText = "background:#fff;color:#182033;border-radius:18px;padding:20px;max-width:440px;width:100%;font-family:Cairo,Tahoma,sans-serif;box-shadow:0 20px 60px rgba(0,0,0,.3)";
    var h = document.createElement("h3");
    h.textContent = "مستوى الملخص";
    h.style.cssText = "margin:0 0 6px;font-size:19px";
    var p = document.createElement("p");
    p.textContent = "الملف بيتقسم بالصفحات وكل جزء بيتلخص لوحده، وبعدها بيتجمعوا في ملخص واحد بفهرس ومراجع [ص N].";
    p.style.cssText = "margin:0 0 14px;font-size:13px;line-height:1.7;color:#5b6478";
    card.appendChild(h);
    card.appendChild(p);
    var opts = [
      { k: "brief", t: "مختصر", d: "أهم التعريفات والقوانين والنتائج" },
      { k: "detailed", t: "مفصّل", d: "تغطية كاملة: شرح + جداول + أمثلة محلولة" },
      { k: "laws", t: "قوانين وأمثلة فقط", d: "القوانين والجداول والأمثلة وأسئلة الملف" }
    ];
    opts.forEach(function (o) {
      var b = document.createElement("button");
      b.type = "button";
      b.style.cssText = "display:block;width:100%;text-align:right;margin:8px 0;padding:12px 14px;border-radius:12px;border:1px solid #d9dced;background:#f7f8fd;cursor:pointer;font-family:inherit";
      b.innerHTML = "";
      var s1 = document.createElement("b");
      s1.textContent = o.t;
      s1.style.cssText = "display:block;font-size:15px;margin-bottom:2px";
      var s2 = document.createElement("span");
      s2.textContent = o.d;
      s2.style.cssText = "font-size:13px;color:#5b6478";
      b.appendChild(s1);
      b.appendChild(s2);
      b.onclick = function () { wrap.remove(); done(o.k); };
      card.appendChild(b);
    });
    var cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "إلغاء";
    cancel.style.cssText = "display:block;width:100%;margin-top:6px;padding:10px;border-radius:12px;border:0;background:transparent;color:#5b6478;cursor:pointer;font-family:inherit";
    cancel.onclick = function () { wrap.remove(); done(null); };
    card.appendChild(cancel);
    wrap.appendChild(card);
    wrap.onclick = function (e) { if (e.target === wrap) { wrap.remove(); done(null); } };
    document.body.appendChild(wrap);
  }

  /* اعتراض زرار «تلخيص» في مكتبة الملفات عشان نسأل عن المستوى الأول */
  document.addEventListener("click", function (ev) {
    if (busy) return;
    var t = ev.target;
    var b = t && t.closest ? t.closest("button") : null;
    if (!b) return;
    if (window.__sfLvlPass) { window.__sfLvlPass = false; return; }
    var label = (b.textContent || "").trim();
    if (label !== "تلخيص") return;
    ev.preventDefault();
    ev.stopPropagation();
    pickLevel(function (level) {
      if (!level) return;
      window.sfSummaryLevel = level;
      busy = true;
      window.__sfLvlPass = true;
      try { b.click(); } catch (e) { /* خلاص */ }
      setTimeout(function () { busy = false; }, 400);
    });
  }, true);

  window.sfSummaryV2 = {
    extract: extractPages,
    health: health,
    pageText: sfPageText,
    deepSummary: deepSummary,
    ocrPages: ocrPages,
    parseMarked: parseMarked,
    batchPages: batchPages,
    mapSys: mapSys,
    mergeSys: mergeSys,
    levels: LEVELS,
    calls: function () { return calls; },
    version: 1
  };
  window.sfPageText = sfPageText;
  window.sfDeepSummaryV2 = deepSummary;
})();

/* StudyFlow — معادلات LaTeX في الملخصات + تنظيف عناوين الملفات.
   1) الملخصات بقت تطلع معادلات بصيغة $...$ من النموذج، والمتصفح كان بيعرضها خام.
      الملف ده بيلقط أي $...$ جوه .summary-md ويرسمها بـ KaTeX جوه عنصر dir="ltr"
      عشان RTL ما يقلبش ترتيب المعادلة. لو KaTeX مش متاح (أوفلاين) بيحوّل المعادلة
      لنص عادي مقروء بدل ما يسيب LaTeX مكسور.
   2) نفس المحتوى بيتبعت لتصدير PDF كنص عادي (texToPlain) لأن الـ PDF بيترسم على canvas.
   3) sfCleanTitle بينضّف اسم الملف من الشرطات السفلية والمعرّفات العشوائية والتكرار. */
(function () {
  'use strict';
  if (window.__sfMathReady) return;
  window.__sfMathReady = true;

  /* ---------------- 1. تنظيف اسم الملف/العنوان ---------------- */
  function normTok(t) {
    return String(t)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')  /* تشكيل وتطويل */
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\p{L}\p{N}]+/gu, '')
      .toLowerCase();
  }

  function sfCleanTitle(name) {
    var s = String(name == null ? '' : name).trim();
    if (!s) return '';
    s = s.replace(/\.(pdf|docx?|pptx?|txt|md|rtf|odt)$/i, '');
    /* معرّفات عشوائية: 8 خانات hex أو أكتر، لوحدها أو بعد - أو _ */
    s = s.replace(/[\s_-]+[0-9a-f]{6,}(?=$|[\s_-])/gi, ' ');
    s = s.replace(/\b[0-9a-f]{8,}\b/gi, ' ');
    /* امتدادات مكررة أو تواريخ طويلة في آخر الاسم */
    s = s.replace(/[\s_-]+v?\d{10,}$/i, ' ');
    s = s.replace(/[_]+/g, ' ');
    s = s.replace(/[-]{2,}/g, ' ');
    s = s.replace(/\s{2,}/g, ' ').trim();
    /* التكرار: نفس الكلمة (بعد تجاهل التشكيل و ال/ة/ى) تتحذف من التاني */
    var parts = s.split(/\s+/), seen = {}, out = [];
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (!w) continue;
      var k = normTok(w);
      if (!k) { out.push(w); continue; }
      if (seen[k]) continue;
      seen[k] = 1;
      out.push(w);
    }
    s = out.join(' ').trim();
    /* لو التنضيف ساب الاسم فاضي، رجّع الأصلي من غير الامتداد */
    if (!s) s = String(name || '').replace(/\.(pdf|docx?|txt|md)$/i, '').trim();
    return s;
  }
  window.sfCleanTitle = sfCleanTitle;

  /* ---------------- 2. تنظيف LaTeX المكسور ---------------- */
  var GREEK = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
    zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
    lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', varrho: 'ϱ',
    sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'ϕ',
    chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
    Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
  };
  var SYM = {
    cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', ast: '∗',
    approx: '≈', neq: '≠', ne: '≠', leq: '≤', le: '≤', geq: '≥', ge: '≥',
    ll: '≪', gg: '≫', equiv: '≡', sim: '∼', simeq: '≃', propto: '∝',
    to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐',
    leftrightarrow: '↔', longrightarrow: '⟶', infty: '∞', partial: '∂',
    nabla: '∇', sum: 'Σ', prod: '∏', int: '∫', oint: '∮', sqrt: '√',
    angle: '∠', perp: '⊥', parallel: '∥', degree: '°', circ: '°',
    ldots: '…', cdots: '⋯', dots: '…', therefore: '∴', because: '∵',
    in: '∈', notin: '∉', subset: '⊂', cup: '∪', cap: '∩', emptyset: '∅',
    percent: '%', lt: '<', gt: '>', quad: ' ', qquad: '  ', ' ': ' ', ',': ' ', ';': ' ', ':': ' ', '!': ''
  };
  var SUP = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '+': '⁺', '-': '⁻', 'n': 'ⁿ', 'i': 'ⁱ' };
  var SUB = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉',
    '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎',
    a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', n: 'ₙ', o: 'ₒ', p: 'ₚ',
    r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ' };

  /* إصلاح الأخطاء الشائعة قبل الرسم. بيرجّع tex سليم أو null لو مستحيل. */
  function sfCleanTex(raw) {
    var t = String(raw == null ? '' : raw).trim();
    if (!t) return null;
    t = t.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, '');
    /* شرطة مائلة قبل رقم: \1 \2 (أثر استبدال قديم) */
    t = t.replace(/\\[0-9]+/g, '');
    /* \text{...} فيه شرطة مائلة لوحدها */
    t = t.replace(/\\text\{\s*\}/g, '');
    /* $ جوه المعادلة */
    t = t.replace(/\$/g, '');
    /* أوامر شائعة مكتوبة غلط */
    t = t.replace(/\\(?:dfrac|tfrac)\b/g, '\\frac');
    /* أقواس غير متوازنة: نحاول نقفل الزيادة، وإلا نرفض */
    var open = (t.match(/\{/g) || []).length, close = (t.match(/\}/g) || []).length;
    if (open > close) t += new Array(open - close + 1).join('}');
    else if (close > open) {
      var drop = close - open;
      while (drop-- > 0) {
        var k = t.lastIndexOf('}');
        if (k < 0) break;
        t = t.slice(0, k) + t.slice(k + 1);
      }
    }
    if (!t.trim()) return null;
    /* \begin{...} بدون \end */
    if (/\\begin\{/.test(t) && !/\\end\{/.test(t)) return null;
    return t;
  }

  /* تحويل LaTeX لنص عادي مقروء (للـ PDF وللأوفلاين) */
  function texToPlain(raw) {
    var t = String(raw == null ? '' : raw);
    t = t.replace(/\\[0-9]+/g, '');
    /* \frac{a}{b} و \dfrac */
    var guard = 0;
    while (/\\[dt]?frac\s*\{/.test(t) && guard++ < 40) {
      t = t.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, function (m, a, b) {
        return '(' + a + ')/(' + b + ')';
      });
      t = t.replace(/\\[dt]?frac\s*(\S)\s*(\S)/g, '$1/$2');
      if (guard > 30) break;
    }
    /* \sqrt[n]{x} و \sqrt{x} */
    t = t.replace(/\\sqrt\s*\[([^\]]*)\]\s*\{([^{}]*)\}/g, '($2)^(1/$1)');
    t = t.replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)');
    /* نصوص */
    t = t.replace(/\\(?:text|mathrm|mathbf|mathit|mathsf|operatorname|textbf|textit)\s*\{([^{}]*)\}/g, '$1');
    /* حروف يونانية ورموز */
    t = t.replace(/\\([A-Za-z]+)/g, function (m, name) {
      if (GREEK[name]) return GREEK[name];
      if (SYM[name] !== undefined) return SYM[name];
      return name;
    });
    t = t.replace(/\\(.)/g, function (m, ch) { return SYM[ch] !== undefined ? SYM[ch] : ch; });
    /* أسس ورموز سفلية */
    t = t.replace(/\^\{([^{}]*)\}/g, function (m, e) {
      var out = '', i;
      for (i = 0; i < e.length; i++) { if (!SUP[e[i]]) return '^(' + e + ')'; out += SUP[e[i]]; }
      return out;
    });
    t = t.replace(/\^(\w)/g, function (m, e) { return SUP[e] || ('^' + e); });
    t = t.replace(/_\{([^{}]*)\}/g, function (m, e) {
      var out = '', i;
      for (i = 0; i < e.length; i++) { if (!SUB[e[i]]) return '_(' + e + ')'; out += SUB[e[i]]; }
      return out;
    });
    t = t.replace(/_(\w)/g, function (m, e) { return SUB[e] || ('_' + e); });
    /* أقواس وأوامر متبقية */
    t = t.replace(/\\left|\\right|\\big|\\Big|\\bigg|\\Bigg/g, '');
    t = t.replace(/[{}]/g, '');
    t = t.replace(/\s{2,}/g, ' ');
    return t.trim();
  }

  /* ---------------- 3. الرسم بـ KaTeX ---------------- */
  var katexP = null;
  function loadKatex() {
    if (window.katex) return Promise.resolve(true);
    if (katexP) return katexP;
    katexP = new Promise(function (res) {
      if (!document.querySelector('link[href*="katex.min.css"]')) {
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = 'https://cdn.jsdelivr.net/npm/katex@0.16.47/dist/katex.min.css';
        l.integrity = 'sha384-nH0MfJ44wi1dd7w6jinlyBgljjS8EJAh2JBoRad8a3VDw2K69vfaaqm4WnR+gXtA';
        l.crossOrigin = 'anonymous';
        document.head.appendChild(l);
      }
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.47/dist/katex.min.js';
      s.integrity = 'sha384-CwjPRVHTvLiMBFjEoij+QZViMV5rhTOIp7CJzl24JEqpRDA1sJFHVXXLURktbYYp';
      s.crossOrigin = 'anonymous';
      s.onload = function () { res(!!window.katex); };
      s.onerror = function () { res(false); };
      document.head.appendChild(s);
    });
    return katexP;
  }

  var CSS = '' +
    '.sf-tex{display:inline-block;max-width:100%;vertical-align:middle;unicode-bidi:isolate;direction:ltr}' +
    '.sf-tex-d{display:block;margin:8px 0;text-align:center;unicode-bidi:isolate;direction:ltr;overflow-x:auto;overflow-y:hidden}' +
    '.sf-tex-raw{display:inline-block;unicode-bidi:isolate;direction:ltr;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.95em;background:#f3f4f6;border-radius:6px;padding:1px 6px}' +
    '.sf-tex-err{color:#b91c1c}' +
    '.sf-tbl{overflow-x:auto;margin:10px 0}' +
    '.sf-tbl table{width:100%;border-collapse:collapse;font-size:13px;background:#fff}' +
    '.sf-tbl th,.sf-tbl td{border:1px solid rgba(127,127,127,.35);padding:6px 8px;text-align:center;vertical-align:middle}' +
    '.sf-tbl th{background:rgba(110,98,213,.12);font-weight:700}' +
    '.sf-tbl tbody tr:nth-child(even) td{background:rgba(127,127,127,.06)}';
  function ensureCss() {
    if (document.getElementById('sf-math-css')) return;
    var st = document.createElement('style');
    st.id = 'sf-math-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  /* بيدوّر على $...$ / $$...$$ / \(...\) / \[...\] جوه نص واحد */
  var RE = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$|\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g;

  function makeNode(tex, display) {
    var clean = sfCleanTex(tex);
    var span = document.createElement('span');
    span.dir = 'ltr';
    if (display) span.className = 'sf-tex-d'; else span.className = 'sf-tex';
    if (clean && window.katex) {
      try {
        span.innerHTML = window.katex.renderToString(clean, {
          displayMode: !!display, throwOnError: false, strict: false, output: 'html'
        });
        span.setAttribute('data-tex', clean);
        span.setAttribute('data-plain', texToPlain(clean));
        return span;
      } catch (e) { /* نكمل للنص العادي */ }
    }
    /* احتياطي: نص عادي مقروء بدل LaTeX مكسور */
    var plain = texToPlain(clean || tex);
    span.className += ' sf-tex-raw';
    span.textContent = plain || String(tex || '').replace(/\$/g, '');
    if (clean) span.setAttribute('data-plain', plain);
    return span;
  }

  function splitTextNode(node) {
    var text = node.nodeValue || '';
    if (text.indexOf('$') < 0 && text.indexOf('\\(') < 0 && text.indexOf('\\[') < 0) return false;
    RE.lastIndex = 0;
    var m, last = 0, frag = null, changed = false;
    while ((m = RE.exec(text))) {
      var full = m[0];
      var tex = m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : (m[3] !== undefined ? m[3] : m[4]));
      var display = m[1] !== undefined || m[4] !== undefined;
      if (m[2] !== undefined) display = false;
      if (!frag) frag = document.createDocumentFragment();
      if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
      frag.appendChild(makeNode(tex, display));
      last = m.index + full.length;
      changed = true;
    }
    if (!changed) return false;
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    node.parentNode.replaceChild(frag, node);
    return true;
  }

  function processSummary(el) {
    if (!el || el.getAttribute('data-sf-m') === '1') return;
    var text = el.textContent || '';
    el.setAttribute('data-sf-m', '1');
    if (!/\$|\\\(|\\\[/.test(text)) return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    for (var i = 0; i < nodes.length; i++) {
      try { splitTextNode(nodes[i]); } catch (e) {}
    }
  }

  /* نسخة نصية للتصدير: نفس الشكل بس المعادلات نص عادي */
  window.sfMathPlainClone = function (el) {
    if (!el) return el;
    var clone = el.cloneNode(true);
    var spans = clone.querySelectorAll('.sf-tex,.sf-tex-d');
    for (var i = 0; i < spans.length; i++) {
      var s = spans[i];
      var plain = s.getAttribute('data-plain') || texToPlain(s.getAttribute('data-tex') || s.textContent || '');
      var repl = document.createElement('span');
      repl.textContent = plain;
      if (s.parentNode) s.parentNode.replaceChild(repl, s);
    }
    /* الجداول بتتحول لسطور نصية لأن التصدير بيرسم على canvas */
    var tables = clone.querySelectorAll('table');
    for (var t = 0; t < tables.length; t++) {
      var tb = tables[t];
      var holder = document.createElement('div');
      var trs = tb.querySelectorAll('tr');
      for (var r = 0; r < trs.length; r++) {
        var tds = trs[r].querySelectorAll('th,td');
        var parts = [];
        for (var c = 0; c < tds.length; c++) parts.push((tds[c].textContent || '').trim());
        var row = document.createElement('p');
        row.textContent = parts.join('  ·  ');
        holder.appendChild(row);
      }
      if (tb.parentNode) tb.parentNode.replaceChild(holder, tb);
    }
    return clone;
  };
  window.sfCleanTex = sfCleanTex;
  window.sfTexToPlain = texToPlain;

  /* ---------------- 4. تنظيف العناوين القديمة ---------------- */
  function migrateTitles() {
    var KEY = 'sf_titles_cleaned_v1';
    try { if (localStorage.getItem(KEY) === '1') return; } catch (e) { return; }
    try {
      var raw = localStorage.getItem('sf_summaries');
      if (raw) {
        var list = JSON.parse(raw);
        if (Array.isArray(list)) {
          var changed = false;
          list = list.map(function (s) {
            if (!s || typeof s !== 'object') return s;
            var nt = sfCleanTitle(s.title || '');
            if (nt && nt !== s.title) { s.title = nt; changed = true; }
            if (typeof s.content === 'string') {
              /* أول سطر # بالاسم الخام */
              var m = /^#\s+(.+)$/m.exec(s.content);
              if (m) {
                var h = sfCleanTitle(m[1]);
                if (h && h !== m[1]) { s.content = s.content.replace(m[0], '# ' + h); changed = true; }
              }
            }
            return s;
          });
          if (changed) localStorage.setItem('sf_summaries', JSON.stringify(list));
        }
      }
      localStorage.setItem(KEY, '1');
    } catch (e) {}
  }

  /* ---------------- 5. التشغيل ---------------- */
  var busy = false;
  function scan() {
    var els = document.querySelectorAll('.summary-md:not([data-sf-m])');
    if (!els.length) return;
    ensureCss();
    var needsMath = false;
    for (var i = 0; i < els.length; i++) {
      if (/\$|\\\(|\\\[/.test(els[i].textContent || '')) { needsMath = true; break; }
    }
    if (!needsMath) {
      for (var j = 0; j < els.length; j++) els[j].setAttribute('data-sf-m', '1');
      return;
    }
    loadKatex().then(function () {
      var list = document.querySelectorAll('.summary-md:not([data-sf-m])');
      for (var k = 0; k < list.length; k++) processSummary(list[k]);
    });
  }

  var mo = new MutationObserver(function () {
    if (busy) return;
    busy = true;
    setTimeout(function () { busy = false; try { scan(); } catch (e) {} }, 160);
  });
  function boot() {
    ensureCss();
    migrateTitles();
    try { mo.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    scan();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

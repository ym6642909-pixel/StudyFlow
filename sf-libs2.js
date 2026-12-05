/* StudyFlow add-on libs (loaded from CDN on demand):
   - OCR for scanned PDFs: tesseract.js (Apache-2.0)
   - FSRS scheduling for smart review: ts-fsrs (MIT)
   - Interactive mind-map view: markmap (MIT)
   - Math rendering in AI chat: KaTeX (MIT)
   - Automatic backups: Dexie (Apache-2.0)
   All hooks are optional: the app works without this file. */
(function () {
  'use strict';
  var CDN = 'https://cdn.jsdelivr.net/npm/';

  /* بصمات SRI + نسخ مثبّتة بالظبط: لو الملف اتغيّر عند المصدر المتصفح يرفض يشغّله. */
  var SRI = {
    tesseract: 'sha384-2BQ3U3OdKOb0Uczxqr41I9UvZkzr4V9Hv8uSzMMZAlmhsFClvdZX5wi5fDCzG+tM',
    d3: 'sha384-LxfWGZyh6PaLjBRPf7NWiEYs9Mn0UQ6ZmqbLLZhxlOBBNWF2a2K0Pfc5efkrNnhQ',
    markmapView: 'sha384-Q/2tZwevUze9XwrrDHllMasqmUjcfgDdcfZjt49+16fHY5TOHnFgUajUJ6klTKml',
    katexJs: 'sha384-CwjPRVHTvLiMBFjEoij+QZViMV5rhTOIp7CJzl24JEqpRDA1sJFHVXXLURktbYYp',
    katexCss: 'sha384-nH0MfJ44wi1dd7w6jinlyBgljjS8EJAh2JBoRad8a3VDw2K69vfaaqm4WnR+gXtA'
  };
  function loadScript(src, sri) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src;
      if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; }
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }

  /* ---------- tiny toast ---------- */
  var toastEl = null, toastTimer = null;
  function toast(msg, ms) {
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.style.cssText =
        'position:fixed;bottom:74px;left:50%;transform:translateX(-50%);z-index:99998;' +
        'background:#111827;color:#fff;font-family:Cairo,sans-serif;font-size:14px;font-weight:600;' +
        'padding:10px 18px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.35);direction:rtl;' +
        'max-width:88vw;text-align:center;pointer-events:none;transition:opacity .25s';
      document.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.style.opacity = '1';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.style.opacity = '0'; }, ms || 4000);
  }

  /* ---------- OCR: scanned PDF -> text (tesseract.js) ---------- */
  var tessP = null, ocrBusy = false, ocrPage = 0, ocrPages = 0;
  function loadTess() {
    if (!tessP) tessP = loadScript(CDN + 'tesseract.js@7.0.0/dist/tesseract.min.js', SRI.tesseract);
    return tessP;
  }
  window.__sfPdfOcr = async function (buf) {
    if (ocrBusy) return '';
    ocrBusy = true;
    var worker = null, pdf = null;
    try {
      toast('الملف بدون نص قابل للنسخ — جارٍ التعرف على النص (OCR)… أول مرة قد تستغرق دقيقة', 120000);
      await loadTess();
      var data = buf instanceof ArrayBuffer ? buf.slice(0) : buf;
      pdf = await globalThis.pdfjsLib.getDocument({
        data: data,
        cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/cmaps/',
        cMapPacked: true
      }).promise;
      var n = Math.min(pdf.numPages, 12);
      ocrPages = n;
      worker = await Tesseract.createWorker(['ara', 'chi_sim', 'eng'], 1, {
        logger: function (m) {
          if (m.status === 'recognizing text') {
            toast('OCR: صفحة ' + ocrPage + ' من ' + ocrPages + ' — ' + Math.round((m.progress || 0) * 100) + '%', 120000);
          }
        }
      });
      var out = '';
      for (var p = 1; p <= n; p++) {
        ocrPage = p;
        var page = await pdf.getPage(p);
        var vp = page.getViewport({ scale: 2 });
        var cv = document.createElement('canvas');
        cv.width = Math.ceil(vp.width);
        cv.height = Math.ceil(vp.height);
        await page.render({ canvasContext: cv.getContext('2d'), viewport: vp }).promise;
        var r = await worker.recognize(cv);
        out += (r && r.data && r.data.text ? r.data.text : '') + '\n';
        cv.width = 0; cv.height = 0;
        if (out.length > 11000) break;
      }
      out = out.trim();
      toast(out ? 'تم التعرف على نص الصفحات ✓' : 'تعذر التعرف على نص واضح في الملف', 5000);
      return out;
    } catch (e) {
      toast('تعذر تشغيل OCR — تحقق من الاتصال', 5000);
      return '';
    } finally {
      try { if (worker) await worker.terminate(); } catch (e2) {}
      try { if (pdf) pdf.destroy(); } catch (e3) {}
      ocrBusy = false;
    }
  };

  /* ---------- FSRS scheduling for smart review (ts-fsrs) ---------- */
  import(CDN + 'ts-fsrs@6.0.1/+esm').then(function (m) {
    try {
      var inst = m.fsrs({ enable_fuzz: false });
      function revive(fc) {
        fc.due = fc.due instanceof Date ? fc.due : new Date(fc.due);
        if (fc.last_review && !(fc.last_review instanceof Date)) fc.last_review = new Date(fc.last_review);
        return fc;
      }
      window.__sfFsrs = function (card, grade) {
        var now = new Date();
        var fc = card.fsrs && typeof card.fsrs.stability === 'number' ? revive(Object.assign({}, card.fsrs)) : null;
        if (!fc) {
          if (!card.reps) {
            fc = m.createEmptyCard(now);
          } else {
            var iv0 = Math.max(1, card.interval || 1);
            fc = {
              due: now, stability: iv0, difficulty: 5, elapsed_days: iv0,
              scheduled_days: iv0, learning_steps: 0, reps: card.reps || 0,
              lapses: 0, state: 2, last_review: new Date(now.getTime() - iv0 * 864e5)
            };
          }
        }
        var rating = grade === 0 ? m.Rating.Again : grade === 1 ? m.Rating.Good : m.Rating.Easy;
        var nc;
        if (typeof inst.next === 'function') {
          nc = inst.next(fc, now, rating).card;
        } else {
          var all = inst.repeat(fc, now);
          var item = all[rating] || all[String(rating)];
          nc = item.card;
        }
        var due = nc.due instanceof Date ? nc.due : new Date(nc.due);
        var iv = Math.max(0, Math.round((due.getTime() - now.getTime()) / 864e5));
        var dstr = due.getFullYear() + '-' + String(due.getMonth() + 1).padStart(2, '0') + '-' + String(due.getDate()).padStart(2, '0');
        return Object.assign({}, card, { interval: iv, reps: nc.reps, due: dstr, fsrs: nc });
      };
    } catch (e) { /* keep legacy scheduler */ }
  }).catch(function () {});

  /* ---------- Interactive mind-map view (markmap) ---------- */
  var mmViewP = null, mmLibP = null;
  function loadMM() {
    if (!mmViewP) {
      mmViewP = loadScript(CDN + 'd3@7.9.2/dist/d3.min.js', SRI.d3).then(function () {
        return loadScript(CDN + 'markmap-view@0.18.13/dist/browser/index.js', SRI.markmapView);
      });
    }
    if (!mmLibP) mmLibP = import(CDN + 'markmap-lib@0.18.13/+esm');
    return Promise.all([mmViewP, mmLibP]);
  }
  function nodeToMd(n, d) {
    var s = '';
    for (var i = 0; i < d; i++) s += '  ';
    s += '- ' + String(n.text || '').replace(/\n/g, ' ') + '\n';
    (n.children || []).forEach(function (c) { s += nodeToMd(c, d + 1); });
    return s;
  }
  window.__sfMarkmap = async function (root, title) {
    try {
      toast('جارٍ تحميل العرض التفاعلي…', 20000);
      var res = await loadMM();
      var lib = res[1];
      var md = '# ' + (title || 'خريطة ذهنية') + '\n' + (root ? nodeToMd(root, 0) : '');
      var data = new lib.Transformer().transform(md).root;
      var ov = document.createElement('div');
      ov.style.cssText = 'position:fixed;inset:0;z-index:99997;background:#ffffff;direction:ltr;display:flex;flex-direction:column';
      var bar = document.createElement('div');
      bar.style.cssText = 'display:flex;gap:10px;align-items:center;justify-content:space-between;padding:10px 14px;background:#111827;direction:rtl';
      var ttl = document.createElement('div');
      ttl.style.cssText = 'color:#fff;font-family:Cairo,sans-serif;font-weight:700;font-size:15px';
      ttl.textContent = '🗺 ' + (title || 'خريطة ذهنية') + ' — اسحب للتحريك وعجلة الفأرة للتكبير';
      var btns = document.createElement('div');
      btns.style.cssText = 'display:flex;gap:8px';
      var svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('style', 'flex:1;width:100%;height:100%');
      function mkBtn(t, fn) {
        var b = document.createElement('button');
        b.textContent = t;
        b.style.cssText = 'background:#6485f4;color:#fff;border:0;border-radius:10px;padding:8px 14px;font-family:Cairo,sans-serif;font-size:14px;font-weight:700;cursor:pointer';
        b.onclick = fn;
        btns.appendChild(b);
        return b;
      }
      mkBtn('تصدير SVG', function () {
        try {
          var clone = svg.cloneNode(true);
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          var st = document.createElementNS('http://www.w3.org/2000/svg', 'style');
          st.textContent = 'text{font-family:Cairo,sans-serif;font-size:14px}path{fill:none}.markmap-node circle{fill:#fff}';
          clone.insertBefore(st, clone.firstChild);
          var blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml' });
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = (title || 'mindmap') + '.svg';
          a.click();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        } catch (e) { toast('تعذر تصدير SVG', 4000); }
      });
      mkBtn('إغلاق', function () { try { mm && mm.destroy && mm.destroy(); } catch (e) {} ov.remove(); });
      bar.appendChild(ttl);
      bar.appendChild(btns);
      ov.appendChild(bar);
      ov.appendChild(svg);
      document.body.appendChild(ov);
      var mm = window.markmap.Markmap.create(svg, { fitRatio: 0.92, duration: 200, maxWidth: 340 }, data);
      setTimeout(function () { try { mm.fit(); } catch (e) {} }, 300);
    } catch (e) {
      toast('تعذر تحميل العرض التفاعلي — تحقق من الاتصال', 5000);
    }
  };

  /* ---------- Math rendering in AI chat (KaTeX) ---------- */
  var katexP = null;
  function ensureKatex() {
    if (!katexP) {
      katexP = new Promise(function (res, rej) {
        var l = document.createElement('link');
        l.rel = 'stylesheet';
        l.href = CDN + 'katex@0.16.47/dist/katex.min.css';
        l.integrity = SRI.katexCss; l.crossOrigin = 'anonymous';
        document.head.appendChild(l);
        loadScript(CDN + 'katex@0.16.47/dist/katex.min.js', SRI.katexJs).then(res, rej);
      });
    }
    return katexP;
  }
  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function mathHtml(text) {
    var out = '', rest = text, re = /\$\$([\s\S]+?)\$\$|\$([^$\n]+)\$/;
    var m;
    while ((m = re.exec(rest))) {
      out += esc(rest.slice(0, m.index));
      var tex = m[1] !== undefined ? m[1] : m[2];
      var disp = m[1] !== undefined;
      try {
        var h = katex.renderToString(tex, { displayMode: disp, throwOnError: false });
        out += '<span dir="ltr" style="unicode-bidi:isolate;display:inline-block;max-width:100%">' + h + '</span>';
      } catch (e) {
        out += esc(m[0]);
      }
      rest = rest.slice(m.index + m[0].length);
    }
    out += esc(rest);
    return out;
  }
  function processBubbles() {
    if (!document.querySelector('.chat-panel')) return;
    var list = document.querySelectorAll('.chat-msg.assistant .chat-bubble:not([data-sf-k])');
    if (!list.length) return;
    list.forEach(function (b) {
      var t = b.textContent || '';
      b.setAttribute('data-sf-k', '1');
      if (!/\$[^$\n]+\$/.test(t)) return;
      ensureKatex().then(function () {
        try {
          b.style.whiteSpace = 'pre-wrap';
          b.innerHTML = mathHtml(t);
        } catch (e) {}
      }).catch(function () {});
    });
  }
  var kObs = new MutationObserver(function () {
    clearTimeout(kObs._t);
    kObs._t = setTimeout(processBubbles, 250);
  });
  kObs.observe(document.documentElement, { childList: true, subtree: true, characterData: true });

  /* ---------- IndexedDB PDF dump/restore (used by backup) ---------- */
  function sfDbOpen() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('studyflow', 1);
      r.onupgradeneeded = function () {
        if (!r.result.objectStoreNames.contains('pdfs')) r.result.createObjectStore('pdfs');
      };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function bufToB64(buf) {
    var bytes = new Uint8Array(buf), s = '', CH = 32768;
    for (var i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  }
  function b64ToBuf(b64) {
    var s = atob(b64), bytes = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
    return bytes.buffer;
  }
  window.__sfDumpPdfs = async function () {
    var db = await sfDbOpen();
    return new Promise(function (res, rej) {
      var out = [];
      var tx = db.transaction('pdfs', 'readonly');
      var cur = tx.objectStore('pdfs').openCursor();
      cur.onsuccess = function () {
        var c = cur.result;
        if (!c) { res(out); return; }
        try {
          out.push({ k: c.key, d: bufToB64(c.value) });
        } catch (e) {}
        c.continue();
      };
      cur.onerror = function () { rej(cur.error); };
    });
  };
  window.__sfRestorePdfs = async function (list) {
    var db = await sfDbOpen();
    return new Promise(function (res, rej) {
      var tx = db.transaction('pdfs', 'readwrite');
      var st = tx.objectStore('pdfs');
      list.forEach(function (it) {
        try { st.put(b64ToBuf(it.d), it.k); } catch (e) {}
      });
      tx.oncomplete = function () { res(); };
      tx.onerror = function () { rej(tx.error); };
    });
  };

  window.__sfClearIdb = function () {
    try { indexedDB.deleteDatabase('studyflow'); } catch (e) {}
    try { indexedDB.deleteDatabase('sf-autobackup'); } catch (e) {}
    try { localStorage.removeItem('sf_last_autobackup'); } catch (e) {}
  };

  /* ---------- Automatic weekly backup snapshot (Dexie) ---------- */
  var dexP = null;
  function loadDex() {
    if (!dexP) dexP = import(CDN + 'dexie@4.0.11/+esm');
    return dexP;
  }
  function dexDb(Dexie) {
    var db = new Dexie('sf-autobackup');
    db.version(1).stores({ snapshots: '++id,ts' });
    return db;
  }
  function collectLocal() {
    var data = {};
    Object.keys(localStorage).forEach(function (k) {
      if (k.indexOf('sf_') !== 0) return;
      if (k === 'sf_ai_v2' || k === 'sf_alarms_fired' || k === 'sf_last_autobackup') return;
      try { data[k] = JSON.parse(localStorage.getItem(k)); } catch (e) {}
    });
    return data;
  }
  async function autoBackup() {
    try {
      var last = +localStorage.getItem('sf_last_autobackup') || 0;
      if (Date.now() - last < 7 * 864e5) return;
      if (!Object.keys(localStorage).some(function (k) { return k === 'sf_tasks' || k === 'sf_cards' || k === 'sf_pdfs'; })) return;
      var m = await loadDex();
      var db = dexDb(m.default || m);
      var pdfs = [];
      try { pdfs = await window.__sfDumpPdfs(); } catch (e) {}
      await db.snapshots.add({ ts: Date.now(), data: collectLocal(), pdfs: pdfs });
      var keys = await db.snapshots.orderBy('ts').primaryKeys();
      if (keys.length > 2) await db.snapshots.bulkDelete(keys.slice(0, keys.length - 2));
      localStorage.setItem('sf_last_autobackup', String(Date.now()));
    } catch (e) {}
  }
  window.__sfDownloadAutoBackup = async function () {
    try {
      var m = await loadDex();
      var db = dexDb(m.default || m);
      var snap = await db.snapshots.orderBy('ts').last();
      if (!snap) {
        alert('لا توجد نسخة تلقائية بعد — تُحفظ تلقائيًا مرة كل أسبوع أثناء استخدامك للتطبيق.');
        return;
      }
      var A = snap.data || {};
      A.__pdfs = snap.pdfs || [];
      var blob = new Blob([JSON.stringify(A, null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      var d = new Date(snap.ts);
      a.href = URL.createObjectURL(blob);
      a.download = 'studyflow-auto-backup-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      toast('تم تنزيل آخر نسخة تلقائية ✓', 4000);
    } catch (e) {
      alert('تعذر جلب النسخة التلقائية.');
    }
  };
  setTimeout(autoBackup, 8000);
})();

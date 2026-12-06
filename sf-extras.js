/* StudyFlow extras: confetti, guided tour, PDF tools (pdf-lib + Comlink worker), credits.
   Libraries are loaded lazily from jsDelivr with pinned versions. See CREDITS.md. */
(function () {
  'use strict';
  var V = {
    confetti: 'https://cdn.jsdelivr.net/npm/canvas-confetti@1.9.4/dist/confetti.browser.min.js',
    driverJs: 'https://cdn.jsdelivr.net/npm/driver.js@1.14.0/dist/driver.js.iife.js',
    driverCss: 'https://cdn.jsdelivr.net/npm/driver.js@1.14.0/dist/driver.css',
    /* comlink + pdf-lib محليين في /vendor: الـ Web Worker بتحمّلهم بـ importScripts اللي
       مش بتدعم integrity، فبدل ما تتحمّل من CDN من غير تحقق، بقت جزء من الموقع نفسه. */
    comlink: '/StudyFlow/vendor/comlink.min.js',
    pdfLib: '/StudyFlow/vendor/pdf-lib.min.js'
  };
  /* بصمات SRI للمكتبات اللي بتتحمّل من CDN: لو الملف اتغيّر عند المصدر المتصفح يرفض يشغّله. */
  var SRI = {
    confetti: 'sha384-JSZXO0kKYHTylAsDYTb+7Kg2eUyalm19b8Pydcdf8sQ1cCKYZr9lLahoKT9+LFY5',
    driverJs: 'sha384-0fSBYDd+zN+yo/szH/rAT0tN30dPGCDcfyS9XXEQtz/tXLMqBh/ewu0KDMlZQKjQ',
    driverCss: 'sha384-BJfO5/tOobs3YQKlK7AV19ilZxd21Hf8EaBcHREEzsJqlntNPqPWP27BSUqHQ45G'
  };
  var loaded = {};
  function loadScript(url, sri) {
    if (loaded[url]) return loaded[url];
    loaded[url] = new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = url; s.async = true;
      if (sri) { s.integrity = sri; s.crossOrigin = 'anonymous'; }
      s.onload = function () { res(); };
      s.onerror = function () { delete loaded[url]; rej(new Error('تعذر تحميل مكتبة من الإنترنت. تأكد من الاتصال وجرّب تاني.')); };
      document.head.appendChild(s);
    });
    return loaded[url];
  }
  function loadCss(url, sri) {
    if (document.querySelector('link[data-sf="' + url + '"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet'; l.href = url; l.setAttribute('data-sf', url);
    if (sri) { l.integrity = sri; l.crossOrigin = 'anonymous'; }
    document.head.appendChild(l);
  }
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function readJson(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }

  var style = el('style', null,
    '.driver-popover{direction:rtl;font-family:Cairo,sans-serif;text-align:right}' +
    '.driver-popover-title{font-family:Cairo,sans-serif;font-size:17px}' +
    '.driver-popover-description{font-family:Cairo,sans-serif;font-size:14px;line-height:1.8}' +
    '.driver-popover-footer button{font-family:Cairo,sans-serif;min-height:44px;min-width:76px;font-size:15px;padding:8px 14px;border-radius:10px}' +
    '.driver-popover{max-width:min(340px,92vw)!important}' +
    '.driver-popover-close-btn{width:44px;height:44px;font-size:24px}' +
    '#sf-tour-btn{position:fixed;left:18px;bottom:150px;z-index:99990;min-width:48px;height:48px;padding:0 14px;border-radius:24px;border:0;background:#6485f4;color:#fff;font:700 15px Cairo,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer}' +
    '.sf-modal-bg{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100000;display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl;font-family:Cairo,sans-serif}' +
    '.sf-modal{background:#fff;color:#111827;border-radius:18px;max-width:520px;width:100%;max-height:88vh;overflow:auto;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.3)}' +
    '.sf-modal h3{margin:0 0 12px;font-size:18px}' +
    '.sf-modal label{display:block;margin:10px 0 4px;font-size:13.5px;font-weight:600}' +
    '.sf-modal input[type=text],.sf-modal select{width:100%;padding:10px;border:1px solid #d1d5db;border-radius:10px;font:inherit;box-sizing:border-box}' +
    '.sf-modal #sf-pdf-list{max-height:34vh;overflow-y:auto;border:1px solid #eef0f4;border-radius:10px;padding:0 8px;background:#fcfcfd}' +
    '.sf-pdfrow{display:flex;gap:8px;align-items:center;padding:8px 6px;border-bottom:1px solid #eef0f4;font-size:14px}' +
    '.sf-pdfrow small{color:var(--sf-muted);margin-inline-start:auto}' +
    '.sf-btn{border:0;border-radius:10px;padding:10px 16px;font:600 14px Cairo,sans-serif;cursor:pointer;background:#6485f4;color:#fff}' +
    '.sf-btn.sec{background:#e5e7eb;color:#111827}' +
    '.sf-msg{margin-top:10px;font-size:13.5px;line-height:1.8}' +
    '.sf-msg.err{color:#b91c1c}.sf-msg.ok{color:#047857}' +
    '.sf-credits li{margin:6px 0;line-height:1.8}'
  );
  document.head.appendChild(style);

  /* ---------- 1. Confetti when a task is completed (canvas-confetti, ISC) ---------- */
  var lastDone = null;
  function doneCount(arr) { return Array.isArray(arr) ? arr.filter(function (t) { return t && t.done; }).length : 0; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function burst(big) {
    if (reduced()) return;
    loadScript(V.confetti, SRI.confetti).then(function () {
      if (!window.confetti) return;
      if (big) {
        window.confetti({ particleCount: 160, spread: 100, origin: { y: 0.6 }, zIndex: 100001 });
        setTimeout(function () { window.confetti({ particleCount: 90, spread: 120, angle: 60, origin: { x: 0, y: 0.7 }, zIndex: 100001 }); window.confetti({ particleCount: 90, spread: 120, angle: 120, origin: { x: 1, y: 0.7 }, zIndex: 100001 }); }, 250);
      } else {
        window.confetti({ particleCount: 70, spread: 70, origin: { y: 0.7 }, zIndex: 100001 });
      }
    }).catch(function () {});
  }
  try {
    lastDone = doneCount(readJson('sf_tasks', []));
    var origSet = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      var r = origSet.apply(this, arguments);
      try {
        if (this === window.localStorage && k === 'sf_tasks') {
          var arr = JSON.parse(v), n = doneCount(arr);
          if (lastDone != null && n > lastDone) {
            var t = today();
            var due = arr.filter(function (x) { return x && x.date && x.date <= t; });
            var allDone = due.length > 0 && due.every(function (x) { return x.done; });
            burst(allDone);
          }
          lastDone = n;
        }
      } catch (e) {}
      return r;
    };
  } catch (e) {}

  /* ---------- 2. Guided tour (driver.js, MIT) ---------- */
  function onScreen(x) {
    if (!x) return false;
    var r = x.getBoundingClientRect();
    return r.width > 0 && r.right > 4 && r.left < window.innerWidth - 4;
  }
  function navItem(text) {
    var items = document.querySelectorAll('.nav-item');
    for (var i = 0; i < items.length; i++) if (items[i].textContent.trim().indexOf(text) === 0 && onScreen(items[i])) return items[i];
    return null;
  }
  function sidebarOffscreen() {
    var sb = document.querySelector('aside.sidebar');
    return !!sb && !onScreen(sb);
  }
  function closeSidebar() {
    var sb = document.querySelector('aside.sidebar');
    if (!sb || !/sidebar-open/.test(sb.className)) return;
    var c = document.querySelector('.close-sidebar') || document.querySelector('.scrim');
    if (c) c.click();
  }
  function buildSteps() {
    var steps = [{ popover: { title: 'أهلًا بيك في StudyFlow 👋', description: 'جولة سريعة (أقل من دقيقة) تعرّفك على أهم الأدوات. تقدر تقفلها في أي وقت.' } }];
    var menu = document.querySelector('.mobile-menu');
    var sideVisible = !!navItem('لوحة التحكم'), pside = window.innerWidth < 700 ? 'bottom' : 'left';
    if (!sideVisible && menu && menu.offsetParent) {
      steps.push({ element: menu, popover: { title: 'القائمة', description: 'من هنا تفتح كل الأقسام: المهام، المساعد الذكي، مكتبة الملفات، البطاقات، الخرائط الذهنية، الاختبارات ومؤقت التركيز.', side: 'bottom' } });
    } else {
      [
        ['لوحة التحكم', 'لوحة التحكم', 'ملخص يومك: المهام والتقدم.'],
        ['المساعد الذكي', 'المساعد الذكي', 'اسأل أي سؤال دراسي واحصل على شرح بالعربي.'],
        ['مكتبة الملفات', 'مكتبة الملفات', 'ارفع محاضراتك PDF ولخّصها، وادمج أو اقتطع صفحات من «أدوات PDF».'],
        ['بطاقات المراجعة', 'بطاقات المراجعة', 'ولّد بطاقات من الـ PDF وراجعها بنظام التكرار الذكي.'],
        ['الخرائط الذهنية', 'الخرائط الذهنية', 'حوّل الدرس لخريطة بصرية بمستويات.'],
        ['الاختبارات', 'الاختبارات', 'اختبر نفسك على المادة.'],
        ['مؤقت التركيز', 'مؤقت التركيز', 'جلسات تركيز بنظام بومودورو.']
      ].forEach(function (s) {
        var e = navItem(s[0]);
        if (e) steps.push({ element: e, popover: { title: s[1], description: s[2], side: pside } });
      });
    }
    var search = document.querySelector('.sf-open-search');
    if (search && search.offsetParent) steps.push({ element: search, popover: { title: 'البحث', description: 'ابحث في المهام والملفات والبطاقات وكل شيء من مكان واحد (Ctrl+K).', side: 'bottom' } });
    steps.push({ popover: { title: 'جاهز ✅', description: 'تقدر تعيد الجولة في أي وقت من زرار «؟» على الشاشة.' } });
    return steps;
  }
  function startTour() {
    var opened = false;
    var menuBtn = document.querySelector('.mobile-menu');
    if (sidebarOffscreen() && menuBtn) { menuBtn.click(); opened = true; }
    var have = window.driver && window.driver.js && window.driver.js.driver;
    if (!have) loadCss(V.driverCss, SRI.driverCss);
    (have ? Promise.resolve() : loadScript(V.driverJs, SRI.driverJs)).then(function () {
      return new Promise(function (r) { setTimeout(r, opened ? 450 : 0); });
    }).then(function () {
      var ns = window.driver && window.driver.js;
      if (!ns || !ns.driver) return;
      var d = ns.driver({
        showProgress: true, allowClose: true, steps: buildSteps(),
        nextBtnText: 'التالي', prevBtnText: 'السابق', doneBtnText: 'تمام',
        progressText: '{{current}} من {{total}}',
        onDestroyed: function () {
          try { localStorage.setItem('sf_tour_done', '1'); } catch (e) {}
          if (opened) closeSidebar();
        }
      });
      d.drive();
    }).catch(function () { if (opened) closeSidebar(); try { alert('تعذر تحميل الجولة. تأكد من الاتصال وجرّب تاني.'); } catch (x) {} });
  }
  window.sfStartTour = startTour;
  function isNewUser() {
    return !localStorage.getItem('sf_tour_done') && !['sf_tasks', 'sf_cards', 'sf_decks', 'sf_pdfs', 'sf_maps', 'sf_summaries', 'sf_chat'].some(function (k) {
      var v = readJson(k, []); return Array.isArray(v) && v.length > 0;
    });
  }
  function addTourBtn() {
    if (document.getElementById('sf-tour-btn')) return;
    var b = el('button', { id: 'sf-tour-btn', type: 'button', 'aria-label': 'جولة تعريفية', title: 'جولة تعريفية' }, '؟ جولة');
    b.onclick = startTour;
    document.body.appendChild(b);
  }

  /* ---------- 3. PDF tools: pdf-lib (MIT) in a Web Worker through Comlink (Apache-2.0) ---------- */
  var workerApi = null;
  function getWorker() {
    if (workerApi) return Promise.resolve(workerApi);
    return Promise.all([loadScript(V.comlink)]).then(function () {
      var code =
        "importScripts('" + V.comlink + "','" + V.pdfLib + "');" +
        "const api={" +
        " async merge(bufs){const out=await PDFLib.PDFDocument.create();for(const b of bufs){const d=await PDFLib.PDFDocument.load(b,{ignoreEncryption:true});const pgs=await out.copyPages(d,d.getPageIndices());pgs.forEach(p=>out.addPage(p));}const bytes=await out.save();return Comlink.transfer(bytes,[bytes.buffer]);}," +
        " async count(buf){const d=await PDFLib.PDFDocument.load(buf,{ignoreEncryption:true});return d.getPageCount();}," +
        " async pick(buf,keep){const d=await PDFLib.PDFDocument.load(buf,{ignoreEncryption:true});const out=await PDFLib.PDFDocument.create();const pgs=await out.copyPages(d,keep);pgs.forEach(p=>out.addPage(p));const bytes=await out.save();return Comlink.transfer(bytes,[bytes.buffer]);}" +
        "};Comlink.expose(api);";
      var url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
      workerApi = window.Comlink.wrap(new Worker(url));
      return workerApi;
    });
  }
  function idb() {
    return new Promise(function (res, rej) {
      var o = indexedDB.open('studyflow', 1);
      o.onupgradeneeded = function () { if (!o.result.objectStoreNames.contains('pdfs')) o.result.createObjectStore('pdfs'); };
      o.onsuccess = function () { res(o.result); };
      o.onerror = function () { rej(o.error); };
    });
  }
  function idbGet(id) { return idb().then(function (db) { return new Promise(function (res, rej) { var r = db.transaction('pdfs', 'readonly').objectStore('pdfs').get(id); r.onsuccess = function () { res(r.result == null ? null : r.result); }; r.onerror = function () { rej(r.error); }; }); }); }
  function idbPut(id, buf) { return idb().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('pdfs', 'readwrite'); t.objectStore('pdfs').put(buf, id); t.oncomplete = function () { res(); }; t.onerror = function () { rej(t.error); }; }); }); }
  function copyBuf(v) { var u = new Uint8Array(v); var c = new Uint8Array(u.length); c.set(u); return c.buffer; }
  // Normalise what an Arabic keyboard actually produces: Arabic-Indic and
  // Persian digits, Arabic comma/semicolon, and the dash variants.
  function sfNormDigits(t) {
    return String(t == null ? '' : t)
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
      .replace(/[\u2010-\u2015\u2212]/g, '-')
      .replace(/\u0640/g, '');
  }
  function parseRanges(txt, n) {
    var set = {}, parts = sfNormDigits(txt).replace(/[\u060c\u061b;]/g, ',').split(',');
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim(); if (!p) continue;
      var m = p.match(/^(\d+)?\s*-\s*(\d+)?$/);
      var a, b;
      if (m && (m[1] || m[2])) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
      else if (/^\d+$/.test(p)) { a = b = +p; }
      else throw new Error('صيغة غلط: «' + p + '». اكتب مثلًا: 1-3, 5, 8-');
      if (a < 1 || b > n || a > b) throw new Error('الصفحات لازم تكون بين 1 و ' + n + ' (اللي كتبته: ' + p + ')');
      for (var k = a; k <= b; k++) set[k - 1] = true;
    }
    return Object.keys(set).map(Number).sort(function (x, y) { return x - y; });
  }
  function saveNewPdf(bytes, name, pages) {
    var id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    var buf = copyBuf(bytes);
    return idbPut(id, buf).then(function () {
      var list = readJson('sf_pdfs', []);
      list.unshift({ id: id, name: name, size: buf.byteLength, pages: pages, ts: Date.now() });
      localStorage.setItem('sf_pdfs', JSON.stringify(list));
    });
  }
  function refreshLibrary() {
    var a = navItem('لوحة التحكم'), b = navItem('مكتبة الملفات');
    if (a && b) { a.click(); setTimeout(function () { b.click(); }, 60); }
  }
  function openPdfTools() {
    var pdfs = readJson('sf_pdfs', []);
    var bg = el('div', { class: 'sf-modal-bg' });
    var m = el('div', { class: 'sf-modal', role: 'dialog' });
    bg.appendChild(m);
    bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
    document.body.appendChild(bg);
    if (!pdfs.length) {
      m.innerHTML = '<h3>أدوات PDF</h3><p>ارفع ملف PDF واحد على الأقل أولًا، وبعدها تقدر تدمج أو تقتطع صفحات.</p>';
      var cl = el('button', { class: 'sf-btn sec', type: 'button' }, 'إغلاق'); cl.onclick = function () { bg.remove(); }; m.appendChild(cl);
      return;
    }
    var rows = pdfs.map(function (p, i) {
      return '<label class="sf-pdfrow" style="margin:0;font-weight:500"><input type="checkbox" data-i="' + i + '"> <span>' + esc(p.name) + '</span><small>' + (p.pages || '?') + ' صفحة</small></label>';
    }).join('');
    m.innerHTML = '<h3>أدوات PDF</h3>' +
      '<p style="margin:0 0 8px;font-size:13.5px;color:var(--sf-muted)">اختر ملف أو أكتر من القائمة. الشغل بيتم على جهازك في الخلفية، والملف الأصلي بيفضل زي ما هو، والناتج بيتحفظ كملف جديد.</p>' +
      '<div id="sf-pdf-list">' + rows + '</div>' +
      '<label>العملية</label><select id="sf-op"><option value="merge">دمج الملفات المختارة في ملف واحد (بترتيب القائمة)</option><option value="keep">اقتطاع صفحات من ملف واحد (أحتفظ بالصفحات دي بس)</option><option value="del">حذف صفحات من ملف واحد</option></select>' +
      '<div id="sf-ranges" style="display:none"><label>الصفحات (مثال: 1-3, 5, 8-)</label><input type="text" id="sf-range" dir="ltr" placeholder="1-3, 5, 8-"></div>' +
      '<label>اسم الملف الناتج</label><input type="text" id="sf-outname" placeholder="مثال: محاضرات مدمجة">' +
      '<div style="display:flex;gap:8px;margin-top:14px"><button class="sf-btn" id="sf-run" type="button">تنفيذ وحفظ</button><button class="sf-btn sec" id="sf-close" type="button">إغلاق</button></div>' +
      '<div class="sf-msg" id="sf-pdfmsg"></div>';
    var op = m.querySelector('#sf-op'), ranges = m.querySelector('#sf-ranges'), msg = m.querySelector('#sf-pdfmsg'), run = m.querySelector('#sf-run');
    op.onchange = function () { ranges.style.display = op.value === 'merge' ? 'none' : 'block'; };
    m.querySelector('#sf-close').onclick = function () { bg.remove(); };
    function say(t, cls) { msg.className = 'sf-msg ' + (cls || ''); msg.textContent = t; }
    run.onclick = function () {
      var sel = [].slice.call(m.querySelectorAll('input[type=checkbox]:checked')).map(function (c) { return pdfs[+c.getAttribute('data-i')]; });
      var name = m.querySelector('#sf-outname').value.trim();
      if (op.value === 'merge' && sel.length < 2) { say('اختر ملفين على الأقل للدمج.', 'err'); return; }
      if (op.value !== 'merge' && sel.length !== 1) { say('اختر ملف واحد بس لهذه العملية.', 'err'); return; }
      run.disabled = true; say('جاري التنفيذ في الخلفية…');
      var finalName;
      Promise.all(sel.map(function (p) { return idbGet(p.id); })).then(function (bufs) {
        if (bufs.some(function (b) { return !b; })) throw new Error('محتوى ملف مش موجود في المتصفح ده. ارفعه تاني.');
        bufs = bufs.map(copyBuf);
        return getWorker().then(function (api) {
          if (op.value === 'merge') {
            finalName = (name || 'ملف مدمج') + '.pdf';
            return api.merge(bufs).then(function (bytes) { return api.count(copyBuf(bytes)).then(function (n) { return [bytes, n]; }); });
          }
          return api.count(bufs[0].slice(0)).then(function (n) {
            var chosen = parseRanges(m.querySelector('#sf-range').value, n);
            if (!chosen.length) throw new Error('اكتب الصفحات المطلوبة.');
            var keep = op.value === 'keep' ? chosen : Array.apply(null, Array(n)).map(function (_, i) { return i; }).filter(function (i) { return chosen.indexOf(i) < 0; });
            if (!keep.length) throw new Error('كده هتحذف كل الصفحات. سيب صفحة واحدة على الأقل.');
            finalName = (name || (sel[0].name.replace(/\.pdf$/i, '') + (op.value === 'keep' ? ' (مقتطع)' : ' (بعد الحذف)'))) + '.pdf';
            return api.pick(bufs[0], keep).then(function (bytes) { return [bytes, keep.length]; });
          });
        });
      }).then(function (r) {
        return saveNewPdf(r[0], finalName, r[1]).then(function () { say('تم ✅ اتحفظ «' + finalName + '» (' + r[1] + ' صفحة) في مكتبة الملفات.', 'ok'); refreshLibrary(); setTimeout(function () { bg.remove(); }, 1600); });
      }).catch(function (e) { say(e && e.message ? e.message : 'حصل خطأ. جرّب تاني.', 'err'); }).then(function () { run.disabled = false; });
    };
  }

  /* ---------- 4. Credits ---------- */
  var CREDITS = [
    ['pdf-lib 1.17.1', 'MIT', 'https://github.com/Hopding/pdf-lib', 'دمج واقتطاع وحذف صفحات PDF'],
    ['Mind Elixir 6.0.3', 'MIT', 'https://github.com/SSShooter/mind-elixir-core', 'الخرائط الذهنية (العرض الأفقي والتعديل)'],
    ['driver.js 1.14.0', 'MIT', 'https://github.com/kamranahmedse/driver.js', 'الجولة التعريفية'],
    ['canvas-confetti 1.9.4', 'ISC', 'https://github.com/catdad/canvas-confetti', 'احتفال إنجاز المهام'],
    ['Comlink 4.4.2', 'Apache-2.0', 'https://github.com/GoogleChromeLabs/comlink', 'تشغيل أدوات PDF في الخلفية'],
    ['Supabase JS 2.119.2', 'MIT', 'https://github.com/supabase/supabase-js', 'تسجيل الدخول والنسخ الاحتياطي (اختياري)'],
    ['Transformers.js 4.3.2', 'Apache-2.0', 'https://github.com/huggingface/transformers.js', 'تشغيل موديلات الذكاء الاصطناعي جوه المتصفح (التفريغ الصوتي)'],
    ['Whisper (OpenAI)', 'MIT / Apache-2.0', 'https://github.com/openai/whisper', 'موديل التفريغ الصوتي لنص، عربي وإنجليزي وصيني']
  ];

  /* ---------- page injection (library + settings) ---------- */
  function pageName() { var b = document.querySelector('.breadcrumb b'); return b ? b.textContent.trim() : ''; }
  function inject() {
    var content = document.querySelector('.content');
    if (!content) return;
    var pn = pageName();
    if (pn === 'مكتبة الملفات' && !document.getElementById('sf-pdftools')) {
      var wr = content.querySelector('.welcome-row');
      var box = el('div', { id: 'sf-pdftools', class: 'panel', style: 'margin:12px 0;padding:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap' },
        '<div style="flex:1;min-width:200px"><b>🛠 أدوات PDF</b><div class="muted" style="font-size:13px;margin-top:2px">ادمج محاضرات في ملف واحد، أو اقتطع/احذف صفحات.</div></div>');
      var btn = el('button', { type: 'button', class: 'primary-btn' }, 'افتح الأدوات');
      btn.onclick = openPdfTools; box.appendChild(btn);
      if (wr && wr.nextSibling) content.insertBefore(box, wr.nextSibling); else content.appendChild(box);
    }
    if (pn === 'الإعدادات' && !document.getElementById('sf-credits')) {
      var c = el('div', { id: 'sf-credits', class: 'panel sf-credits', style: 'margin-top:14px;padding:16px' },
        '<h3 style="margin:0 0 6px">الشكر والمصادر المفتوحة</h3><p class="muted" style="margin:0 0 6px;font-size:13px">StudyFlow بيستخدم مكتبات مفتوحة المصدر، شكرًا لأصحابها:</p><ul style="margin:0;padding-inline-start:18px">' +
        CREDITS.map(function (x) { return '<li><a href="' + x[2] + '" target="_blank" rel="noopener">' + x[0] + '</a> · ' + x[1] + ' · ' + x[3] + '</li>'; }).join('') + '</ul>');
      content.appendChild(c);
    }
  }
  var pending = false;
  var mo = new MutationObserver(function () {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; try { inject(); } catch (e) {} }, 150);
  });
  function boot() {
    mo.observe(document.body, { childList: true, subtree: true });
    inject(); addTourBtn();
    if (isNewUser()) setTimeout(startTour, 1500);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

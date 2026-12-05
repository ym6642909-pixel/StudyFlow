/* StudyFlow — «بياناتك على الجهاز ده»: تنبيه واضح + نسخة احتياطية JSON (تصدير واسترجاع).
   كل الملفات والملخصات والبطاقات متخزنة في المتصفح (IndexedDB + localStorage)، ومفيش
   سيرفر بيستقبلها. يعني لو المستخدم مسح بيانات المتصفح، أو فتح من جهاز تاني، مش هيلاقي
   حاجة. الملف ده بيحط تنبيه واضح في لوحة التحكم والإعدادات، وبيسمح بتنزيل نسخة واحدة
   JSON فيها كل حاجة (بما فيها ملفات الـ PDF نفسها) واسترجاعها على أي جهاز. */
(function () {
  'use strict';
  if (window.__sfDataReady) return;
  window.__sfDataReady = true;

  var DB = 'studyflow';
  var APP = 'studyflow';
  var FMT = 1;
  /* مفاتيح مش بتتحفظ في النسخة: هوية الجهاز (لازم تفضل خاصة بالجهاز)،
     وجلسة الحساب السحابي لو اشتغلت يوم من الأيام (التوكن مش بيتنقل بين الأجهزة). */
  function skipKey(k) {
    if (!k) return true;
    /* مفاتيح StudyFlow بس (sf_ / sf-): النطاق مشترك مع تطبيقات تانية زي Polyglot
       Academy، والنسخة دي مش المفروض تستبدل بياناتهم. */
    if (!/^sf[_-]/.test(k)) return true;
    return k === 'sf_device_id' || k.indexOf('sf_sb_') === 0;
  }

  /* ---------------- أدوات ---------------- */
  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function b64(buf) {
    var bytes = new Uint8Array(buf), out = '', CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + CH, bytes.length)));
    }
    return btoa(out);
  }
  function unb64(str) {
    var bin = atob(str), n = bin.length, bytes = new Uint8Array(n);
    for (var i = 0; i < n; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }
  function isBin(v) {
    if (v == null || typeof v !== 'object') return false;
    if (v instanceof ArrayBuffer) return true;
    if (ArrayBuffer.isView && ArrayBuffer.isView(v)) return true;
    if (typeof Blob !== 'undefined' && v instanceof Blob) return true;
    return false;
  }

  /* تحويل قيمة من الـ IndexedDB لشكل ينفع يتحول JSON والعكس.
     الملفات بتتخزن ArrayBuffer أو Blob، وbase64 هو الطريقة الآمنة لنقلها كنص. */
  function encVal(v) {
    return new Promise(function (res) {
      if (v == null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') return res(v);
      if (v instanceof Date) return res({ __sfT: 'date', v: v.getTime() });
      if (isBin(v)) {
        var kind = 'arraybuffer', mime = '';
        if (typeof Blob !== 'undefined' && v instanceof Blob) {
          kind = 'blob'; mime = v.type || '';
          return v.arrayBuffer().then(function (buf) { res({ __sfT: 'bin', k: kind, m: mime, v: b64(buf) }); }, function () { res(null); });
        }
        var buf = v;
        if (ArrayBuffer.isView(v)) {
          kind = (v.constructor && v.constructor.name) || 'uint8array';
          buf = v.buffer.slice(v.byteOffset, v.byteOffset + v.byteLength);
        }
        return res({ __sfT: 'bin', k: kind, m: '', v: b64(buf) });
      }
      if (Array.isArray(v)) {
        return Promise.all(v.map(encVal)).then(function (arr) { res(arr); });
      }
      if (typeof v === 'object') {
        var keys = Object.keys(v), out = {}, i = 0;
        (function step() {
          if (i >= keys.length) return res(out);
          var k = keys[i++];
          encVal(v[k]).then(function (val) { out[k] = val; step(); }, function () { step(); });
        })();
        return;
      }
      res(String(v));
    });
  }
  function decVal(v) {
    if (v == null || typeof v !== 'object') return v;
    if (v.__sfT === 'date') return new Date(v.v);
    if (v.__sfT === 'bin') {
      var buf = unb64(v.v);
      if (v.k === 'blob') return new Blob([buf], { type: v.m || 'application/octet-stream' });
      if (v.k && v.k !== 'arraybuffer') {
        var C = window[v.k];
        if (C && C.BYTES_PER_ELEMENT) { try { return new C(buf); } catch (e) {} }
      }
      return buf;
    }
    if (Array.isArray(v)) return v.map(decVal);
    var o = {};
    for (var k in v) if (has(v, k)) o[k] = decVal(v[k]);
    return o;
  }

  /* ---------------- IndexedDB ---------------- */
  /* فتح قاعدة البيانات من غير ما ننشئها: لو مش موجودة بنلغي المعاملة،
     عشان منعملش قاعدة فاضية تعطّل ترقية التطبيق بعدين. */
  function openExisting() {
    return new Promise(function (res, rej) {
      if (!window.indexedDB) return rej(new Error('nodb'));
      var req;
      try { req = indexedDB.open(DB); } catch (e) { return rej(e); }
      var aborted = false;
      req.onupgradeneeded = function () {
        aborted = true;
        try { req.transaction.abort(); } catch (e) {}
      };
      req.onsuccess = function () {
        var db = req.result;
        if (aborted) { try { db.close(); } catch (e) {} return rej(new Error('missing')); }
        res(db);
      };
      req.onerror = function () { rej(req.error || new Error('missing')); };
      req.onblocked = function () { rej(new Error('blocked')); };
    });
  }
  function openForWrite(schema, version) {
    return new Promise(function (res, rej) {
      var req = indexedDB.open(DB, version);
      req.onupgradeneeded = function () {
        var db = req.result;
        Object.keys(schema || {}).forEach(function (name) {
          if (db.objectStoreNames.contains(name)) return;
          var meta = schema[name] || {};
          var st;
          try {
            st = db.createObjectStore(name, {
              keyPath: meta.keyPath === undefined || meta.keyPath === null ? null : meta.keyPath,
              autoIncrement: !!meta.autoIncrement
            });
          } catch (e) { return; }
          (meta.indexes || []).forEach(function (ix) {
            try { st.createIndex(ix.name, ix.keyPath, { unique: !!ix.unique, multiEntry: !!ix.multiEntry }); } catch (e) {}
          });
        });
      };
      req.onsuccess = function () { res(req.result); };
      req.onerror = function () { rej(req.error || new Error('db')); };
      req.onblocked = function () { rej(new Error('blocked')); };
    });
  }
  function txDone(tx) {
    return new Promise(function (res, rej) {
      tx.oncomplete = function () { res(true); };
      tx.onerror = function () { rej(tx.error || new Error('tx')); };
      tx.onabort = function () { rej(tx.error || new Error('tx')); };
    });
  }

  function dumpIdb() {
    return openExisting().then(function (db) {
      var names = [].slice.call(db.objectStoreNames);
      var data = {}, schema = {}, version = db.version;
      var chain = Promise.resolve();
      names.forEach(function (name) {
        chain = chain.then(function () {
          return new Promise(function (res, rej) {
            var tx = db.transaction(name, 'readonly'), st = tx.objectStore(name);
            var meta = { keyPath: st.keyPath === undefined ? null : st.keyPath, autoIncrement: !!st.autoIncrement, indexes: [] };
            [].slice.call(st.indexNames || []).forEach(function (n) {
              try {
                var ix = st.index(n);
                meta.indexes.push({ name: ix.name, keyPath: ix.keyPath, unique: !!ix.unique, multiEntry: !!ix.multiEntry });
              } catch (e) {}
            });
            schema[name] = meta;
            var rv = st.getAll(), rk = meta.keyPath === null ? st.getAllKeys() : null;
            tx.oncomplete = function () {
              var vals = rv.result || [];
              if (!rk) {
                Promise.all(vals.map(encVal)).then(function (out) { data[name] = out; res(); }, function () { res(); });
                return;
              }
              var keys = rk.result || [];
              Promise.all(vals.map(function (v, i) {
                return encVal(v).then(function (ev) { return { k: keys[i], v: ev }; });
              })).then(function (out) { data[name] = out; res(); }, function () { res(); });
            };
            tx.onerror = function () { res(); };
            tx.onabort = function () { res(); };
          });
        });
      });
      return chain.then(function () { db.close(); return { data: data, schema: schema, version: version }; });
    }).catch(function () {
      return { data: {}, schema: {}, version: 1, missing: true };
    });
  }

  /* ---------------- التصدير ---------------- */
  function buildExport() {
    var ls = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (skipKey(k)) continue;
        ls[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return dumpIdb().then(function (dump) {
      var bytes = 0;
      Object.keys(dump.data).forEach(function (n) { bytes += dump.data[n].length; });
      return {
        app: APP,
        format: FMT,
        exportedAt: new Date().toISOString(),
        note: 'StudyFlow backup: all app data that lives in this browser (IndexedDB + localStorage).',
        dbVersion: dump.version,
        schema: dump.schema,
        localStorage: ls,
        indexedDB: dump.data,
        counts: { stores: Object.keys(dump.data).length, rows: bytes, settings: Object.keys(ls).length }
      };
    });
  }

  function stamp() {
    var d = new Date();
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }
  function fmtSize(n) {
    if (!n) return '0 KB';
    if (n < 1024) return n + ' بايت';
    if (n < 1024 * 1024) return Math.round(n / 1024) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  function download(obj, name) {
    var text = JSON.stringify(obj);
    var blob = new Blob([text], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
    return { size: text.length, name: name };
  }

  /* ---------------- الاسترجاع ---------------- */
  function applyBackup(data) {
    var ls = data.localStorage || {};
    Object.keys(ls).forEach(function (k) {
      if (skipKey(k)) return;
      try { localStorage.setItem(k, String(ls[k])); } catch (e) {}
    });
    var stores = data.indexedDB || {}, schema = data.schema || {};
    var names = Object.keys(stores);
    if (!names.length) return Promise.resolve({ stores: 0, rows: 0 });
    return openForWrite(schema, Math.max(1, parseInt(data.dbVersion, 10) || 1)).then(function (db) {
      var done = 0, chain = Promise.resolve();
      names.forEach(function (name) {
        chain = chain.then(function () {
          if (!db.objectStoreNames.contains(name)) return null;
          var rows = stores[name] || [];
          var tx = db.transaction(name, 'readwrite'), st = tx.objectStore(name);
          try { st.clear(); } catch (e) {}
          rows.forEach(function (r) {
            try {
              if (r && has(r, 'k') && has(r, 'v')) st.put(decVal(r.v), r.k);
              else st.put(decVal(r));
              done++;
            } catch (e) {}
          });
          return txDone(tx).catch(function () { return null; });
        });
      });
      return chain.then(function () { db.close(); return { stores: names.length, rows: done }; });
    });
  }

  /* ---------------- الواجهة ---------------- */
  var CSS = '' +
    '#sf-data-card{margin:12px 0;padding:16px 18px}' +
    '#sf-data-card h3{margin:0 0 6px;font-size:16px;display:flex;align-items:center;gap:7px}' +
    '#sf-data-card p{margin:0 0 12px;font-size:13px;line-height:1.95;color:#4b5563}' +
    '#sf-data-card .sf-data-row{display:flex;gap:8px;flex-wrap:wrap}' +
    '#sf-data-card button{cursor:pointer}' +
    '#sf-data-card .sf-data-msg{margin-top:10px;font-size:13px;line-height:1.9;color:#374151}' +
    '#sf-data-card .sf-data-msg.err{color:#b91c1c}' +
    '#sf-data-card .sf-data-msg.ok{color:#047857}' +
    '#sf-data-card .sf-data-msg b{font-weight:700}' +
    '#sf-data-card .sf-data-confirm{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}' +
    '@media(max-width:520px){#sf-data-card .sf-data-row>button{flex:1 1 100%}}';

  var PANEL_HTML =
    '<h3>🔒 بياناتك على الجهاز ده بس</h3>' +
    '<p>ملفاتك وملخصاتك وبطاقاتك محفوظة جوه المتصفح اللي فاتح بيه دلوقتي، ومفيش سيرفر بيستقبلها. ' +
    'لو مسحت بيانات المتصفح أو استخدمت وضع التصفح المتخفي أو غيّرت الجهاز، البيانات مش هتكون موجودة. ' +
    'نزّل نسخة احتياطية كل فترة، وتقدر ترجّعها على أي جهاز من هنا.</p>' +
    '<div class="sf-data-row">' +
    '<button class="primary-btn" type="button" data-sf-data="export">⬇ نزّل نسخة (JSON)</button>' +
    '<button class="primary-btn" type="button" data-sf-data="import">⬆ استرجع من نسخة</button>' +
    '</div>' +
    '<input type="file" accept=".json,application/json" data-sf-data="file" style="display:none">' +
    '<div class="sf-data-msg" data-sf-data="msg"></div>';

  var pending = null;

  function panelMsg(box, text, cls) {
    var m = box.querySelector('[data-sf-data="msg"]');
    if (!m) return;
    m.className = 'sf-data-msg' + (cls ? ' ' + cls : '');
    m.innerHTML = text;
  }

  function wire(box) {
    var exp = box.querySelector('[data-sf-data="export"]');
    var imp = box.querySelector('[data-sf-data="import"]');
    var file = box.querySelector('[data-sf-data="file"]');
    if (!exp || !imp || !file || exp.getAttribute('data-wired') === '1') return;
    exp.setAttribute('data-wired', '1');

    exp.onclick = function () {
      exp.disabled = true;
      panelMsg(box, 'جاري تجهيز النسخة… (الملفات الكبيرة بتاخد ثواني)');
      buildExport().then(function (data) {
        var res = download(data, 'studyflow-backup-' + stamp() + '.json');
        panelMsg(box, 'تم ✅ نزّلنا <b>' + res.name + '</b> (' + fmtSize(res.size) + '). ' +
          'فيه ' + data.counts.rows + ' عنصر في المكتبة و' + data.counts.settings + ' إعداد. ' +
          'احتفظ بالملف في مكان آمن (درايف أو واتساب لنفسك).', 'ok');
      }).catch(function (e) {
        panelMsg(box, 'تعذّر تجهيز النسخة: ' + ((e && e.message) || 'خطأ غير متوقع') + '. جرّب تاني.', 'err');
      }).then(function () { exp.disabled = false; });
    };

    imp.onclick = function () { file.value = ''; file.click(); };

    file.onchange = function () {
      var f = file.files && file.files[0];
      if (!f) return;
      panelMsg(box, 'بنقرأ الملف…');
      var reader = new FileReader();
      reader.onload = function () {
        var data;
        try { data = JSON.parse(String(reader.result || '')); } catch (e) { data = null; }
        if (!data || data.app !== APP || !data.indexedDB && !data.localStorage) {
          panelMsg(box, 'الملف ده مش نسخة StudyFlow صالحة. اختار ملف اسمه بيبدأ بـ studyflow-backup.', 'err');
          return;
        }
        var rows = 0;
        Object.keys(data.indexedDB || {}).forEach(function (n) { rows += (data.indexedDB[n] || []).length; });
        var settings = Object.keys(data.localStorage || {}).length;
        var when = '';
        try { when = new Date(data.exportedAt).toLocaleString('ar-EG'); } catch (e) {}
        pending = data;
        panelMsg(box,
          'النسخة دي اتعملت ' + (when || 'من غير تاريخ') + '، وفيها <b>' + rows + '</b> عنصر في المكتبة و<b>' +
          settings + '</b> إعداد.<br>الاسترجاع هيستبدل البيانات اللي على الجهاز دلوقتي ببيانات النسخة. تحب نكمل؟' +
          '<div class="sf-data-confirm">' +
          '<button class="primary-btn" type="button" data-sf-data="do">نعم، استرجع</button>' +
          '<button class="primary-btn" type="button" data-sf-data="cancel" style="background:#eef0f4;color:#182033">إلغاء</button>' +
          '</div>');
        box.querySelector('[data-sf-data="cancel"]').onclick = function () {
          pending = null;
          panelMsg(box, 'اتلغى الاسترجاع، والبيانات زي ما هي.');
        };
        box.querySelector('[data-sf-data="do"]').onclick = function () {
          var btn = box.querySelector('[data-sf-data="do"]');
          btn.disabled = true;
          panelMsg(box, 'بنسترجع البيانات… ما تقفلش الصفحة.');
          applyBackup(pending).then(function (r) {
            panelMsg(box, 'تم ✅ رجّعنا ' + r.rows + ' عنصر. الصفحة هتعيد التحميل دلوقتي…', 'ok');
            setTimeout(function () { location.reload(); }, 900);
          }).catch(function (e) {
            panelMsg(box, 'تعذّر الاسترجاع: ' + ((e && e.message) || 'خطأ غير متوقع') + '. البيانات القديمة لسه زي ما هي.', 'err');
            btn.disabled = false;
          });
        };
      };
      reader.onerror = function () { panelMsg(box, 'مش قادرين نقرأ الملف ده. جرّب تختاره تاني.', 'err'); };
      reader.readAsText(f);
    };
  }

  function pageName() {
    var b = document.querySelector('.breadcrumb b');
    return b ? b.textContent.trim() : '';
  }

  function inject() {
    if (!document.getElementById('sf-data-css')) {
      var st = el('style', { id: 'sf-data-css' }, CSS);
      document.head.appendChild(st);
    }
    var content = document.querySelector('.content');
    if (!content) return;
    var pn = pageName();
    if (pn !== 'لوحة التحكم' && pn !== 'الإعدادات') return;
    var box = content.querySelector('#sf-data-card');
    if (!box) {
      box = el('div', { id: 'sf-data-card', class: 'panel' }, PANEL_HTML);
      if (pn === 'لوحة التحكم') {
        var wr = content.querySelector('.welcome-row');
        if (wr && wr.nextSibling) content.insertBefore(box, wr.nextSibling);
        else content.insertBefore(box, content.firstChild);
      } else {
        content.appendChild(box);
      }
    }
    wire(box);
  }

  var busy = false;
  var mo = new MutationObserver(function () {
    if (busy) return;
    busy = true;
    setTimeout(function () { busy = false; try { inject(); } catch (e) {} }, 180);
  });
  function boot() {
    try { mo.observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    inject();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

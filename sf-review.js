/* StudyFlow — «مراجعة سريعة» (تكرار متباعد) — v1
   ميزة جديدة من مراجعة الكود: بتعمل جدول مراجعة تلقائي لكل ملخص/شرح محفوظ
   على فترات متباعدة (1، 3، 7، 14، 30 يوم)، وبتعرض المستحق النهاردة في لوحة التحكم.
   كل حاجة محلية في المتصفح، ومفيش أي مكتبة خارجية. */
(function () {
  'use strict';

  var STEPS = [1, 3, 7, 14, 30];       // فترات المراجعة بالأيام
  var KEY = 'sf_reviews';               // { summaryId: { stage: رقم, next: تاريخ } }
  var DAY = 86400000;

  function read(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function startOfToday() { var d = new Date(); d.setHours(0, 0, 0, 0); return d.getTime(); }

  // الملخصات المحفوظة في التطبيق (نفس مفتاح التطبيق الأساسي)
  function summaries() {
    var list = read('sf_summaries', []);
    if (!Array.isArray(list)) return [];
    return list.filter(function (s) { return s && s.id && (s.content || s.title); });
  }

  // جدول المراجعة: أول مراجعة بعد يوم من إنشاء الملخص، وبعدها الفترات بالترتيب
  function plan(list) {
    var st = read(KEY, {});
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var s = list[i];
      var r = st[s.id];
      var next;
      if (!r) next = (s.ts || Date.now()) + STEPS[0] * DAY;
      else next = r.next || 0;
      out.push({ s: s, stage: r ? (r.stage || 0) : 0, next: next });
    }
    return out;
  }

  function dueNow(list) {
    var t = startOfToday() + DAY - 1; // آخر لحظة في النهاردة
    return plan(list).filter(function (x) { return x.next <= t; })
      .sort(function (a, b) { return a.next - b.next; });
  }

  function bump(id, ok) {
    var st = read(KEY, {});
    var cur = st[id] || { stage: 0, next: 0 };
    var stage = ok ? Math.min((cur.stage || 0) + 1, STEPS.length - 1) : 0;
    st[id] = { stage: stage, next: startOfToday() + STEPS[stage] * DAY };
    write(KEY, st);
  }

  function excerpt(txt, n) {
    var t = String(txt || '').replace(/[#*_>`]/g, ' ').replace(/\s+/g, ' ').trim();
    return t.length > n ? t.slice(0, n) + '…' : t;
  }

  /* ---------- واجهة اللوحة ---------- */
  var CSS = '' +
    '.sfr-panel{margin:12px 0;padding:14px;border:1px solid #ececf3;border-radius:16px;background:#fff;display:flex;align-items:center;gap:12px;flex-wrap:wrap}' +
    '.sfr-panel .sfr-t{flex:1;min-width:200px}' +
    '.sfr-panel b{display:block;font-size:15px}' +
    '.sfr-panel small{display:block;color:var(--sf-muted);font-size:13px;margin-top:3px}' +
    '.sfr-badge{background:#eef2ff;color:#4f46e5;border-radius:999px;padding:3px 10px;font-size:13px;font-weight:700}' +
    '.sfr-bg{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:100001;display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl;font-family:Cairo,sans-serif}' +
    '.sfr-modal{background:#fff;color:#111827;border-radius:18px;max-width:560px;width:100%;max-height:88vh;overflow:auto;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.3)}' +
    '.sfr-modal h3{margin:0 0 6px;font-size:17px}' +
    '.sfr-modal .sfr-body{font-size:14px;line-height:1.9;color:#374151;white-space:pre-wrap;background:#fafafa;border:1px solid #f0f0f5;border-radius:12px;padding:12px;max-height:38vh;overflow:auto}' +
    '.sfr-row{display:flex;gap:8px;margin-top:14px;flex-wrap:wrap}' +
    '.sfr-btn{border:0;border-radius:12px;padding:11px 16px;font-family:inherit;font-size:14.5px;font-weight:700;cursor:pointer;background:#6e62d5;color:#fff}' +
    '.sfr-btn.sec{background:#f1f2f7;color:#374151}' +
    '.sfr-btn:focus-visible,.sfr-panel button:focus-visible{outline:3px solid #6e62d5;outline-offset:2px}' +
    '@media(max-width:520px){.sfr-modal{padding:16px}.sfr-btn{flex:1}}';

  function style() {
    if (document.getElementById('sfr-css')) return;
    var st = document.createElement('style');
    st.id = 'sfr-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function startReview() {
    var list = dueNow(summaries());
    if (!list.length) return;
    var i = 0;
    var bg = document.createElement('div');
    bg.className = 'sfr-bg';
    bg.addEventListener('click', function (e) { if (e.target === bg) bg.remove(); });
    var m = document.createElement('div');
    m.className = 'sfr-modal';
    m.setAttribute('role', 'dialog');
    m.setAttribute('aria-modal', 'true');
    m.setAttribute('aria-label', 'مراجعة سريعة');
    bg.appendChild(m);
    document.body.appendChild(bg);

    function render() {
      if (i >= list.length) {
        m.innerHTML = '<h3>خلصت مراجعة النهاردة 🎉</h3>' +
          '<p style="margin:6px 0 0;color:var(--sf-muted);font-size:14px">اللي فهمته رجع بعد فترة أطول، واللي محتاج تركيز رجع بكرة.</p>' +
          '<div class="sfr-row"><button class="sfr-btn" type="button" data-x="close">تم</button></div>';
        return;
      }
      var it = list[i];
      var body = excerpt(it.s.content, 1200) || 'مفيش نص محفوظ للملخص ده.';
      m.innerHTML = '<h3>' + esc(it.s.title || it.s.source || 'ملخص') + '</h3>' +
        '<small style="color:var(--sf-muted)">مراجعة ' + (i + 1) + ' من ' + list.length + ' · المرحلة ' + (it.stage + 1) + ' من ' + STEPS.length + '</small>' +
        '<div class="sfr-body" style="margin-top:10px">' + esc(body) + '</div>' +
        '<div class="sfr-row">' +
          '<button class="sfr-btn" type="button" data-x="ok">فهمتها ✅</button>' +
          '<button class="sfr-btn sec" type="button" data-x="again">محتاجة مراجعة تاني</button>' +
          '<button class="sfr-btn sec" type="button" data-x="close">إغلاق</button>' +
        '</div>';
    }

    m.addEventListener('click', function (e) {
      var b = e.target.closest('[data-x]');
      if (!b) return;
      var x = b.getAttribute('data-x');
      if (x === 'close') { bg.remove(); refreshPanel(); return; }
      bump(list[i].s.id, x === 'ok');
      i++;
      render();
    });

    render();
  }

  /* ---------- الحقن في لوحة التحكم ---------- */
  var pending = false;
  function pageName() {
    var b = document.querySelector('.breadcrumb b');
    return b ? b.textContent.trim() : '';
  }

  function refreshPanel() {
    var box = document.getElementById('sfr-panel');
    if (!box) return;
    var list = summaries();
    var due = dueNow(list);
    var all = plan(list);
    var badge = box.querySelector('.sfr-badge');
    var sub = box.querySelector('small');
    var btn = box.querySelector('button');
    if (badge) badge.textContent = due.length ? (due.length + ' مستحق النهاردة') : 'مفيش مستحق';
    if (sub) {
      if (!list.length) sub.textContent = 'لما تلخّص أول ملف، المراجعة بتتجدول لوحدها (1، 3، 7، 14، 30 يوم).';
      else if (!due.length) {
        var nx = all.filter(function (x) { return x.next > 0; }).sort(function (a, b) { return a.next - b.next; })[0];
        var d = nx ? Math.max(1, Math.ceil((nx.next - startOfToday()) / DAY)) : 0;
        sub.textContent = 'مفيش مراجعة مستحقة النهاردة — أقرب واحدة بعد ' + d + ' يوم من ' + all.length + ' ملخص محفوظ.';
      } else sub.textContent = 'عندك ' + due.length + ' ملخص مستحق مراجعة من إجمالي ' + all.length + '. خد 3 دقايق وراجعهم.';
    }
    if (btn) { btn.disabled = !due.length; btn.style.opacity = due.length ? '1' : '.5'; }
  }

  function inject() {
    if (pageName() !== 'لوحة التحكم') return;
    if (document.getElementById('sfr-panel')) { refreshPanel(); return; }
    var content = document.querySelector('.content');
    if (!content) return;
    style();
    var box = document.createElement('div');
    box.id = 'sfr-panel';
    box.className = 'sfr-panel';
    box.innerHTML = '<div class="sfr-t"><b>🔁 مراجعة سريعة</b><small>…</small></div>' +
      '<span class="sfr-badge">—</span>' +
      '<button class="sfr-btn" type="button">ابدأ المراجعة</button>';
    box.querySelector('button').addEventListener('click', startReview);
    var wr = content.querySelector('.welcome-row');
    if (wr && wr.nextSibling) content.insertBefore(box, wr.nextSibling);
    else content.insertBefore(box, content.firstChild);
    refreshPanel();
  }

  var mo = new MutationObserver(function () {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; try { inject(); } catch (e) {} }, 200);
  });

  function boot() {
    try {
      // سهولة الوصول: التطبيق بيرسم <main>، بنديله id عشان لينك «تخطَّ إلى المحتوى» يوصله
      var mn = document.querySelector('main');
      if (mn && !mn.id) { mn.id = 'sf-main'; mn.setAttribute('tabindex', '-1'); }
      mo.observe(document.body, { childList: true, subtree: true });
      inject();
    } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

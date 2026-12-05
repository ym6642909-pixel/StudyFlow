/* StudyFlow optional account + cross-device backup (Supabase JS, MIT). Hidden until sf-supabase-config.js is filled in. */
(function () {
  'use strict';
  var URL_SB = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.119.2/dist/umd/supabase.js';
  var cfg = window.SF_SUPABASE;
  var BLOCK = /(^sf_ai_v2$|^sf_sb_|^sf_alarms|^sf_ai_daily$|^sf_prerestore$|^sf_tour_done$|key|token|secret|auth|password)/i;
  var client = null, session = null, timer = null, busy = false;
  function readJson(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function el(tag, attrs, html) { var e = document.createElement(tag); if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]); if (html != null) e.innerHTML = html; return e; }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function loadScript(u) { return new Promise(function (res, rej) { if (window.supabase && window.supabase.createClient) return res(); var s = document.createElement('script'); s.src = u; s.integrity = 'sha384-A97u3Qnt9GZHURO9YJZRe7VQgGUeFzcv6I1oIGnUTxQrCxnpQMwR0/G8F2zt9abZ'; s.crossOrigin = 'anonymous'; s.onload = function () { res(); }; s.onerror = function () { rej(new Error('تعذر تحميل مكتبة الحساب. تأكد من الاتصال.')); }; document.head.appendChild(s); }); }
  function getClient() {
    if (client) return Promise.resolve(client);
    return loadScript(URL_SB).then(function () {
      client = window.supabase.createClient(cfg.url, cfg.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sf_sb_auth' } });
      client.auth.onAuthStateChange(function (_e, s) { session = s; render(); });
      return client.auth.getSession().then(function (r) { session = r.data && r.data.session; return client; });
    });
  }
  function snapshot() {
    var data = {};
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (/^sf_/.test(k) && !BLOCK.test(k)) data[k] = localStorage.getItem(k); }
    return { v: 1, ts: Date.now(), data: data };
  }
  function msg(t, cls) { var m = document.getElementById('sf-sb-msg'); if (m) { m.className = 'sf-msg ' + (cls || ''); m.textContent = t; } }
  function friendly(e) {
    var t = e && e.message ? e.message : String(e);
    if (/Invalid login/i.test(t)) return 'الإيميل أو الباسورد غلط.';
    if (/already registered|already been registered/i.test(t)) return 'الإيميل ده مسجل قبل كده، جرّب «دخول».';
    if (/Password should be/i.test(t)) return 'الباسورد ضعيف: لازم 6 حروف على الأقل.';
    if (/Email not confirmed/i.test(t)) return 'أكّد الإيميل الأول من الرسالة اللي وصلتك.';
    if (/relation .* does not exist|sf_backups/i.test(t)) return 'جدول النسخ الاحتياطي مش متجهز في Supabase بعد.';
    if (/fetch|network/i.test(t)) return 'مشكلة اتصال. جرّب تاني.';
    return t;
  }
  function backup(silent) {
    if (!session || busy) return Promise.resolve();
    busy = true;
    return getClient().then(function (c) {
      return c.from('sf_backups').upsert({ user_id: session.user.id, data: snapshot(), updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
    }).then(function (r) {
      if (r.error) throw r.error;
      localStorage.setItem('sf_sb_last', String(Date.now()));
      if (!silent) msg('تم حفظ النسخة الاحتياطية ✅', 'ok');
      render(true);
    }).catch(function (e) { if (!silent) msg(friendly(e), 'err'); }).then(function () { busy = false; });
  }
  function restore() {
    if (!session) return;
    if (!confirm('هيتم استبدال بيانات الجهاز ده (مهام وبطاقات وخرائط…) بالنسخة المحفوظة. نكمل؟')) return;
    getClient().then(function (c) { return c.from('sf_backups').select('data,updated_at').eq('user_id', session.user.id).maybeSingle(); }).then(function (r) {
      if (r.error) throw r.error;
      if (!r.data) { msg('مفيش نسخة محفوظة لحسابك لسه.', 'err'); return; }
      var cur = snapshot(); try { localStorage.setItem('sf_prerestore', JSON.stringify(cur)); } catch (e) {}
      var d = r.data.data && r.data.data.data || {};
      Object.keys(d).forEach(function (k) { if (/^sf_/.test(k) && !BLOCK.test(k)) localStorage.setItem(k, d[k]); });
      msg('تم الاسترجاع ✅ جاري التحديث…', 'ok');
      setTimeout(function () { location.reload(); }, 900);
    }).catch(function (e) { msg(friendly(e), 'err'); });
  }
  function schedule() {
    if (!session || localStorage.getItem('sf_sb_auto') === '0') return;
    clearTimeout(timer); timer = setTimeout(function () { backup(true); }, 30000);
  }
  function render() {
    var box = document.getElementById('sf-account'); if (!box) return;
    var last = +localStorage.getItem('sf_sb_last') || 0;
    if (session) {
      var auto = localStorage.getItem('sf_sb_auto') !== '0';
      box.innerHTML = '<h3 style="margin:0 0 6px">الحساب والنسخ الاحتياطي ☁</h3>' +
        '<p class="muted" style="margin:0 0 8px;font-size:13px">داخل بحساب: <b dir="ltr">' + esc(session.user.email || '') + '</b></p>' +
        '<p class="muted" style="margin:0 0 10px;font-size:13px">آخر نسخة: ' + (last ? new Date(last).toLocaleString('ar-EG') : 'لسه ما اتعملتش') + '</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary-btn" id="sf-sb-save" type="button">احفظ نسخة الآن</button><button class="text-btn" id="sf-sb-restore" type="button">استرجع النسخة</button><button class="text-btn danger" id="sf-sb-out" type="button">خروج</button></div>' +
        '<label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:13px"><input type="checkbox" id="sf-sb-auto"' + (auto ? ' checked' : '') + '> حفظ تلقائي بعد أي تغيير</label>' +
        '<p class="muted" style="margin:8px 0 0;font-size:12.5px;line-height:1.8">بيتحفظ: المهام والبطاقات والخرائط والاختبارات والملخصات والمحادثات. مش بيتحفظ: مفتاح الذكاء الاصطناعي وملفات الـ PDF نفسها (محتاجة رفع تاني على الجهاز الجديد).</p>' +
        '<div class="sf-msg" id="sf-sb-msg"></div>';
      document.getElementById('sf-sb-save').onclick = function () { msg('جاري الحفظ…'); backup(false); };
      document.getElementById('sf-sb-restore').onclick = restore;
      document.getElementById('sf-sb-out').onclick = function () { getClient().then(function (c) { return c.auth.signOut(); }).then(function () { session = null; render(); }); };
      document.getElementById('sf-sb-auto').onchange = function (e) { localStorage.setItem('sf_sb_auto', e.target.checked ? '1' : '0'); schedule(); };
    } else {
      box.innerHTML = '<h3 style="margin:0 0 6px">الحساب والنسخ الاحتياطي ☁ (اختياري)</h3>' +
        '<p class="muted" style="margin:0 0 10px;font-size:13px">سجّل دخول علشان بياناتك تتحفظ وتفتحها من أي جهاز. من غير حساب الموقع بيشتغل عادي على جهازك.</p>' +
        '<div style="display:flex;flex-direction:column;gap:8px;max-width:380px"><input id="sf-sb-email" type="email" dir="ltr" placeholder="الإيميل" autocomplete="email"><input id="sf-sb-pass" type="password" dir="ltr" placeholder="الباسورد (6 حروف على الأقل)" autocomplete="current-password">' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="primary-btn" id="sf-sb-in" type="button">دخول</button><button class="text-btn" id="sf-sb-up" type="button">حساب جديد</button></div>' +
        '<button class="text-btn" id="sf-sb-g" type="button" style="justify-content:center">الدخول بحساب Google</button></div>' +
        '<div class="sf-msg" id="sf-sb-msg"></div>';
      var em = function () { return document.getElementById('sf-sb-email').value.trim(); }, pw = function () { return document.getElementById('sf-sb-pass').value; };
      document.getElementById('sf-sb-in').onclick = function () {
        if (!em() || !pw()) { msg('اكتب الإيميل والباسورد.', 'err'); return; }
        msg('جاري الدخول…'); getClient().then(function (c) { return c.auth.signInWithPassword({ email: em(), password: pw() }); }).then(function (r) { if (r.error) throw r.error; }).catch(function (e) { msg(friendly(e), 'err'); });
      };
      document.getElementById('sf-sb-up').onclick = function () {
        if (!em() || pw().length < 6) { msg('اكتب إيميل وباسورد 6 حروف على الأقل.', 'err'); return; }
        msg('جاري إنشاء الحساب…'); getClient().then(function (c) { return c.auth.signUp({ email: em(), password: pw(), options: { emailRedirectTo: location.origin + location.pathname } }); }).then(function (r) {
          if (r.error) throw r.error;
          if (!r.data.session) msg('اتبعتلك رسالة تأكيد على الإيميل. دوس على الرابط وبعدها اعمل «دخول».', 'ok');
        }).catch(function (e) { msg(friendly(e), 'err'); });
      };
      document.getElementById('sf-sb-g').onclick = function () {
        getClient().then(function (c) { return c.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }); }).then(function (r) { if (r && r.error) throw r.error; }).catch(function (e) { msg(friendly(e), 'err'); });
      };
    }
    box.querySelectorAll('input[type=email],input[type=password]').forEach(function (i) { i.style.cssText = 'padding:10px;border:1px solid #d1d5db;border-radius:10px;font:inherit'; });
  }
  function inject() {
    var b = document.querySelector('.breadcrumb b');
    if (!b || b.textContent.trim() !== 'الإعدادات' || document.getElementById('sf-account')) return;
    var content = document.querySelector('.content'); if (!content) return;
    var box = el('div', { id: 'sf-account', class: 'panel', style: 'margin-top:14px;padding:16px' });
    var cr = document.getElementById('sf-credits');
    if (cr) content.insertBefore(box, cr); else content.appendChild(box);
    render();
  }
  if (!cfg || !cfg.url || !cfg.anonKey) return; /* dormant */
  var origSet = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k) { var r = origSet.apply(this, arguments); try { if (this === window.localStorage && /^sf_/.test(k) && !BLOCK.test(k)) schedule(); } catch (e) {} return r; };
  function boot() {
    getClient().then(render).catch(function () {});
    var pend = false;
    new MutationObserver(function () { if (pend) return; pend = true; setTimeout(function () { pend = false; try { inject(); } catch (e) {} }, 200); }).observe(document.body, { childList: true, subtree: true });
    inject();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();

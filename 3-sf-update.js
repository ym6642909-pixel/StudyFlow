/* StudyFlow — in-app update prompt (no library needed).
   Replaces the old "close the app and open it twice" step: when a new version
   is deployed, a small banner appears and one tap reloads straight into it.
   The user's data stays where it is (localStorage + IndexedDB are untouched). */
(function () {
  'use strict';
  if (!('serviceWorker' in navigator) || window.__sfUpdateReady) return;
  window.__sfUpdateReady = true;

  var bar = null, waiting = null, reloadWanted = false, dismissed = false, reloading = false;

  function removeBar() {
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    bar = null;
  }

  function showBar() {
    if (bar || dismissed || !document.body) return;
    bar = document.createElement('div');
    bar.id = 'sfUpdateBar';
    bar.setAttribute('dir', 'rtl');
    bar.style.cssText = [
      'position:fixed', 'top:0', 'left:0', 'right:0', 'z-index:100001',
      'display:flex', 'align-items:center', 'justify-content:center',
      'gap:10px', 'flex-wrap:wrap',
      'background:#111827', 'color:#fff', 'font-family:Cairo,Tahoma,sans-serif',
      'font-size:14px', 'font-weight:700', 'line-height:1.5',
      'padding:10px 14px', 'padding-top:calc(10px + env(safe-area-inset-top,0px))',
      'box-shadow:0 6px 18px rgba(0,0,0,.28)', 'text-align:center'
    ].join(';');

    var txt = document.createElement('span');
    txt.textContent = '✨ نسخة جديدة من StudyFlow جاهزة';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = 'حدّث الآن';
    btn.style.cssText = 'background:#6485f4;color:#fff;border:0;border-radius:10px;padding:7px 18px;' +
      'font-family:Cairo,Tahoma,sans-serif;font-size:14px;font-weight:800;cursor:pointer';

    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'إغلاق');
    close.textContent = '✕';
    close.style.cssText = 'background:transparent;color:#9ca3af;border:0;font-size:15px;cursor:pointer;padding:2px 8px';

    btn.onclick = function () {
      reloadWanted = true;
      btn.disabled = true;
      btn.textContent = 'جارٍ التحديث…';
      apply();
    };
    close.onclick = function () { dismissed = true; removeBar(); };

    bar.appendChild(txt);
    bar.appendChild(btn);
    bar.appendChild(close);
    document.body.appendChild(bar);
  }

  function apply() {
    try {
      if (waiting) waiting.postMessage({ type: 'SKIP_WAITING' });
    } catch (e) {}
    // If the new worker was already active (or never answers), a plain reload
    // still lands on the freshly deployed files because pages are network-first.
    setTimeout(function () { if (!reloading) doReload(); }, 2500);
  }

  function doReload() {
    reloading = true;
    try { location.reload(); } catch (e) {}
  }

  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (reloadWanted) doReload();
  });

  function watch(reg) {
    if (reg.waiting && navigator.serviceWorker.controller) {
      waiting = reg.waiting;
      showBar();
    }
    reg.addEventListener('updatefound', function () {
      var nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', function () {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) {
          waiting = nw;
          showBar();
        }
      });
    });
    // Ask the server for a new sw.js now and then, and whenever the app comes
    // back to the foreground, so a deploy is noticed without a manual reload.
    function check() { try { reg.update(); } catch (e) {} }
    setTimeout(check, 4000);
    setInterval(check, 15 * 60 * 1000);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) setTimeout(check, 1200);
    });
    window.addEventListener('focus', function () { setTimeout(check, 1200); });
    if (navigator.storage && navigator.storage.persist) {
      try { navigator.storage.persist(); } catch (e) {}
    }
  }

  window.addEventListener('load', function () {
    navigator.serviceWorker.register('/StudyFlow/sw.js').then(watch).catch(function () {});
  });
})();

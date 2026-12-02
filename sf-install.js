/* StudyFlow — تثبيت التطبيق (PWA).
   المشكلة: المتصفح بيطلّع زرار التثبيت لوحده على كروم (أندرويد/كمبيوتر) بس.
   على الآيفون، وجوه تيليجرام/واتساب، مفيش أي زرار بيظهر خالص — فيبقى شكل
   الموقع إنه "مش بيتنزّل". الملف ده بيحط زرار واحد ظاهر دايمًا، وبيشرح
   الخطوات الصح حسب الجهاز اللي فاتح منه. */
(function () {
  'use strict';
  if (window.__sfInstallReady) return;
  window.__sfInstallReady = true;

  var ua = navigator.userAgent || '';
  var isStandalone =
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ||
    navigator.standalone === true;
  var installedKey = 'sf-installed';
  var dismissKey = 'sf-install-dismissed';

  function readFlag(k) {
    try { return localStorage.getItem(k); } catch (e) { return null; }
  }
  function writeFlag(k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
  }

  // متثبت خلاص (أو اتثبت قبل كده على نفس الجهاز): مفيش داعي لأي زرار.
  if (isStandalone || readFlag(installedKey) === '1') return;

  var isIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var inApp = /Telegram|FBAN|FBAV|Instagram|Line\/|WhatsApp|Twitter/i.test(ua);

  var deferred = null;
  var btn = null;
  var sheet = null;

  function dismissedRecently() {
    var t = parseInt(readFlag(dismissKey) || '0', 10);
    return !!t && Date.now() - t < 7 * 24 * 60 * 60 * 1000;
  }

  function steps() {
    if (isIOS && inApp) return [
      'الرابط مفتوح جوه تيليجرام أو واتساب، والتثبيت مش بيشتغل من جواه.',
      'دوس ⋮ أو ⋯ فوق، واختار «فتح في سفاري» (Open in Safari).',
      'من سفاري: دوس زر المشاركة ⬆️ اللي تحت في النص، وبعدين «إضافة إلى الشاشة الرئيسية».'
    ];
    if (isIOS) return [
      'افتح StudyFlow من سفاري (مش من جوه تيليجرام أو واتساب).',
      'دوس زر المشاركة ⬆️ اللي تحت في النص.',
      'اختار «إضافة إلى الشاشة الرئيسية» (Add to Home Screen)، وبعدين «إضافة».'
    ];
    if (isAndroid && inApp) return [
      'الرابط مفتوح جوه تيليجرام أو واتساب، والتثبيت مش بيشتغل من جواه.',
      'دوس ⋮ فوق يمين، واختار «فتح في المتصفح» (Open in browser).',
      'في كروم: دوس ⋮ تاني، واختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».'
    ];
    if (isAndroid) return [
      'من كروم: دوس ⋮ فوق يمين.',
      'اختار «تثبيت التطبيق» (Install app)، أو «إضافة إلى الشاشة الرئيسية».',
      'لو الزرار مش موجود: افتح الرابط من كروم نفسه مش من جوه تطبيق تاني.'
    ];
    return [
      'من كروم أو إيدج: دوس أيقونة التثبيت في شريط العنوان (شكل شاشة صغيرة).',
      'أو من القائمة ⋮ اختار «تثبيت StudyFlow» / «تثبيت التطبيق».'
    ];
  }

  function el(tag, css, text) {
    var n = document.createElement(tag);
    if (css) n.style.cssText = css;
    if (text != null) n.textContent = text;
    return n;
  }

  function removeSheet() {
    if (sheet && sheet.parentNode) sheet.parentNode.removeChild(sheet);
    sheet = null;
  }

  function copyLink(label) {
    var url = location.origin + location.pathname;
    function done(ok) {
      label.textContent = ok ? 'اتنسخ ✅' : 'انسخ الرابط من شريط العنوان';
      setTimeout(function () { label.textContent = 'نسخ الرابط'; }, 2500);
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () { done(true); }, function () { done(false); });
        return;
      }
    } catch (e) {}
    done(false);
  }

  function openSheet() {
    if (sheet) return;
    sheet = el('div', [
      'position:fixed', 'inset:0', 'z-index:100003',
      'background:rgba(3,7,18,.62)', 'display:flex', 'align-items:flex-end',
      'justify-content:center', 'padding:0', 'font-family:Cairo,Tahoma,sans-serif',
      'direction:rtl'
    ].join(';'));
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');
    sheet.setAttribute('aria-label', 'طريقة تثبيت StudyFlow');

    var card = el('div', [
      'width:100%', 'max-width:520px', 'background:#111827', 'color:#e5e7eb',
      'border-radius:18px 18px 0 0', 'padding:20px 20px 26px',
      'padding-bottom:calc(26px + env(safe-area-inset-bottom,0px))',
      'box-shadow:0 -8px 30px rgba(0,0,0,.45)', 'box-sizing:border-box',
      'max-height:88vh', 'overflow-y:auto', '-webkit-overflow-scrolling:touch'
    ].join(';'));

    var head = el('div', 'display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px');
    head.appendChild(el('div', 'font-size:17px;font-weight:800;color:#fff', 'ثبّت StudyFlow على جهازك'));
    var close = el('button', 'background:transparent;border:0;color:#9ca3af;font-size:20px;cursor:pointer;padding:4px 8px;line-height:1', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'إغلاق');
    close.onclick = removeSheet;
    head.appendChild(close);
    card.appendChild(head);

    card.appendChild(el('p', 'margin:0 0 14px;font-size:13px;color:#9ca3af;line-height:1.7',
      'التثبيت بيحط أيقونة على شاشتك، والتطبيق يفتح لوحده وبيشتغل أوفلاين. بياناتك بتفضل زي ما هي.'));

    var list = el('ol', 'margin:0 0 18px;padding-inline-start:20px;font-size:14.5px;line-height:1.9;color:#e5e7eb');
    steps().forEach(function (s) {
      var li = el('li', 'margin-bottom:6px', s);
      list.appendChild(li);
    });
    card.appendChild(list);

    var row = el('div', 'display:flex;gap:10px;flex-wrap:wrap');
    var copy = el('button', 'flex:1 1 auto;background:#6485f4;color:#fff;border:0;border-radius:12px;padding:12px 16px;font-family:Cairo,Tahoma,sans-serif;font-size:14px;font-weight:800;cursor:pointer', 'نسخ الرابط');
    copy.type = 'button';
    copy.onclick = function () { copyLink(copy); };
    row.appendChild(copy);

    if (isAndroid && inApp) {
      var open = el('button', 'flex:1 1 auto;background:#1f2937;color:#e5e7eb;border:1px solid #374151;border-radius:12px;padding:12px 16px;font-family:Cairo,Tahoma,sans-serif;font-size:14px;font-weight:800;cursor:pointer', 'افتح في كروم');
      open.type = 'button';
      open.onclick = function () {
        location.href = 'intent://' + location.host + location.pathname +
          '#Intent;scheme=' + location.protocol.replace(':', '') + ';package=com.android.chrome;end';
      };
      row.appendChild(open);
    }
    card.appendChild(row);

    sheet.appendChild(card);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) removeSheet(); });
    document.body.appendChild(sheet);
  }

  function hideButton() {
    if (btn && btn.parentNode) btn.parentNode.removeChild(btn);
    btn = null;
  }

  function showButton() {
    if (btn || dismissedRecently() || !document.body) return;
    var wrap = el('div', [
      'position:fixed', 'bottom:18px', 'left:18px', 'z-index:99999',
      'display:flex', 'align-items:center', 'gap:6px', 'direction:rtl',
      'font-family:Cairo,Tahoma,sans-serif'
    ].join(';'));
    wrap.id = 'sfInstallWrap';

    var b = el('button', [
      'background:#6485f4', 'color:#fff', 'border:0', 'border-radius:14px',
      'padding:11px 18px', 'font-family:Cairo,Tahoma,sans-serif',
      'font-size:15px', 'font-weight:700', 'cursor:pointer',
      'box-shadow:0 6px 18px rgba(0,0,0,.35)'
    ].join(';'), '⬇ ثبّت التطبيق');
    b.id = 'sfInstallBtn';
    b.type = 'button';
    b.setAttribute('aria-label', 'تثبيت تطبيق StudyFlow على الجهاز');
    b.onclick = function () {
      if (deferred) {
        try {
          deferred.prompt();
          deferred.userChoice.then(function (r) {
            if (r && r.outcome === 'accepted') { writeFlag(installedKey, '1'); hideButton(); }
            deferred = null;
          }, function () { deferred = null; });
          return;
        } catch (e) { deferred = null; }
      }
      openSheet();
    };

    var x = el('button', [
      'background:rgba(17,24,39,.9)', 'color:#9ca3af', 'border:1px solid #374151',
      'border-radius:50%', 'width:28px', 'height:28px', 'line-height:1',
      'font-size:13px', 'cursor:pointer', 'padding:0'
    ].join(';'), '✕');
    x.type = 'button';
    x.setAttribute('aria-label', 'إخفاء زرار التثبيت');
    x.onclick = function () { writeFlag(dismissKey, String(Date.now())); hideButton(); };

    wrap.appendChild(b);
    wrap.appendChild(x);
    document.body.appendChild(wrap);
    btn = wrap;
  }

  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    deferred = e;
    showButton();
  });

  window.addEventListener('appinstalled', function () {
    writeFlag(installedKey, '1');
    hideButton();
    removeSheet();
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(showButton, 1200); });
  } else {
    setTimeout(showButton, 1200);
  }
})();

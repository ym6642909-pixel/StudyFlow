/* sf-theme.js — يشغّل طبقة الستايل الجديدة (sf-theme.css).
   ليه محتاجين سكربت؟ الباندل بيحقن ألوان الثيم (SF_ACC) في <style id="sf-theme-css">
   آخر الـ head وقت التشغيل، فأي لينك ستايل ثابت بيسبقه ومش بيقدر يغلب ألوانه.
   السكربت ده بينقل لينك sf-theme.css لآخر الـ head بعد ما الباندل يشتغل، فالألوان
   الجديدة تكسب من غير !important. كمان بيخلي الوضع الداكن هو الافتراضي أول مرة. */
(function () {
  'use strict';
  try {
    if (!localStorage.getItem('sf_theme')) localStorage.setItem('sf_theme', 'dark');
    if (localStorage.getItem('sf_theme') === 'dark') {
      document.documentElement.setAttribute('data-sf-theme', 'dark');
    }
  } catch (e) { /* التخزين مقفول: نكمل بالوضع اللي التطبيق اختاره */ }

  function toEnd() {
    var link = document.querySelector('link[rel="stylesheet"][href*="sf-theme.css"]');
    if (link && link !== document.head.lastElementChild) document.head.appendChild(link);
  }
  toEnd();
  document.addEventListener('DOMContentLoaded', toEnd);
  window.addEventListener('load', toEnd);
  /* لو التطبيق حقن ستايله بعدينا لأي سبب */
  setTimeout(toEnd, 300);
})();

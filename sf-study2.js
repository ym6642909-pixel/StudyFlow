/* StudyFlow — إظهار بيانات البطاقات والأسئلة اللي المستخدم طلبها.
   1) نوع البطاقة (تعريف/قانون/وحدة/قاعدة/مثال) ورقم صفحتها بيظهروا على البطاقة.
   2) في مراجعة الاختبار: مستوى السؤال ورقم صفحته وشرح الإجابة بيظهروا تحت السؤال.
   الباندل بينده sfCardType و sfQuizMeta، والـ CSS هنا. */
(function () {
  "use strict";
  if (window.__sfStudy2Ready) return;
  window.__sfStudy2Ready = true;

  var TYPES = {
    definition: "تعريف",
    law: "قانون",
    unit: "وحدة",
    rule: "قاعدة",
    example: "مثال",
    note: "ملاحظة",
    warning: "تنبيه"
  };

  function sfCardType(t) {
    var k = String(t || "").trim().toLowerCase();
    return TYPES[k] || (k ? String(t).trim() : "");
  }
  window.sfCardType = sfCardType;

  function sfQuizMeta(q) {
    if (!q) return "";
    var bits = [];
    if (q.level != null && q.level !== "") bits.push("مستوى " + q.level);
    if (q.page != null && q.page !== "") bits.push("ص " + q.page);
    var head = bits.join(" · ");
    var ex = String(q.explain || "").trim();
    if (head && ex) return head + " — " + ex;
    return head || ex;
  }
  window.sfQuizMeta = sfQuizMeta;

  var CSS = "" +
    ".sf-card-meta{display:inline-flex;align-items:center;gap:6px;margin-top:8px;padding:3px 9px;border-radius:999px;" +
    "background:rgba(110,98,213,.16);color:#a5b4fc;font:700 11px/1.6 Cairo,Tahoma,sans-serif}" +
    ".sf-q-meta{display:block;margin-top:6px;color:#c7d2fe;font-size:12px;line-height:1.8}";

  function ensureCss() {
    if (document.getElementById("sf-study2-css")) return;
    var st = document.createElement("style");
    st.id = "sf-study2-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensureCss);
  else ensureCss();
})();

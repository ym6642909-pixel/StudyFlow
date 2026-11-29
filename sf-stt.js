/* StudyFlow speech-to-text: Whisper (OpenAI, MIT, model weights Apache-2.0) running in the browser
   through Transformers.js (Hugging Face, Apache-2.0). Nothing is uploaded: audio stays on the device.
   The model downloads once from huggingface.co and is cached by the browser. No API key, no paid service. */
(function () {
  'use strict';
  var LIB = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';
  var MODELS = {
    base: { id: 'onnx-community/whisper-base', label: 'سريع (Whisper base) · حوالي 80 ميجا', mb: 80 },
    small: { id: 'onnx-community/whisper-small', label: 'دقيق (Whisper small) · حوالي 250 ميجا', mb: 250 }
  };
  var LANGS = [['arabic', 'عربي'], ['english', 'English'], ['chinese', '中文'], ['', 'اكتشاف تلقائي']];
  var worker = null, loadedModel = null, busy = false;

  function el(tag, attrs, html) {
    var e = document.createElement(tag);
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  var WORKER_SRC =
    "import { pipeline, env } from '" + LIB + "';\n" +
    "env.allowLocalModels = false;\n" +
    "let asr = null, name = null;\n" +
    "self.onmessage = async (e) => {\n" +
    "  const m = e.data;\n" +
    "  try {\n" +
    "    if (m.type === 'load') {\n" +
    "      if (!asr || name !== m.model) {\n" +
    "        asr = await pipeline('automatic-speech-recognition', m.model, { device: 'wasm', dtype: 'q8',\n" +
    "          progress_callback: (p) => self.postMessage({ type: 'progress', p }) });\n" +
    "        name = m.model;\n" +
    "      }\n" +
    "      self.postMessage({ type: 'ready' });\n" +
    "    } else if (m.type === 'run') {\n" +
    "      const opts = { task: 'transcribe', chunk_length_s: 30, stride_length_s: 5, return_timestamps: true };\n" +
    "      if (m.language) opts.language = m.language;\n" +
    "      const out = await asr(m.audio, opts);\n" +
    "      self.postMessage({ type: 'done', out });\n" +
    "    }\n" +
    "  } catch (err) { self.postMessage({ type: 'error', message: String(err && err.message || err) }); }\n" +
    "};\n";

  function getWorker() {
    if (worker) return worker;
    var url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
    worker = new Worker(url, { type: 'module' });
    return worker;
  }
  function killWorker() { if (worker) { worker.terminate(); worker = null; loadedModel = null; } }

  var style = el('style', null,
    '.sfstt-bg{position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:100000;display:flex;align-items:center;justify-content:center;padding:14px;direction:rtl;font-family:Cairo,sans-serif}' +
    '.sfstt{background:#fff;color:#111827;border-radius:18px;max-width:560px;width:100%;max-height:90vh;overflow:auto;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.3)}' +
    '.sfstt h3{margin:0 0 6px;font-size:18px}.sfstt label{display:block;margin:12px 0 4px;font-size:13.5px;font-weight:600}' +
    '.sfstt select,.sfstt input[type=file]{width:100%;padding:10px;border:1px solid #d1d5db;border-radius:10px;font:inherit;box-sizing:border-box;background:#fff;color:#111827}' +
    '.sfstt textarea{width:100%;min-height:200px;padding:10px;border:1px solid #d1d5db;border-radius:10px;font:15px/1.9 Cairo,sans-serif;box-sizing:border-box;direction:auto;color:#111827;background:#fff}' +
    '.sfstt .row{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}' +
    '.sfstt .b{border:0;border-radius:10px;padding:11px 16px;font:600 14px Cairo,sans-serif;cursor:pointer;background:#6485f4;color:#fff;min-height:44px}' +
    '.sfstt .b.sec{background:#e5e7eb;color:#111827}.sfstt .b[disabled]{opacity:.5}' +
    '.sfstt .note{font-size:12.5px;line-height:1.8;color:#6b7280;margin:6px 0}' +
    '.sfstt .bar{height:8px;background:#e5e7eb;border-radius:6px;overflow:hidden;margin-top:10px}.sfstt .bar i{display:block;height:100%;width:0;background:#6485f4;transition:width .2s}' +
    '.sfstt .st{margin-top:8px;font-size:13.5px;line-height:1.8}.sfstt .st.err{color:#b91c1c}');
  document.head.appendChild(style);

  function fmtT(s) { s = Math.max(0, Math.round(s || 0)); return ('0' + Math.floor(s / 60)).slice(-2) + ':' + ('0' + (s % 60)).slice(-2); }

  function decodeAudio(file) {
    return file.arrayBuffer().then(function (buf) {
      var AC = window.AudioContext || window.webkitAudioContext;
      var ctx = new AC({ sampleRate: 16000 });
      return new Promise(function (res, rej) { ctx.decodeAudioData(buf, res, rej); }).then(function (ab) {
        var n = ab.length, out = new Float32Array(n), ch = ab.numberOfChannels;
        for (var c = 0; c < ch; c++) { var d = ab.getChannelData(c); for (var i = 0; i < n; i++) out[i] += d[i] / ch; }
        try { ctx.close(); } catch (e) {}
        return out;
      });
    });
  }

  function openStt() {
    var bg = el('div', { class: 'sfstt-bg' });
    var m = el('div', { class: 'sfstt' });
    m.innerHTML =
      '<h3>🎙 تفريغ صوتي لنص</h3>' +
      '<div class="note">بيشتغل جوه جهازك بموديل Whisper المفتوح. الصوت مبيتبعتش لأي مكان، ومفيش اشتراك ولا مفتاح.</div>' +
      '<label>ملف صوت أو فيديو</label><input type="file" id="sfstt-file" accept="audio/*,video/*">' +
      '<label>اللغة</label><select id="sfstt-lang">' + LANGS.map(function (l) { return '<option value="' + l[0] + '">' + l[1] + '</option>'; }).join('') + '</select>' +
      '<label>الموديل</label><select id="sfstt-model">' + Object.keys(MODELS).map(function (k) { return '<option value="' + k + '">' + MODELS[k].label + '</option>'; }).join('') + '</select>' +
      '<div class="note">أول مرة بينزّل الموديل (مرة واحدة وبعدها بيتخزن). الأفضل واي فاي. العربي مع «دقيق» أحسن بكتير من «سريع»، بس أبطأ. على الموبايل التفريغ ممكن ياخد وقت أطول من مدة الصوت نفسها. مفيش تشكيل، وممكن يغلط في الأسماء والمصطلحات والعامية الثقيلة، فراجع النص.</div>' +
      '<div class="row"><button class="b" id="sfstt-go">ابدأ التفريغ</button><button class="b sec" id="sfstt-close">إغلاق</button></div>' +
      '<div class="bar" id="sfstt-bar" style="display:none"><i></i></div><div class="st" id="sfstt-st"></div>' +
      '<div id="sfstt-res" style="display:none"><label>النص</label><textarea id="sfstt-txt"></textarea>' +
      '<div class="row"><button class="b" id="sfstt-copy">نسخ</button><button class="b sec" id="sfstt-dl">تنزيل .txt</button><button class="b sec" id="sfstt-dlt">مع التوقيت</button></div></div>';
    bg.appendChild(m); document.body.appendChild(bg);
    var $ = function (id) { return m.querySelector('#' + id); };
    var st = $('sfstt-st'), bar = $('sfstt-bar'), fill = bar.firstChild, chunks = [];
    function say(t, err) { st.className = 'st' + (err ? ' err' : ''); st.textContent = t; }
    function bye() { if (busy && !confirm('التفريغ شغال. تقفل وتلغيه؟')) return; if (busy) { killWorker(); busy = false; } bg.remove(); }
    $('sfstt-close').onclick = bye;
    bg.addEventListener('click', function (e) { if (e.target === bg) bye(); });
    function download(name, text) {
      var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/plain;charset=utf-8' }));
      a.download = name; document.body.appendChild(a); a.click(); a.remove();
    }
    $('sfstt-copy').onclick = function () { var t = $('sfstt-txt'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } say('اتنسخ ✅'); };
    $('sfstt-dl').onclick = function () { download('transcript.txt', $('sfstt-txt').value); };
    $('sfstt-dlt').onclick = function () { download('transcript-timed.txt', chunks.map(function (c) { return '[' + fmtT(c.timestamp && c.timestamp[0]) + '] ' + c.text.trim(); }).join('\n')); };

    $('sfstt-go').onclick = function () {
      var f = $('sfstt-file').files[0];
      if (!f) { say('اختار ملف الأول.', true); return; }
      if (busy) return;
      var mk = $('sfstt-model').value, model = MODELS[mk], lang = $('sfstt-lang').value;
      busy = true; $('sfstt-go').disabled = true; $('sfstt-res').style.display = 'none';
      bar.style.display = 'block'; fill.style.width = '2%';
      say('بقرا الملف...');
      decodeAudio(f).then(function (audio) {
        var mins = audio.length / 16000 / 60;
        if (mins > 90) throw new Error('الملف أطول من 90 دقيقة. قسّمه لأجزاء أصغر.');
        var w = getWorker(), files = {}, t0 = 0;
        return new Promise(function (resolve, reject) {
          w.onerror = function (e) { reject(new Error('تعذر تشغيل المحرك. تأكد من الاتصال وجرّب تاني.')); };
          w.onmessage = function (ev) {
            var d = ev.data;
            if (d.type === 'progress') {
              var p = d.p || {};
              if (p.status === 'progress' && p.file) { files[p.file] = [p.loaded || 0, p.total || 0]; var L = 0, T = 0; for (var k in files) { L += files[k][0]; T += files[k][1]; } if (T) { fill.style.width = Math.max(2, Math.min(60, L / T * 60)) + '%'; say('بنزّل الموديل: ' + Math.round(L / 1048576) + ' من ' + Math.round(T / 1048576) + ' ميجا'); } }
              else if (p.status === 'ready') say('بجهّز الموديل...');
            } else if (d.type === 'ready') {
              say('بفرّغ ' + Math.round(mins * 10) / 10 + ' دقيقة صوت... ممكن ياخد وقت، سيب الصفحة مفتوحة.'); fill.style.width = '65%'; t0 = Date.now();
              w.postMessage({ type: 'run', audio: audio, language: lang }, [audio.buffer]);
            } else if (d.type === 'done') resolve({ out: d.out, sec: (Date.now() - t0) / 1000, mins: mins });
            else if (d.type === 'error') reject(new Error(d.message));
          };
          w.postMessage({ type: 'load', model: model.id });
        });
      }).then(function (r) {
        chunks = (r.out && r.out.chunks) || [];
        var text = ((r.out && r.out.text) || '').trim();
        $('sfstt-txt').value = text; $('sfstt-res').style.display = 'block';
        fill.style.width = '100%';
        say(text ? 'خلص ✅ (' + Math.round(r.sec) + ' ثانية لـ ' + Math.round(r.mins * 10) / 10 + ' دقيقة صوت). راجع النص قبل ما تعتمد عليه.' : 'مفيش كلام اتعرف عليه في الملف.', !text);
      }).catch(function (e) {
        killWorker();
        say('حصلت مشكلة: ' + (e && e.message || e), true);
      }).then(function () { busy = false; $('sfstt-go').disabled = false; });
    };
  }
  window.sfOpenStt = openStt;

  function pageName() { var b = document.querySelector('.breadcrumb b'); return b ? b.textContent.trim() : ''; }
  function inject() {
    var content = document.querySelector('.content');
    if (!content || pageName() !== 'مكتبة الملفات' || document.getElementById('sf-stt-box')) return;
    var box = el('div', { id: 'sf-stt-box', class: 'panel', style: 'margin:12px 0;padding:14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap' },
      '<div style="flex:1;min-width:200px"><b>🎙 تفريغ صوتي لنص</b><div class="muted" style="font-size:13px;margin-top:2px">حوّل تسجيل محاضرة لنص (عربي، إنجليزي، صيني) جوه جهازك ومجانًا.</div></div>');
    var btn = el('button', { type: 'button', class: 'primary-btn' }, 'افتح التفريغ');
    btn.onclick = openStt; box.appendChild(btn);
    var pdf = document.getElementById('sf-pdftools');
    if (pdf && pdf.parentNode) pdf.parentNode.insertBefore(box, pdf.nextSibling);
    else { var wr = content.querySelector('.welcome-row'); if (wr && wr.nextSibling) content.insertBefore(box, wr.nextSibling); else content.appendChild(box); }
  }
  var pending = false;
  var mo = new MutationObserver(function () { if (pending) return; pending = true; setTimeout(function () { pending = false; try { inject(); } catch (e) {} }, 250); });
  function boot() { mo.observe(document.body, { childList: true, subtree: true }); inject(); }
  if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
})();

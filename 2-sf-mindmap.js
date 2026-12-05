/* StudyFlow mind maps.
   Horizontal (left/right) layout: Mind Elixir 6.0.3 (MIT) - https://github.com/SSShooter/mind-elixir-core
   Radial layout: own SVG renderer, same data.
   Data is the app's own sf_maps shape {id,text,children[]}; nothing is converted on disk. */
(function () {
  'use strict';
  var CDN = 'https://cdn.jsdelivr.net/npm/';
  var ME_VER = 'mind-elixir@6.0.3/dist/';
  var meP = null;
  function loadME() {
    if (!meP) {
      if (!document.getElementById('sfm-me-css')) {
        if (window.SF_ME_CSS) {
          var st = document.createElement('style'); st.id = 'sfm-me-css'; st.textContent = window.SF_ME_CSS; document.head.appendChild(st);
        } else {
          var l = document.createElement('link');
          l.id = 'sfm-me-css'; l.rel = 'stylesheet'; l.href = CDN + ME_VER + 'MindElixir.css';
          l.integrity = 'sha384-ZlsIHYFLJp9HPIsMRkUS/QnQnjadJHJtdDdDbTZRoMFJxhylWJFQ6I80KPmjif7V'; l.crossOrigin = 'anonymous';
          document.head.appendChild(l);
        }
      }
      if (window.SF_ME_SRC) {
        var url = URL.createObjectURL(new Blob([window.SF_ME_SRC], { type: 'text/javascript' }));
        meP = import(url);
      } else {
        meP = import(CDN + ME_VER + 'MindElixir.js');
      }
      meP.catch(function () { meP = null; });
    }
    return meP;
  }
  var uid = function () { return 'n' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); };
  var PAL = ['#6485f4', '#e5484d', '#30a46c', '#f5a524', '#8e4ec6', '#0fb5ba', '#e93d82', '#7c8a3a'];
  var NEW_TXT = 'فكرة جديدة';

  function injectCss() {
    if (document.getElementById('sfm-css')) return;
    var s = document.createElement('style');
    s.id = 'sfm-css';
    s.textContent = [
      '.sfm{display:flex;flex-direction:column;gap:10px}',
      '.sfm-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.sfm-bar input{flex:1 1 180px;min-width:0}',
      '.sfm-seg{display:inline-flex;border:1px solid #d5dbe8;border-radius:12px;overflow:hidden}',
      '.sfm-seg button{border:0;background:#fff;padding:8px 14px;font-family:inherit;font-weight:700;font-size:13px;line-height:1.2;cursor:pointer;color:#475069}',
      '.sfm-seg button.on{background:#6485f4;color:#fff}',
      '.sfm-stage{position:relative;height:min(72vh,720px);min-height:380px;border:1px solid #e3e8f3;border-radius:16px;background:#fafbff;overflow:hidden;direction:ltr}',
      '.sfm.sfm-fs{position:fixed;inset:0;z-index:99990;background:#fff;padding:10px;margin:0}',
      '.sfm.sfm-fs .sfm-stage{flex:1;height:auto;min-height:0}',
      '.sfm-me,.sfm-rad{position:absolute!important;inset:0}',
      '.sfm-me .map-container{position:absolute!important;inset:0;height:100%!important;width:100%!important;overflow:hidden}',
      '.sfm-me .me-tpc,.sfm-me .me-root .me-tpc{font-family:Cairo,system-ui,sans-serif;unicode-bidi:plaintext}',
      '.sfm-ctl{position:absolute;right:10px;bottom:10px;display:flex;flex-direction:column;gap:6px;z-index:5}',
      '.sfm-ctl button{width:38px;height:38px;border-radius:12px;border:1px solid #d5dbe8;background:#fff;font-size:18px;cursor:pointer;box-shadow:0 2px 8px #0001}',
      '.sfm-hint{position:absolute;left:50%;transform:translateX(-50%);top:8px;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis;font-size:12px;color:#7b86a1;background:#ffffffcc;padding:4px 8px;border-radius:8px;z-index:4;pointer-events:none;direction:rtl}',
      '.sfr-view{position:absolute;inset:0;overflow:hidden;touch-action:none;cursor:grab}',
      '.sfr-view.drag{cursor:grabbing}',
      '.sfr-world{position:absolute;left:0;top:0;transform-origin:0 0}',
      '.sfr-lines{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}',
      '.sfr-node{position:absolute;width:max-content;max-width:170px;padding:6px 12px;border-radius:999px;border:2px solid #6485f4;background:#fff;color:#1c2333;font:600 13px/1.35 Cairo,system-ui,sans-serif;text-align:center;white-space:normal;word-break:break-word;unicode-bidi:plaintext;cursor:pointer;box-sizing:border-box;user-select:none;-webkit-user-select:none}',
      '.sfr-node.root{width:max-content;max-width:200px;font-size:16px;font-weight:800;color:#fff;background:#3b4cca;border-color:#3b4cca;padding:12px 18px}',
      '.sfr-node.sel{box-shadow:0 0 0 3px #f5a52499}',
      '.sfr-node[contenteditable=true]{cursor:text;user-select:text;-webkit-user-select:text;outline:none}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- tree helpers (app shape) ---------- */
  function find(n, id) { if (n.id === id) return n; for (var i = 0; i < n.children.length; i++) { var r = find(n.children[i], id); if (r) return r; } return null; }
  function removeId(n, id) { n.children = n.children.filter(function (c) { return c.id !== id; }); n.children.forEach(function (c) { removeId(c, id); }); }
  function clone(n) { return { id: n.id, text: n.text, children: (n.children || []).map(clone) }; }
  function norm(n) { return { id: n.id || uid(), text: String(n.text == null ? '' : n.text), children: (n.children || []).map(norm) }; }
  function toME(n) { return { id: n.id, topic: n.text, children: n.children.map(toME) }; }
  function fromME(n) { return { id: n.id, text: String(n.topic == null ? '' : n.topic).replace(/<[^>]*>/g, ''), children: (n.children || []).map(fromME) }; }
  function md(n, d) { var s = new Array(d + 1).join('  ') + '- ' + n.text.replace(/\n/g, ' ') + '\n'; n.children.forEach(function (c) { s += md(c, d + 1); }); return s; }
  function leaves(n) { return n.children.length ? n.children.reduce(function (a, c) { return a + leaves(c); }, 0) : 1; }
  function depth(n) { return n.children.length ? 1 + Math.max.apply(null, n.children.map(depth)) : 0; }

  /* ---------- radial renderer ---------- */
  function Radial(host, cb) {
    var view = document.createElement('div'); view.className = 'sfr-view';
    var world = document.createElement('div'); world.className = 'sfr-world';
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'sfr-lines');
    world.appendChild(svg); view.appendChild(world); host.appendChild(view);
    var tx = 0, ty = 0, sc = 1, extent = 300, tree = null, selId = null, nodes = {};
    function apply() { world.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + sc + ')'; }
    function clampS(v) { return Math.max(0.15, Math.min(2.5, v)); }
    function zoomAt(f, cx, cy) {
      var ns = clampS(sc * f); f = ns / sc;
      tx = cx - (cx - tx) * f; ty = cy - (cy - ty) * f; sc = ns; apply();
    }
    function fit() {
      var w = view.clientWidth || 360, h = view.clientHeight || 400;
      sc = clampS(Math.min(w, h) / (2 * extent + 20)); tx = w / 2; ty = h / 2; apply();
    }
    function render(t, sel) {
      tree = t; selId = sel;
      while (world.childNodes.length > 1) world.removeChild(world.lastChild);
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      nodes = {};
      var L = leaves(tree), D = Math.max(1, depth(tree));
      var rOut = (L * 52) / (2 * Math.PI);
      var step = Math.max(215, rOut / D);
      var pos = [];
      var TAU = Math.PI * 2;
      (function walk(n, d, a0, a1, bi, par) {
        var th = (a0 + a1) / 2;
        var rec = { n: n, d: d, th: th, r: d * step, bi: bi, par: par, el: null, w: 0 };
        pos.push(rec);
        var tot = n.children.reduce(function (a, c) { return a + leaves(c); }, 0) || 1, cur = a0;
        n.children.forEach(function (c, i) {
          var span = (a1 - a0) * leaves(c) / tot;
          walk(c, d + 1, cur, cur + span, d === 0 ? i : bi, rec);
          cur += span;
        });
      })(tree, 0, -Math.PI / 2, -Math.PI / 2 + TAU, 0, null);
      extent = D * step + 120;
      pos.forEach(function (p) {
        var el = document.createElement('div');
        el.className = 'sfr-node' + (p.d === 0 ? ' root' : '') + (p.n.id === selId ? ' sel' : '');
        el.textContent = p.n.text || ' ';
        el.dataset.id = p.n.id;
        if (p.d > 0) el.style.borderColor = PAL[p.bi % PAL.length];
        var x = p.r * Math.cos(p.th), y = p.r * Math.sin(p.th);
        el.style.left = x + 'px'; el.style.top = y + 'px';
        world.appendChild(el);
        p.el = el; p.w = el.offsetWidth;
        var deg = p.th * 180 / Math.PI;
        if (p.d > 0) { if (Math.cos(p.th) < -0.0001) deg += 180; }
        else deg = 0;
        el.style.transform = 'translate(-50%,-50%) rotate(' + deg + 'deg)';
        nodes[p.n.id] = el;
      });
      pos.forEach(function (p) {
        if (!p.par) return;
        var pr = p.par.d === 0 ? Math.max(40, p.par.w / 2) : p.par.r + p.par.w / 2;
        var cr = p.r - p.w / 2;
        var mid = (pr + cr) / 2;
        function P(r, th) { return (r * Math.cos(th)).toFixed(1) + ' ' + (r * Math.sin(th)).toFixed(1); }
        var path = document.createElementNS(NS, 'path');
        path.setAttribute('d', 'M ' + P(pr, p.par.th) + ' C ' + P(mid, p.par.th) + ', ' + P(mid, p.th) + ', ' + P(cr, p.th));
        path.setAttribute('fill', 'none');
        path.setAttribute('stroke', PAL[p.bi % PAL.length]);
        path.setAttribute('stroke-width', p.d === 1 ? '3' : '2');
        path.setAttribute('stroke-linecap', 'round');
        svg.appendChild(path);
      });
    }
    /* pointer handling: drag = pan, two pointers = pinch, tap = select */
    var ptrs = {}, startD = 0, startS = 1, moved = false, downT = 0, downX = 0, downY = 0, lastTap = 0, lastId = null;
    view.addEventListener('pointerdown', function (e) {
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
      downX = e.clientX; downY = e.clientY; moved = false; downT = Date.now();
      var ks = Object.keys(ptrs);
      if (ks.length === 2) { var a = ptrs[ks[0]], b = ptrs[ks[1]]; startD = Math.hypot(a.x - b.x, a.y - b.y); startS = sc; moved = true; }
      try { view.setPointerCapture(e.pointerId); } catch (x) {}
      view.classList.add('drag');
    });
    view.addEventListener('pointermove', function (e) {
      var p = ptrs[e.pointerId]; if (!p) return;
      var ks = Object.keys(ptrs);
      if (ks.length === 2) {
        ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
        var a = ptrs[ks[0]], b = ptrs[ks[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
        var r = view.getBoundingClientRect();
        zoomAt(clampS(startS * d / startD) / sc, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        return;
      }
      var dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 5) moved = true;
      if (moved) { tx += dx; ty += dy; apply(); }
      ptrs[e.pointerId] = { x: e.clientX, y: e.clientY };
    });
    function up(e) {
      var had = ptrs[e.pointerId]; delete ptrs[e.pointerId];
      if (!Object.keys(ptrs).length) view.classList.remove('drag');
      if (had && !moved && Date.now() - downT < 500 && e.type === 'pointerup') {
        var t = e.target.closest ? e.target.closest('.sfr-node') : null;
        if (t && t.contentEditable !== 'true') {
          var id = t.dataset.id, now = Date.now();
          if (lastId === id && now - lastTap < 400) { cb.edit(id, t); lastTap = 0; } else cb.select(id);
          lastTap = now; lastId = id;
        }
      }
    }
    view.addEventListener('pointerup', up);
    view.addEventListener('pointercancel', up);
    view.addEventListener('wheel', function (e) {
      e.preventDefault();
      var r = view.getBoundingClientRect();
      zoomAt(e.deltaY < 0 ? 1.1 : 0.9, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    return {
      render: render, fit: fit,
      zoom: function (f) { zoomAt(f, view.clientWidth / 2, view.clientHeight / 2); },
      el: view, nodeEl: function (id) { return nodes[id]; },
      destroy: function () { view.remove(); }
    };
  }

  /* ---------- mount ---------- */
  function mount(host, opts) {
    injectCss();
    var layout = 'side';
    try { layout = localStorage.getItem('sf_map_layout') === 'radial' ? 'radial' : 'side'; } catch (e) {}
    var tree = norm(opts.root);
    var dirty = false, selId = tree.id, timer = null, destroyed = false, me = null, MEmod = null, rad = null, fs = false;
    var root = document.createElement('div'); root.className = 'sfm';
    var bar = document.createElement('div'); bar.className = 'panel map-toolbar sfm-bar';
    var inp = document.createElement('input'); inp.placeholder = 'نص العقدة المحددة';
    function btn(txt, cls) { var b = document.createElement('button'); b.className = cls || 'text-btn'; b.textContent = txt; b.type = 'button'; return b; }
    var bSave = btn('حفظ النص'), bAdd = btn('+ فرع جديد'), bDel = btn('حذف العقدة', 'text-btn danger'), bMd = btn('تصدير نصّي');
    var seg = document.createElement('div'); seg.className = 'sfm-seg';
    var bSide = btn('أفقي', ''), bRad = btn('دائري', '');
    seg.appendChild(bSide); seg.appendChild(bRad);
    [inp, bSave, bAdd, bDel, seg, bMd].forEach(function (x) { bar.appendChild(x); });
    var stage = document.createElement('div'); stage.className = 'sfm-stage';
    var meHost = document.createElement('div'); meHost.className = 'sfm-me';
    var radHost = document.createElement('div'); radHost.className = 'sfm-rad';
    var ctl = document.createElement('div'); ctl.className = 'sfm-ctl';
    var cFs = btn('⛶', ''), cIn = btn('+', ''), cOut = btn('−', ''), cFit = btn('⤢', '');
    cFs.setAttribute('aria-label', 'ملء الشاشة'); cIn.setAttribute('aria-label', 'تكبير'); cOut.setAttribute('aria-label', 'تصغير'); cFit.setAttribute('aria-label', 'ملاءمة الشاشة');
    [cFs, cIn, cOut, cFit].forEach(function (x) { ctl.appendChild(x); });
    var hint = document.createElement('div'); hint.className = 'sfm-hint';
    stage.appendChild(meHost); stage.appendChild(radHost); stage.appendChild(ctl); stage.appendChild(hint);
    root.appendChild(bar); root.appendChild(stage); host.appendChild(root);

    function emit() {
      clearTimeout(timer); dirty = true;
      timer = setTimeout(function () { if (!destroyed) { dirty = false; opts.onChange(clone(tree)); } }, 250);
    }
    function syncFromME() {
      if (!me) return;
      try { tree = norm(fromME(me.getData().nodeData)); } catch (e) { return; }
      emit();
    }
    function setSel(id) {
      selId = id; var n = find(tree, id);
      inp.value = n ? n.text : '';
      bDel.disabled = !n || id === tree.id;
      bSave.disabled = bAdd.disabled = !n;
    }
    function refreshRad() { rad.render(tree, selId); }
    function showLayout(first) {
      bSide.className = layout === 'side' ? 'on' : ''; bRad.className = layout === 'radial' ? 'on' : '';
      meHost.style.display = layout === 'side' ? 'block' : 'none';
      radHost.style.display = layout === 'radial' ? 'block' : 'none';
      hint.textContent = layout === 'side' ? 'اضغط مرتين على عقدة لتعديلها · اسحب لتحريك الخريطة' : 'اضغط عقدة لتحديدها · مرتين لتعديلها · اسحب وكبّر بإصبعين';
      if (layout === 'radial') {
        if (!rad) rad = Radial(radHost, {
          select: function (id) { setSel(id); refreshRad(); },
          edit: function (id, el) {
            setSel(id); refreshRad();
            var e2 = rad.nodeEl(id); if (!e2) return;
            e2.contentEditable = 'true'; e2.focus();
            try { var r = document.createRange(); r.selectNodeContents(e2); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } catch (x) {}
            var done = false;
            function fin(save) {
              if (done) return; done = true;
              var n = find(tree, id), v = e2.textContent.trim();
              if (save && n && v) { n.text = v; emit(); }
              setSel(id); refreshRad();
            }
            e2.addEventListener('blur', function () { fin(true); });
            e2.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); fin(true); } else if (ev.key === 'Escape') fin(false); });
          }
        });
        if (me) { try { syncFromME(); } catch (e) {} }
        if (!find(tree, selId)) setSel(tree.id);
        refreshRad(); setTimeout(function () { rad.fit(); }, 30);
      } else {
        loadME().then(function (m) {
          if (destroyed || layout !== 'side') return;
          MEmod = m;
          var ME = m.default;
          if (!me) {
            me = new ME({
              el: meHost, direction: ME.SIDE, toolBar: false, contextMenu: false, keypress: true,
              newTopicName: NEW_TXT, scaleMax: 2, scaleMin: 0.2, allowUndo: true
            });
            me.init({ nodeData: toME(tree) });
            me.bus.addListener('operation', function () { syncFromME(); });
            me.bus.addListener('selectNodes', function (ns) { if (ns && ns[0] && ns[0].nodeObj) setSel(ns[0].nodeObj.id); });
          } else {
            me.refresh({ nodeData: toME(tree) });
          }
          setTimeout(function () { try { me.scaleFit(); if (me.scaleVal < 0.5) me.scale(0.5); me.toCenter(); } catch (e) {} }, 60);
        }).catch(function () {
          hint.textContent = 'تعذّر تحميل المكتبة — تحقق من الاتصال';
        });
      }
    }
    function setLayout(l) {
      if (l === layout) return;
      if (layout === 'side') syncFromME();
      layout = l;
      try { localStorage.setItem('sf_map_layout', l); } catch (e) {}
      showLayout();
    }
    bSide.onclick = function () { setLayout('side'); };
    bRad.onclick = function () { setLayout('radial'); };
    bSave.onclick = function () {
      var v = inp.value.trim(); if (!v) return;
      if (layout === 'side' && me) {
        var el = me.findEle(selId); if (el) { me.setNodeTopic(el, v); syncFromME(); }
      } else { var n = find(tree, selId); if (n) { n.text = v; emit(); refreshRad(); } }
    };
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') bSave.onclick(); });
    bAdd.onclick = function () {
      var newId = uid();
      if (layout === 'side' && me) {
        var el = me.findEle(selId); if (!el) return;
        me.addChild(el, { id: newId, topic: NEW_TXT });
        syncFromME(); setSel(newId);
      } else {
        var n = find(tree, selId); if (!n) return;
        n.children.push({ id: newId, text: NEW_TXT, children: [] });
        emit(); setSel(newId); refreshRad();
      }
      inp.focus(); inp.select();
    };
    bDel.onclick = function () {
      if (selId === tree.id) return;
      if (layout === 'side' && me) {
        var el = me.findEle(selId); if (el) { me.removeNodes([el]); syncFromME(); }
      } else { removeId(tree, selId); emit(); }
      setSel(tree.id);
      if (layout === 'radial') refreshRad();
    };
    bMd.onclick = function () {
      if (layout === 'side') syncFromME();
      var b = new Blob(['# ' + (opts.title || 'خريطة ذهنية') + '\n\n' + md(tree, 0)], { type: 'text/markdown' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = (opts.title || 'mindmap').replace(/[\\/:*?"<>|]/g, '_') + '.md';
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    };
    cIn.onclick = function () { if (layout === 'radial') rad.zoom(1.2); else if (me) me.scale(Math.min(2, me.scaleVal + 0.15)); };
    cOut.onclick = function () { if (layout === 'radial') rad.zoom(1 / 1.2); else if (me) me.scale(Math.max(0.2, me.scaleVal - 0.15)); };
    cFit.onclick = function () { if (layout === 'radial') rad.fit(); else if (me) { me.scaleFit(); if (me.scaleVal < 0.5) me.scale(0.5); me.toCenter(); } };
    function escKey(e) { if (e.key === 'Escape' && fs) toggleFs(); }
    function toggleFs() {
      fs = !fs; root.classList.toggle('sfm-fs', fs);
      cFs.textContent = fs ? '✕' : '⛶';
      document.body.style.overflow = fs ? 'hidden' : '';
      setTimeout(function () { cFit.onclick(); }, 150);
    }
    cFs.onclick = toggleFs;
    window.addEventListener('keydown', escKey);
    setSel(tree.id);
    showLayout(true);
    return Promise.resolve({
      destroy: function () {
        destroyed = true; clearTimeout(timer); window.removeEventListener('keydown', escKey);
        if (fs) document.body.style.overflow = '';
        if (dirty) { try { if (layout === 'side' && me) tree = norm(fromME(me.getData().nodeData)); opts.onChange(clone(tree)); } catch (e) {} }
        try { me && me.destroy && me.destroy(); } catch (e) {}
        root.remove();
      },
      _debug: function () { return { layout: layout, tree: tree, hasMe: !!me }; }
    });
  }
  window.SFMap = { mount: mount };
})();

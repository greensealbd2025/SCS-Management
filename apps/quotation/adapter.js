/* SCS Workspace / Quotation — পেজের মাপ বদলালে (A4 / Letter / Legal) সেই মাপের প্যাড নিজে থেকেই বসে */
(function () {
  function padKind(p) {
    if (!p) return '';
    if (/^(a4|letter|legal)$/.test(p.size)) return p.size;
    var n = String(p.name || '');
    return /letter/i.test(n) ? 'letter' : /legal/i.test(n) ? 'legal' : /a4/i.test(n) ? 'a4' : '';
  }
  // অ্যাপের নিজের হ্যান্ডলারের আগে (capture) — প্যাড বদলে দিই, তারপর অ্যাপ পেজের মাপ বসায়
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (!t || t.id !== 'pgSel' || typeof S === 'undefined' || !S.doc || S.ro) return;
    var want = t.value; if (!want) return;
    var pads = (S.cfg && S.cfg.pads) || [], cur = S.doc.pad == null ? 0 : S.doc.pad;
    if (cur < 0 || padKind(pads[cur]) === want) return;          // লেটারহেড ছাড়া বা আগেই মিলে আছে
    for (var i = 0; i < pads.length; i++) if (padKind(pads[i]) === want) { S.doc.pad = i; break; }
  }, true);
})();

/* =====================================================================
 *  পেজের মার্জিন — লাইভ (v15.2)
 *  - টুলবারের ⇱ বাটন এখন একটা প্যানেল খোলে: উপরের, নিচের, পাশের মার্জিন আর প্রতি পেজে লেখা কোথা থেকে শুরু
 *  - মান বদলালেই পেজ সাথে সাথে নতুন মাপে সাজে (সেভ চাপতে হয় না, "ঠিক আছে" চাপলে কাজটা ইতিহাসে যায়)
 *  - Admin > পেজ সেটিংসের মার্জিন সেভ করলে খোলা কোটেশনেও সেটাই বসে
 * ===================================================================== */
(function () {
  if (typeof DO === 'undefined' || typeof S === 'undefined') return;
  var MM = 96 / 25.4;                       // ১ মিমি = কত px
  var toMM = function (px) { return Math.round((px || 0) / MM * 10) / 10; };
  var toPX = function (mm) { return Math.max(0, Math.round((Number(mm) || 0) * MM)); };
  var bn = function () { return S.lang === 'bn'; };
  var LL = function (en, b) { return bn() ? b : en; };
  var raf = 0, tmo = 0;
  function redraw() {
    var run = function () { cancelAnimationFrame(raf); clearTimeout(tmo); raf = tmo = 0; try { refresh({ noProps: true }); } catch (e) {} };
    cancelAnimationFrame(raf); clearTimeout(tmo);
    raf = requestAnimationFrame(run); tmo = setTimeout(run, 60);   // পরের ফ্রেমে; ট্যাব আড়ালে থাকলেও
  }

  var css = document.createElement('style');
  css.textContent =
    '.mgp{position:fixed;right:14px;top:84px;z-index:350;width:300px;max-width:calc(100vw - 20px);max-height:calc(100vh - 100px);overflow:auto;background:#fff;color:#0f172a;border:1px solid #f3c4d8;border-radius:18px;box-shadow:0 18px 50px rgba(15,23,42,.22);padding:14px;font-size:13px}' +
    'body.dark .mgp{background:#111827;color:#e5e7eb;border-color:#374151}' +
    '.mgp h4{margin:0 0 2px;font-size:15px}.mgp .mu{color:#64748b;font-size:11.5px;margin:0 0 10px}' +
    '.mgp .r{display:flex;align-items:center;gap:6px;margin:7px 0}.mgp .r>span{flex:1;font-weight:700}' +
    '.mgp .r button{width:30px;height:30px;border-radius:9px;border:1px solid #e5e7eb;background:#f8fafc;font-weight:800;cursor:pointer;color:inherit}' +
    'body.dark .mgp .r button{background:#1f2937;border-color:#374151}' +
    '.mgp .r input{width:66px;height:30px;text-align:center;border:1px solid #e5e7eb;border-radius:9px;font:inherit;font-weight:700;background:transparent;color:inherit}' +
    '.mgp .r small{width:26px;color:#64748b}' +
    '.mgp .sec{border-top:1px solid #f1f5f9;margin-top:10px;padding-top:8px}' +
    '.mgp .ft{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}.mgp .ft button{flex:1;min-width:80px;border:0;border-radius:10px;padding:9px;font-weight:700;cursor:pointer;background:#f1f5f9;color:#0f172a}' +
    '.mgp .ft .pk{background:#e91e63;color:#fff}' +
    '#pages .guide{transition:top .12s ease}';
  document.head.appendChild(css);

  var box = null, before = null;
  function close(keep) {
    if (!box) return;
    if (!keep && before) { S.doc.m = before.m; S.doc.pageTop = before.pt; redraw(); }
    else if (keep && before && JSON.stringify(before) !== JSON.stringify({ m: S.doc.m, pt: S.doc.pageTop || {} })) { try { commit(); } catch (e) {} }
    box.remove(); box = null; before = null;
  }
  function row(key, label, mm) {
    return '<div class="r"><span>' + label + '</span><button type="button" data-st="' + key + '|-1">−</button><input data-k="' + key + '" type="number" step="0.5" min="0" max="150" value="' + mm + '"><button type="button" data-st="' + key + '|1">+</button><small>mm</small></div>';
  }
  function render() {
    var d = S.doc, n = S.pageCount || 1, pt = d.pageTop || {}, h = '';
    h += '<h4>📐 ' + LL('Page margins', 'পেজের মার্জিন') + '</h4><p class="mu">' + LL('Changes show on the page at once.', 'বদলালেই পেজে সাথে সাথে দেখাবে।') + '</p>';
    h += row('t', LL('Top', 'উপরে'), toMM(d.m.t)) + row('b', LL('Bottom', 'নিচে'), toMM(d.m.b)) + row('s', LL('Left & right', 'দুই পাশে'), toMM(d.m.s));
    h += '<div class="sec"><b>' + LL('Text starts lower on a page', 'কোনো পেজে লেখা আরো নিচ থেকে শুরু') + '</b><p class="mu">' + LL('Extra space under the top margin (0 = none).', 'উপরের মার্জিনের নিচে বাড়তি ফাঁকা (0 = নেই)।') + '</p>';
    h += row('all', LL('All pages', 'সব পেজ'), '');
    for (var i = 0; i < n; i++) h += row('p' + i, LL('Page ', 'পেজ ') + (i + 1), toMM(pt[i] || 0));
    h += '</div><div class="ft"><button type="button" data-a="def">↺ ' + LL('Default', 'ডিফল্ট') + '</button><button type="button" data-a="x">' + LL('Cancel', 'বাতিল') + '</button><button type="button" class="pk" data-a="ok">✓ ' + LL('Done', 'ঠিক আছে') + '</button></div>';
    box.innerHTML = h;
  }
  function apply(key, mm) {
    var d = S.doc, px = toPX(mm);
    if (key === 't' || key === 'b' || key === 's') { d.m = Object.assign({}, d.m); d.m[key] = Math.max(key === 's' ? 0 : 4, px); }
    else {
      var pt = Object.assign({}, d.pageTop || {});
      if (key === 'all') { for (var i = 0; i < (S.pageCount || 1); i++) { if (px) pt[i] = px; else delete pt[i]; } }
      else { var p = key.slice(1); if (px) pt[p] = px; else delete pt[p]; }
      d.pageTop = pt;
    }
    redraw();
  }
  DO.tbPS = function () {
    if (!S.doc || S.ro) return;
    if (box) { close(true); return; }
    before = { m: Object.assign({}, S.doc.m), pt: Object.assign({}, S.doc.pageTop || {}) };
    box = document.createElement('div'); box.className = 'mgp';
    document.body.appendChild(box); render();
    box.addEventListener('input', function (e) {
      var k = e.target.getAttribute('data-k'); if (!k) return;
      if (e.target.value === '') return;
      apply(k, e.target.value);
      if (k === 'all') box.querySelectorAll('input[data-k^="p"]').forEach(function (x) { x.value = e.target.value; });
    });
    box.addEventListener('click', function (e) {
      var st = e.target.closest('[data-st]');
      if (st) {
        var p = st.getAttribute('data-st').split('|'), inp = box.querySelector('input[data-k="' + p[0] + '"]');
        var v = Math.max(0, Math.round(((parseFloat(inp.value) || 0) + Number(p[1])) * 2) / 2);
        inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); return;
      }
      var a = e.target.closest('[data-a]'); if (!a) return;
      var k = a.getAttribute('data-a');
      if (k === 'ok') close(true);
      else if (k === 'x') close(false);
      else if (k === 'def') {
        var m = (S.cfg && S.cfg.margins) || { top: 1, bottom: 1, side: 0.6 };
        S.doc.m = { t: Math.round(m.top * 96), b: Math.round(m.bottom * 96), s: Math.round(m.side * 96) }; S.doc.pageTop = {};
        render(); redraw();
      }
    });
  };
  // টুলবারের বাটন: 📐 পেজের মার্জিন
  if (typeof renderTools === 'function') {
    var _rt = renderTools;
    renderTools = function () {
      var r = _rt.apply(this, arguments);
      var b = document.querySelector('#tools [data-do="tbPS"]');
      if (b) { b.textContent = '📐'; b.setAttribute('data-tip', LL('Page margins (top, bottom, sides) — live', 'পেজের মার্জিন (উপর, নিচ, পাশ) — লাইভ')); }
      return r;
    };
    try { renderTools(); } catch (e) {}
  }
  // অন্য কোটেশন খুললে / পাতা বদলালে প্যানেল বন্ধ
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && box) close(false); });

  // Admin > মার্জিন সেভ: খোলা কোটেশনেও সাথে সাথে বসে
  if (typeof api === 'function') {
    var _api = api;
    api = function (fn, a1) {
      var p = _api.apply(this, arguments);
      if (fn === 'saveConfig' && p && p.then) p.then(function (c) {
        try {
          var m = (c && c.margins) || JSON.parse(a1).margins;
          if (m && S.doc && !S.ro) { S.doc.m = { t: Math.round(m.top * 96), b: Math.round(m.bottom * 96), s: Math.round(m.side * 96) }; markDirty(); redraw(); }
        } catch (e) {}
      });
      return p;
    };
  }
})();

/* SCS: বিজয় (ANSI) → ইউনিকোড — লেখা সিলেক্ট করলে পাশে ছোট বাটন; ⚙ মেনুতেও */
(function () { if (window.SCS && SCS.loadScript) SCS.loadScript(SCS.url('/assets/bangla-convert.js?v=27')); })();

/* =====================================================================
 *  লেটারহেড প্যাড (v41)
 *  - অ্যাপ খোলার সময় প্যাড নামে না, তাই অ্যাপ সাথে সাথে খোলে
 *  - ডকুমেন্ট খুললে প্যাড আসে; একবার এলে এই ডিভাইসে রাখা থাকে (পরের বার সাথে সাথে)
 *  - ডকুমেন্টের সাথে প্যাড সেভ হয় না, শুধু কোন প্যাড সেই নম্বর
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined' || typeof api !== 'function' || typeof padUrlFor !== 'function') return;
  var APPK = 'quotation', MEM = {};
  function padNo(doc) { return doc && doc.pad != null ? doc.pad : 0; }
  function keyFor(k) {
    var c = S.cfg || {}, pads = c.pads || [];
    if (k < 0) return null;
    if (pads.length) return pads[k] ? APPK + '|' + pads[k].src : null;
    return k === 0 ? APPK + '|default|' + (c.padFileId || 'html') : null;
  }
  /* ডিভাইসে রাখা (IndexedDB) — না পারলে চুপচাপ সার্ভার থেকে */
  function idb(mode, run) {
    return new Promise(function (res) {
      var done = false, end = function (v) { if (!done) { done = true; res(v === undefined ? null : v); } };
      setTimeout(end, 1500);
      try {
        if (window.SCS_GAS_TEST) return end(null);
        var o = indexedDB.open('scs_pad_cache', 1);
        o.onupgradeneeded = function () { o.result.createObjectStore('pads'); };
        o.onerror = function () { end(null); };
        o.onsuccess = function () {
          try {
            var tx = o.result.transaction('pads', mode), rq = run(tx.objectStore('pads'));
            tx.oncomplete = function () { end(rq && rq.result); o.result.close(); };
            tx.onerror = tx.onabort = function () { end(null); o.result.close(); };
          } catch (e) { end(null); }
        };
      } catch (e) { end(null); }
    });
  }
  function keep(key, d) { return idb('readwrite', function (s) { return s.put({ d: d, t: Date.now() }, key); }); }
  /* পেজের মাপ (A4 / Letter / Legal) আগেই জেনে রাখা, নইলে খোলার পর লেখা সরে যেত */
  function measure(url) {
    return new Promise(function (res) {
      if (!url || typeof PADSZ === 'undefined') return res();
      var im = new Image(), t = setTimeout(res, 4000);
      im.onload = function () { var r = im.naturalHeight / Math.max(1, im.naturalWidth); PADSZ[url] = Math.abs(r - 1.294) < 0.035 ? 'letter' : Math.abs(r - 1.647) < 0.045 ? 'legal' : 'a4'; clearTimeout(t); res(); };
      im.onerror = function () { clearTimeout(t); res(); };
      im.src = url;
    });
  }
  function use(key, d) {
    var url = d ? dataToBlobUrl(d) : '';
    return measure(url).then(function () { return (MEM[key] = { done: 1, url: url, data: d || '' }); });
  }
  function fetchPad(k, key) { return api('getPadData', k).then(function (d) { if (d) keep(key, d); return d || ''; }); }
  function ensure(k) {
    var key = keyFor(k); if (!key) return Promise.resolve(null);
    var e = MEM[key];
    if (e && e.done) return Promise.resolve(e);
    if (e && e.p) return e.p;
    var p = idb('readonly', function (s) { return s.get(key); }).then(function (hit) {
      if (!hit || !hit.d) return fetchPad(k, key);
      // রাখা প্যাড পুরনো হলে পরে একবার মিলিয়ে নেওয়া (ফাইল বদলালে নতুনটা বসে)
      var lib = key.indexOf('/scs-public/brand/') >= 0;   // Asset Configure  library pad: may be replaced any time
      if (lib || Date.now() - (hit.t || 0) > 12 * 3600e3) setTimeout(function () {
        if (keyFor(k) !== key) return;
        fetchPad(k, key).then(function (d) { if (d && d !== hit.d) return use(key, d).then(function () { scheduleRender(30); }); }).catch(function () {});
      }, lib ? 4000 : 25000);
      return hit.d;
    }).then(function (d) { return use(key, d); }).catch(function () { MEM[key] = { fail: Date.now() }; return null; });
    MEM[key] = { p: p };
    return p;
  }
  padUrlFor = function (doc) {
    var k = padNo(doc), key = keyFor(k); if (!key) return '';
    var e = MEM[key];
    if (e && e.done) return e.url;
    if (!e || (e.fail && Date.now() - e.fail > 20000)) ensure(k).then(function (r) { if (r && r.url) scheduleRender(30); });
    return '';
  };
  padDataFor = function (doc) { var key = keyFor(padNo(doc)), e = key && MEM[key]; return (e && e.done && e.data) || ''; };
  /* ডকুমেন্ট দেখানোর আগে তার প্যাড হাতে নেওয়া */
  window.scsPadReady = function (r) {
    var k = 0; try { k = padNo(JSON.parse(r.doc)); } catch (e) {}
    return Promise.race([ensure(k), new Promise(function (res) { setTimeout(res, 25000); })]).then(function () { return r; }, function () { return r; });
  };
  /* অ্যাপ খুলে যাওয়ার পর পেছনে ডিফল্ট প্যাড তৈরি রাখা */
  window.scsPadWarm = function () {
    setTimeout(function () {
      ensure(0).then(function (e) { if (e && !e.data && !((S.cfg || {}).pads || []).length) toast(t('noPad'), 'er', 6000); });
    }, 1500);
  };
  /* PDF / ছবি বানানোর আগে প্যাড এসেছে কিনা নিশ্চিত হওয়া */
  if (typeof loadLibs === 'function') {
    var _libs = loadLibs;
    loadLibs = function () {
      var self = this, args = arguments, d = S.doc;
      var a = _libs.apply(self, args);
      if (!d || padNo(d) < 0) return a;
      return Promise.all([a, ensure(padNo(d))]).then(function (x) {
        if (S.doc === d && x[1] && x[1].url && !document.querySelector('#pages .page .padimg')) { try { refresh({ noProps: true }); } catch (e) {} }
        return x[0];
      });
    };
  }
})();

/* =====================================================================
 *  প্রিন্ট / PDF ঠিক করা (v42)
 *  ১) সিল ও ছবি স্ক্রিনে যেমন, প্রিন্ট / PDF / Word এও তেমন — চেপে লম্বাটে হয় না
 *  ২) ফন্ট বা ছবি দেরিতে এলে পেজ নতুন করে সাজে, লেখা মার্জিনের নিচে যায় না
 *  ৩) কম্পিউটারে প্রিন্ট: প্রিন্ট উইন্ডো বাছাই করা পেপার সাইজ (A4 / Letter / Legal) নিজে থেকে পায়
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined') return;
  function contain(W, H, nw, nh) { var s = Math.min(W / nw, H / nh); return [nw * s, nh * s]; }
  /* PDF বানানোর টুল object-fit বোঝে না, তাই কপিতে ছবির আসল অনুপাতের মাপ বসিয়ে দেওয়া */
  window.scsFitImgs = function (live, copy) {
    var a = live.querySelectorAll('img'), b = copy.querySelectorAll('img');
    for (var i = 0; i < a.length && i < b.length; i++) {
      var im = a[i], cs = getComputedStyle(im);
      if (cs.objectFit !== 'contain' || /\bpadimg\b/.test(im.className)) continue;
      var box = im.parentElement, W = im.offsetWidth || parseFloat(box && box.style.width) || 0, H = im.offsetHeight || parseFloat(box && box.style.height) || 0;
      if (!W || !H || !im.naturalWidth || !im.naturalHeight) continue;
      var d = contain(W, H, im.naturalWidth, im.naturalHeight);
      if (Math.abs(d[0] - W) < 0.6 && Math.abs(d[1] - H) < 0.6) continue;
      var st = b[i].style;
      st.width = d[0] + 'px'; st.height = d[1] + 'px'; st.maxWidth = 'none'; st.maxHeight = 'none';
      st.margin = ((H - d[1]) / 2) + 'px ' + ((W - d[0]) / 2) + 'px';
      if (cs.display === 'inline') st.display = 'inline-block';
    }
  };
  window.scsSealBox = function (el) {
    var w = el.w, h = el.h || el.w;
    if (el.type !== 'seal') return [w, h];
    var im = document.querySelector('#pages .el[data-id="' + el.id + '"] img');
    return im && im.naturalWidth && im.naturalHeight ? contain(w, h, im.naturalWidth, im.naturalHeight) : [w, h];
  };

  /* দেরিতে আসা ফন্ট / ছবির পর পেজ নতুন করে সাজানো (লেখার মধ্যে থাকলে অপেক্ষা) */
  var tm = 0;
  function reflow(ms) {
    clearTimeout(tm);
    tm = setTimeout(function () {
      if (!S.doc || S.view !== 'Builder' || document.body.classList.contains('exporting')) return;
      var a = document.activeElement;
      if (a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return reflow(1500);
      try { refresh({ noProps: true }); } catch (e) {}
    }, ms || 200);
  }
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { reflow(); });
  var seen = {};
  document.addEventListener('load', function (e) {
    var t = e.target;
    if (!t || t.tagName !== 'IMG' || /\bpadimg\b/.test(t.className) || !t.closest || !t.closest('#pages')) return;
    var k = String(t.src).length + ':' + String(t.src).slice(-80);
    if (seen[k]) return;
    seen[k] = 1; reflow();
  }, true);

  /* প্রিন্ট: PDF এ যা যায় ঠিক সেই পেজগুলোই, @page এ বাছাই করা কাগজের মাপসহ */
  if (typeof printExact !== 'function' || typeof renderPageJpegs !== 'function') return;
  var viaPdf = printExact, busy = false;
  function printPages() {
    if (!S.doc || busy) return;
    if (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)) return viaPdf();   // মোবাইলে আগের মতো PDF
    busy = true;
    blurEditing(); S.sel = null; S.cell = null; S.rng = null; if (typeof setMulti === 'function') setMulti([]); paintSelection();
    showLoad(L('Preparing print…', 'প্রিন্ট প্রস্তুত হচ্ছে…'));
    var pg = PGSZ[CURPG] || PGSZ.a4, name = pdfName().replace(/\.pdf$/i, '');
    var pre = (S.dirty && !S.ro) ? doSave(false).catch(function () {}) : Promise.resolve();
    pre.then(function () { S.hiRes = true; return renderPageJpegs(); }).then(function (imgs) {
      S.hiRes = false;
      var old = document.getElementById('scsPrintFrame'); if (old) old.remove();
      var fr = document.createElement('iframe'); fr.id = 'scsPrintFrame';
      fr.style.cssText = 'position:fixed;right:0;bottom:0;width:' + PW + 'px;height:' + PH + 'px;border:0;opacity:0;pointer-events:none;z-index:-1';
      document.body.appendChild(fr);
      var d = fr.contentWindow.document; d.open();
      d.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(name) + '</title><style>@page{size:' + pg.css + ';margin:0}html,body{margin:0;padding:0;background:#fff}' +
        '.pg{width:' + pg.mmw + 'mm;height:' + (pg.mmh - 0.5) + 'mm;overflow:hidden;break-after:page;page-break-after:always}.pg:last-child{break-after:auto;page-break-after:auto}' +
        '.pg img{display:block;width:100%;height:100%;-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>' +
        imgs.map(function (s) { return '<div class="pg"><img alt="" src="' + s + '"></div>'; }).join('') + '</body></html>');
      d.close();
      return Promise.all(Array.prototype.map.call(d.images, function (im) { return im.decode ? im.decode().catch(function () {}) : 0; })).then(function () {
        hideLoad(); busy = false;
        var w = fr.contentWindow, title = document.title;
        document.title = name;   // "Save as PDF" এ ফাইলের নাম
        var back = function () { document.title = title; };
        w.onafterprint = function () { back(); setTimeout(function () { fr.remove(); }, 500); };
        setTimeout(back, 60000);
        toast('🖨 ' + L('Paper: ', 'কাগজ: ') + pg.n, 'ok', 6000);
        w.focus(); w.print();
      });
    }).catch(function (e) { S.hiRes = false; busy = false; hideLoad(); toast((e && e.message) || t('errGeneric'), 'er', 6000); });
  }
  window.scsPrintPages = printPages;
  printExact = printPages; printDoc = printPages;
  if (typeof DO !== 'undefined') DO.tbPrint = printPages;
})();

/* compact document list + title editing (assets/scs-doclist.js) */
(function () { var s = document.createElement('script'); s.src = '../../assets/scs-doclist.js?v=202612072200'; document.body.appendChild(s); })();

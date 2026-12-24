/* SCS Submit Workorder — পেজের মাপ বদলালে (A4 / Letter / Legal) সেই মাপের প্যাড নিজে থেকেই বসে */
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

/* =====================================================================
 *  প্রতিটা ডকুমেন্টের টাইটেল (v18)
 *  - ফোল্ডারের তালিকায় "বিষয় / অ্যাটেনশন" এর জায়গায় টাইটেল
 *  - টাইটেল না থাকলে ডকুমেন্টের ভেতরের লেখার শুরুটা (হালকা রঙে), সেটাও না থাকলে বিষয়
 *  - প্রতিটা সারিতে ✏️ চেপে টাইটেল লেখা / বদলানো (ফাঁকা রাখলে মুছে যায়)
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined') return;
  var LL = function (en, b) { return S.lang === 'bn' ? b : en; };
  var TT = window.__wsTitles = window.__wsTitles || {};   // id -> টাইটেল (সেভের পরেও তালিকায় থাকে)
  var css = document.createElement('style');
  css.textContent = '.wsttl{display:flex;align-items:flex-start;gap:6px;min-width:0}.wsttl .tx{flex:1;min-width:0;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-word}' +
    '.wsttl .tx b{font-weight:800}.wsttl .tx i{font-style:normal;color:#64748b}' +
    '.wsttl .ed{flex:none;border:1px solid #e5e7eb;background:#fff;border-radius:8px;width:26px;height:26px;cursor:pointer;font-size:12px;line-height:1;padding:0}' +
    'body.dark .wsttl .ed{background:#1f2937;border-color:#374151;color:#e5e7eb}.wsttl .ed:hover{border-color:#e91e63}';
  document.head.appendChild(css);
  function e_(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s); }
  window.wsTitleCell = function (r) {
    if (r && r.title !== undefined && !(r.id in TT)) TT[r.id] = r.title || '';
    var t = (r && (TT[r.id] != null ? TT[r.id] : r.title)) || '', sn = String((r && r.snip) || '').trim();
    var inner = t ? '<b>' + e_(t) + '</b>' : sn ? '<i>' + e_(sn) + '</i>' : r && r.subject ? '<i>' + e_(r.subject) + '</i>' : '<i>' + e_(LL('No title', 'টাইটেল নেই')) + '</i>';
    return '<div class="wsttl"><div class="tx" title="' + e_(t || sn || (r && r.subject) || '') + '">' + inner + '</div><button type="button" class="ed" data-co-act="ws:title:' + e_(r.id) + '" title="' + e_(LL('Write / change the title', 'টাইটেল লিখুন / বদলান')) + '">✏️</button></div>';
  };
  function editTitle(id) {
    var r = (S.list || []).filter(function (x) { return x.id === id; })[0] || { id: id };
    var cur = TT[id] != null ? TT[id] : (r.title || '');
    var ask = (window.SCS && SCS.dialog) ? SCS.dialog('prompt', LL('Title of this document (empty = remove)', 'এই ডকুমেন্টের টাইটেল (ফাঁকা = মুছে যাবে)') + (r.no ? '\n' + r.no : ''), cur) : Promise.resolve(window.prompt('Title', cur));
    ask.then(function (v) {
      if (v === null || v === undefined) return;
      v = String(v).replace(/\s+/g, ' ').trim();
      google.script.run.withSuccessHandler(function (res) {
        TT[id] = res.title; r.title = res.title;
        try { renderCompanies(); } catch (e) {}
        try { toast(LL('Title saved', 'টাইটেল সেভ হয়েছে'), 'ok'); } catch (e) {}
      }).withFailureHandler(function (er) { try { toast(er.message || String(er), 'er', 5000); } catch (e) { alert(er.message || er); } }).scsWsSetTitle(id, v);
    });
  }
  if (typeof coAction === 'function') {
    var _ca = coAction;
    coAction = function (a) {
      if (typeof a === 'string' && a.indexOf('ws:title:') === 0) return editTitle(a.slice(9));
      return _ca.apply(this, arguments);
    };
  }
  // ফোল্ডারের ভেতরে খোঁজায় টাইটেল ও লেখার শুরুটাও
  if (typeof matchRow === 'function') {
    var _mr = matchRow;
    matchRow = function (r, q) {
      if (_mr.apply(this, arguments)) return true;
      q = String(q || '').toLowerCase().trim(); if (!q) return true;
      var hay = ((TT[r.id] != null ? TT[r.id] : r.title) || '') + ' ' + (r.snip || '');
      hay = hay.toLowerCase();
      return q.split(/\s+/).every(function (tok) { return hay.indexOf(tok) >= 0; });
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
  var APPK = 'submit-workorder', MEM = {};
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
 *  PDF ফাইল (v43) — Import পেজের ভেতরে
 *  - ফোল্ডার তৈরি করে ফোল্ডারে ফাইল রাখা, টাইটেল দেখা, অ্যাপের ভেতরেই খুলে দেখা
 *  - আসল ফাইল সরাসরি Storage এ (scs-files/submit-workorder/pdf/…), ডাটাবেসে শুধু টাইটেল ও ফোল্ডারের নাম
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined' || typeof showView !== 'function') return;
  var sec = document.getElementById('vImport'), ib = document.getElementById('importBody');
  if (!sec || !ib) return;
  var MAX = 50 * 1048576;
  var P = { tab: 'doc', files: null, folders: [], cur: '', q: '', busy: '' };
  var LL = function (en, bn) { return S.lang === 'bn' ? bn : en; };

  var tabs = document.createElement('div'); tabs.className = 'wrap'; tabs.id = 'impTabs';
  sec.insertBefore(tabs, ib);
  var body = document.createElement('div'); body.className = 'wrap'; body.id = 'pdfBody'; body.style.display = 'none';
  sec.insertBefore(body, ib.nextSibling);

  var css = document.createElement('style');
  css.textContent = '#impTabs{padding-bottom:0;margin-bottom:0}#impTabs .pf-tabs{display:inline-flex;gap:4px;padding:4px;border-radius:14px;background:rgba(148,163,184,.18)}#impTabs button{border:0;background:transparent;color:inherit;font:inherit;font-weight:700;padding:8px 16px;border-radius:11px;cursor:pointer}#impTabs button.on{background:#e91e63;color:#fff}' +
    '#pdfBody .pf-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}#pdfBody .pf-top .inp{flex:1;min-width:160px}#pdfBody .pf-crumb{display:flex;align-items:center;gap:8px;flex-wrap:wrap;font-weight:800;margin:6px 0}' +
    '#pdfBody .pf-drop{border:2px dashed #f3a9c7;border-radius:14px;padding:12px;text-align:center;cursor:pointer;margin:8px 0}#pdfBody .pf-drop.over{background:rgba(233,30,99,.08)}' +
    '#pdfBody .pf-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:10px;margin:8px 0}#pdfBody .pf-fd{display:flex;gap:10px;align-items:center;padding:12px;border:1px solid rgba(148,163,184,.35);border-radius:14px;cursor:pointer;background:transparent;color:inherit;font:inherit;text-align:left;min-width:0}#pdfBody .pf-fd:hover{border-color:#e91e63}#pdfBody .pf-fd i{font-style:normal;font-size:28px}#pdfBody .pf-fd span{min-width:0}#pdfBody .pf-fd b{display:block;word-break:break-word}#pdfBody .pf-fd small{opacity:.65}' +
    '#pdfBody .pf-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;padding:10px 4px;border-bottom:1px solid rgba(148,163,184,.25)}#pdfBody .pf-row:last-child{border-bottom:0}#pdfBody .pf-ic{width:38px;height:44px;border-radius:8px;background:#e91e63;color:#fff;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:900;cursor:pointer;flex:none}' +
    '#pdfBody .pf-nm{flex:1;min-width:180px;word-break:break-word;cursor:pointer}#pdfBody .pf-nm b{display:block;font-size:15px}#pdfBody .pf-nm small{opacity:.65}#pdfBody .pf-acts{display:flex;gap:6px;flex-wrap:wrap}' +
    '#pfView{position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.92);display:flex;flex-direction:column}#pfView .pf-vh{display:flex;gap:8px;align-items:center;padding:8px 12px;color:#fff;flex-wrap:wrap}#pfView .pf-vh b{flex:1;min-width:140px;word-break:break-word}#pfView iframe{flex:1;border:0;width:100%;background:#fff}';
  document.head.appendChild(css);

  function $id(x) { return document.getElementById(x); }
  function size(n) { n = Number(n) || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
  function day(s) { var d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }); }
  function title(r) { return String(r.name || '').replace(/\.pdf$/i, '') || 'PDF'; }
  function fail(e) { toast((e && e.message) || String(e), 'er', 6000); }
  function names() {
    var m = {}; (P.folders || []).forEach(function (f) { m[f] = 1; }); (P.files || []).forEach(function (r) { if (r.folder) m[r.folder] = 1; });
    return Object.keys(m).sort(function (a, b) { return a.localeCompare(b); });
  }
  function btn(a, id, label, cls, tip) { return '<button type="button" class="btn sm ' + (cls || '') + '" data-pf="' + a + '" data-id="' + esc(id) + '"' + (tip ? ' title="' + esc(tip) + '"' : '') + '>' + label + '</button>'; }

  function drawTabs() {
    tabs.innerHTML = '<div class="pf-tabs"><button type="button" data-tab="doc" class="' + (P.tab === 'doc' ? 'on' : '') + '">📝 ' + esc(LL('Documents (Word / HTML)', 'ডকুমেন্ট (Word / HTML)')) + '</button><button type="button" data-tab="pdf" class="' + (P.tab === 'pdf' ? 'on' : '') + '">📁 ' + esc(LL('PDF Files', 'পিডিএফ ফাইল')) + '</button></div>';
    ib.style.display = P.tab === 'doc' ? '' : 'none';
    body.style.display = P.tab === 'pdf' ? '' : 'none';
  }
  tabs.addEventListener('click', function (e) { var b = e.target.closest('[data-tab]'); if (!b) return; P.tab = b.getAttribute('data-tab'); open(); });

  function frame() {
    if (body.getAttribute('data-lang') === S.lang) return;
    body.setAttribute('data-lang', S.lang);
    body.innerHTML = '<div class="card"><div class="pf-top"><input class="inp" id="pfQ" placeholder="' + esc(LL('Search PDF title or folder…', 'পিডিএফের টাইটেল বা ফোল্ডার খুঁজুন…')) + '">' +
      btn('newfolder', '', '📁＋ ' + esc(LL('New folder', 'নতুন ফোল্ডার'))) + btn('pick', '', '⬆ ' + esc(LL('Upload PDF', 'পিডিএফ আপলোড')), 'pk') + '</div>' +
      '<input type="file" id="pfFile" accept="application/pdf,.pdf" multiple hidden>' +
      '<div class="pf-crumb" id="pfCrumb"></div><div class="pf-drop" id="pfDrop"></div><div id="pfFolderList"></div><div id="pfList"></div></div>';
    var drop = $id('pfDrop');
    $id('pfFile').addEventListener('change', function () { var f = [].slice.call(this.files); this.value = ''; upload(f); });
    ['dragenter', 'dragover'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); e.stopPropagation(); this.classList.add('over'); }); });
    ['dragleave', 'drop'].forEach(function (n) { drop.addEventListener(n, function (e) { e.preventDefault(); e.stopPropagation(); this.classList.remove('over'); if (n === 'drop') upload([].slice.call(e.dataTransfer.files)); }); });
    $id('pfQ').value = P.q; $id('pfQ').addEventListener('input', function () { P.q = this.value; list(); });
  }
  body.addEventListener('click', function (e) {
    var t = e.target.closest('[data-pf]');
    if (t) return act(t.getAttribute('data-pf'), t.getAttribute('data-id'));
    if (e.target.closest('#pfDrop')) $id('pfFile').click();
  });

  function list() {
    var el = $id('pfList'); if (!el) return;
    var all = names(), q = P.q.toLowerCase().trim();
    if (P.cur && P.files && all.indexOf(P.cur) < 0) P.cur = '';
    $id('pfCrumb').innerHTML = P.cur ? btn('root', '', '← ' + esc(LL('All folders', 'সব ফোল্ডার'))) + '<span>📂 ' + esc(P.cur) + '</span>' + btn('frename', P.cur, '✏️ ' + esc(LL('Rename', 'নাম বদল'))) + btn('fdel', P.cur, '🗑 ' + esc(LL('Delete folder', 'ফোল্ডার মুছুন'))) : '';
    $id('pfDrop').innerHTML = P.busy ? '<b>' + esc(P.busy) + '</b>' : '<b>⬆ ' + esc(P.cur ? LL('Drop PDF files into “', 'পিডিএফ এখানে ছাড়ুন → ফোল্ডার “') + P.cur + '”' : LL('Drop PDF files here, or click', 'পিডিএফ ফাইল এখানে টেনে ছাড়ুন, বা ক্লিক করুন')) + '</b><div class="muted">' + esc(LL('Saved straight to file storage (up to 50 MB each)', 'সরাসরি ফাইল স্টোরেজে যায় (প্রতিটা ৫০ MB পর্যন্ত)')) + '</div>';
    var fl = $id('pfFolderList');
    fl.innerHTML = (!P.cur && !q && all.length) ? '<div class="pf-grid">' + all.map(function (f) {
      var n = (P.files || []).filter(function (r) { return r.folder === f; }).length;
      return '<button type="button" class="pf-fd" data-pf="enter" data-id="' + esc(f) + '"><i>📁</i><span><b>' + esc(f) + '</b><small>' + n + ' ' + esc(LL('file(s)', 'টা ফাইল')) + '</small></span></button>';
    }).join('') + '</div>' : '';
    if (!P.files) { el.innerHTML = '<div class="muted" style="text-align:center;padding:20px">…</div>'; return; }
    var rows = P.files.filter(function (r) { return q ? (title(r) + ' ' + r.folder).toLowerCase().indexOf(q) >= 0 && (!P.cur || r.folder === P.cur) : r.folder === P.cur; });
    if (!rows.length) {
      el.innerHTML = (!P.cur && !q && all.length) ? '' : '<div class="muted" style="text-align:center;padding:20px">' + esc(q ? LL('Nothing found', 'কিছু পাওয়া যায়নি') : P.cur ? LL('This folder is empty', 'এই ফোল্ডার ফাঁকা') : LL('No PDF uploaded yet', 'এখনো কোনো পিডিএফ আপলোড হয়নি')) + '</div>';
      return;
    }
    el.innerHTML = rows.map(function (r) {
      return '<div class="pf-row"><div class="pf-ic" data-pf="view" data-id="' + esc(r.id) + '">PDF</div><div class="pf-nm" data-pf="view" data-id="' + esc(r.id) + '"><b>' + esc(title(r)) + '</b><small>' + (r.folder && !P.cur ? '📁 ' + esc(r.folder) + ' · ' : '') + size(r.size) + ' · ' + esc(day(r.at)) + (r.by ? ' · ' + esc(r.by) : '') + '</small></div><div class="pf-acts">' +
        btn('view', r.id, '👁 ' + esc(LL('Open', 'খুলুন')), 'pk') + btn('down', r.id, '⬇', '', LL('Download', 'ডাউনলোড')) + btn('edit', r.id, '✏️', '', LL('Change title', 'টাইটেল বদল')) + btn('move', r.id, '📁', '', LL('Move to folder', 'ফোল্ডারে সরান')) + btn('del', r.id, '🗑', '', LL('Delete', 'মুছুন')) + '</div></div>';
    }).join('');
  }
  function load() {
    return api('scsPdfList').then(function (d) { d = d || {}; P.files = d.files || []; P.folders = d.folders || []; list(); }).catch(function (e) { P.files = P.files || []; list(); fail(e); });
  }
  function upload(files) {
    if (P.busy || !files.length) return;
    if (!(window.SCS && SCS.upload)) return fail(new Error('Storage is not available'));
    var into = P.cur, ok = 0, bad = [], chain = Promise.resolve();
    files.forEach(function (f, i) {
      chain = chain.then(function () {
        if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { bad.push(f.name + ' — ' + LL('not a PDF', 'পিডিএফ নয়')); return; }
        if (f.size > MAX) { bad.push(f.name + ' — ' + LL('larger than 50 MB', '৫০ MB এর বেশি')); return; }
        P.busy = LL('Uploading', 'আপলোড হচ্ছে') + ' ' + (i + 1) + '/' + files.length + ': ' + f.name; list();
        var path = 'submit-workorder/pdf/' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.pdf';
        return SCS.upload(path, f, 'application/pdf').then(function () {
          return api('scsPdfAdd', { name: f.name.replace(/\.pdf$/i, ''), folder: into, size: f.size, path: path }).catch(function (e) { SCS.removeFile(path).catch(function () {}); throw e; });
        }).then(function () { ok++; }).catch(function (e) { bad.push(f.name + ' — ' + ((e && e.message) || e)); });
      });
    });
    P.busy = LL('Uploading…', 'আপলোড হচ্ছে…'); list();
    chain.then(function () {
      P.busy = ''; list();
      if (ok) toast(LL(ok + ' file(s) uploaded', ok + 'টা ফাইল আপলোড হয়েছে'), 'ok');
      if (bad.length) toast(bad.join(' | '), 'er', 9000);
      load();
    });
  }
  function ask(msg, cur) { return (window.SCS && SCS.dialog) ? SCS.dialog('prompt', msg, cur) : Promise.resolve(window.prompt(msg, cur)); }
  /* নিজের ফাইল / ফোল্ডার না হলে অ্যাডমিন লাগে */
  function guarded(run) {
    return run(S.admin ? S.adminPin : '').catch(function (e) {
      if (!/PDF_ADMIN/.test(e && e.message)) throw e;
      return askAdmin().then(function (pin) { if (pin) return run(pin); });
    }).then(load).catch(fail);
  }
  function viewer(r) {
    var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    var w = mobile ? window.open('', '_blank') : null;   // মোবাইল ব্রাউজার ফ্রেমে PDF দেখায় না
    return SCS.signedUrl(r.path, 3600).then(function (u) {
      if (mobile) { if (w) w.location.href = u; else location.assign(u); return; }
      var o = $id('pfView'); if (o) o.remove();
      o = document.createElement('div'); o.id = 'pfView';
      o.innerHTML = '<div class="pf-vh"><b>📄 ' + esc(title(r)) + '</b><button type="button" class="btn sm" data-v="tab">↗ ' + esc(LL('New tab', 'নতুন ট্যাব')) + '</button><button type="button" class="btn sm pk" data-v="down">⬇ ' + esc(LL('Download', 'ডাউনলোড')) + '</button><button type="button" class="btn sm dn" data-v="x">✕ ' + esc(LL('Close', 'বন্ধ')) + '</button></div><iframe></iframe>';
      o.querySelector('iframe').src = u;
      o.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; var k = b.getAttribute('data-v'); if (k === 'x') o.remove(); else if (k === 'tab') window.open(u, '_blank'); else act('down', r.id); });
      document.body.appendChild(o);
    }).catch(function (e) { if (w) w.close(); fail(e); });
  }
  function act(kind, id) {
    if (kind === 'pick') return $id('pfFile').click();
    if (kind === 'root') { P.cur = ''; return list(); }
    if (kind === 'enter') { P.cur = id; P.q = ''; $id('pfQ').value = ''; return list(); }
    if (kind === 'newfolder') {
      return ask(LL('New folder name', 'নতুন ফোল্ডারের নাম'), '').then(function (n) {
        n = String(n || '').trim(); if (!n) return;
        return api('scsPdfFolderAdd', n).then(function (x) { P.cur = x.name; P.q = ''; $id('pfQ').value = ''; return load(); }).catch(fail);
      });
    }
    if (kind === 'frename') {
      return ask(LL('Folder name', 'ফোল্ডারের নাম'), id).then(function (n) {
        n = String(n || '').trim(); if (!n || n === id) return;
        return guarded(function (pin) { return api('scsPdfFolderRename', id, n, pin).then(function (x) { P.cur = x.name; }); });
      });
    }
    if (kind === 'fdel') {
      return confirmBox(LL('Delete this folder? Its files are NOT deleted, they move out of the folder.', 'ফোল্ডার মুছবেন? ভেতরের ফাইল মুছবে না, ফোল্ডারের বাইরে চলে আসবে।') + ' — ' + id, LL('Delete', 'মুছুন'), true).then(function (yes) {
        if (yes) return guarded(function (pin) { return api('scsPdfFolderRemove', id, pin).then(function () { P.cur = ''; }); });
      });
    }
    var r = (P.files || []).filter(function (x) { return x.id === id; })[0]; if (!r) return;
    if (kind === 'view') return viewer(r);
    if (kind === 'down') {
      toast(LL('Downloading…', 'ডাউনলোড হচ্ছে…'), 'ok');
      return SCS.download(r.path).then(function (blob) {
        var a = document.createElement('a'), u = URL.createObjectURL(blob);
        a.href = u; a.download = title(r) + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
      }).catch(fail);
    }
    if (kind === 'edit') {
      return ask(LL('PDF title', 'পিডিএফের টাইটেল'), title(r)).then(function (n) {
        if (n === null || n === undefined || !String(n).trim()) return;
        return guarded(function (pin) { return api('scsPdfEdit', r.id, String(n), r.folder, pin); });
      });
    }
    if (kind === 'move') {
      var m = modal('<h3>' + esc(LL('Move to folder', 'কোন ফোল্ডারে রাখবেন')) + '</h3><div class="muted">' + esc(title(r)) + '</div><select class="inp" id="pfMv" style="margin-top:10px;width:100%"><option value="">' + esc(LL('(no folder)', '(ফোল্ডার ছাড়া)')) + '</option>' + names().map(function (f) { return '<option value="' + esc(f) + '"' + (f === r.folder ? ' selected' : '') + '>📁 ' + esc(f) + '</option>'; }).join('') + '</select><div class="foot"><button class="btn" data-x="0">' + esc(t('cancel')) + '</button><button class="btn pk" data-x="1">' + esc(LL('Move', 'সরান')) + '</button></div>', {});
      return m.box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-x]'); if (!b) return;
        var to = m.box.querySelector('#pfMv').value; m.close();
        if (b.getAttribute('data-x') === '1' && to !== r.folder) guarded(function (pin) { return api('scsPdfEdit', r.id, title(r), to, pin); });
      });
    }
    if (kind === 'del') {
      return confirmBox(LL('Delete this file for good?', 'ফাইলটা পুরোপুরি মুছবেন?') + ' — ' + title(r), LL('Delete', 'মুছুন'), true).then(function (yes) {
        if (!yes) return;
        return guarded(function (pin) {
          return api('scsPdfRemove', r.id, pin).then(function (x) { P.files = P.files.filter(function (q) { return q.id !== r.id; }); list(); });   /* the file stays in storage: it can be restored from Trash */
        });
      });
    }
  }
  function open() { drawTabs(); if (P.tab === 'pdf') { frame(); list(); load(); } }
  var _sv = showView;
  showView = function (name) {
    var out = _sv.apply(this, arguments);
    if (name === 'Import') open();
    return out;
  };
  if (typeof setLang === 'function') {
    var _sl = setLang;
    setLang = function () { var out = _sl.apply(this, arguments); if (S.view === 'Import') open(); return out; };
  }
  drawTabs();
  var H = window.SCS_GAS_HOST;
  if (H && H.onRemoteChange) H.onRemoteChange.push(function () { if (S.view === 'Import' && P.tab === 'pdf' && !P.busy) setTimeout(load, 300); });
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

/* =====================================================================
 *  টুলবার (v67): কোনো টুল স্ক্রিনের বাইরে যায় না
 *  - ডান কোণে ⚙ সেটিংস আর ⋮ আরও (বিল-মেজারমেন্টের মতো: হিস্টোরি, সেটিংস, বাকি টুল)
 *  - যে টুল এক লাইনে ধরে না সেটা ⋮ এর ভেতরে যায়; স্ক্রিন বড় হলে আবার টুলবারে ফেরে
 *  - আসল বোতামটাই সরানো হয় (#tools এর ভেতরেই থাকে), তাই কাজ আগের মতো
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined' || typeof renderTools !== 'function') return;
  var LL = function (en, bn) { return S.lang === 'bn' ? bn : en; };

  var css = document.createElement('style');
  css.textContent =
    '#tools{overflow:visible!important;flex-wrap:nowrap!important;min-width:0;max-width:100%}' +
    '#tools>*,#tools .tbg>*{flex-shrink:0}#tools .tbg{gap:3px}' +
    '#scsPin{display:flex;gap:4px;margin-left:auto}#scsPin .btn{font-size:16px!important;font-weight:900;min-width:32px}' +
    '#scsOvf{position:fixed;z-index:800;right:6px;display:none;flex-wrap:wrap;align-content:flex-start;gap:4px;width:min(290px,calc(100vw - 12px));overflow-y:auto;background:var(--card);color:var(--ink);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.25);padding:7px}' +
    '#scsOvf.open{display:flex}' +
    '#scsOvf .sep{display:none!important}' +
    '#scsOvf>.btn{flex:1 1 100%;justify-content:flex-start!important;gap:10px;height:34px!important}' +
    '#scsOvf>.btn[data-tip]::after{content:attr(data-tip);font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#scsOvf>select,#scsOvf>input{flex:1 1 auto}' +
    /* a tool's own sub-menu wraps to more lines instead of running off the side */
    '#tbSubRow{flex-wrap:wrap!important;overflow:visible!important;height:auto!important;bottom:auto!important;min-height:100%;padding-top:3px!important;padding-bottom:3px!important}' +
    /* Settings opened over the editor */
    '#vAdmin.ovl{display:block!important;position:fixed;left:0;right:0;top:0;bottom:0;z-index:2500;overflow:auto;background:var(--bg,#fff)}' +
    '#vAdmin .ovbar{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 14px;background:var(--card,#fff);border-bottom:1px solid var(--line,#d6dbe3);font-weight:700}' +
    '#vAdmin:not(.ovl) .ovbar{display:none}';
  document.head.appendChild(css);

  /* ---------------- History + Settings ---------------- */
  function cfgClose() { var v = $('vAdmin'); if (v) v.classList.remove('ovl'); }
  function cfgShow() {
    try { renderAdmin(); } catch (e) {}
    var v = $('vAdmin'); if (!v) return;
    if (!v.querySelector('.ovbar')) {
      v.insertAdjacentHTML('afterbegin', '<div class="ovbar"><span>⚙ ' + esc(LL('Settings — signatures, seals, letterhead, numbering…', 'সেটিংস — সিগনেচার, সিল, লেটারহেড, নম্বর…')) + '</span><button type="button" class="btn sm pk">✕ ' + esc(LL('Close', 'বন্ধ')) + '</button></div>');
      v.querySelector('.ovbar button').addEventListener('click', cfgClose);
    }
    v.classList.add('ovl'); v.scrollTop = 0;
  }
  function openSettings() { if (S.admin) cfgShow(); else askAdmin().then(function (p) { if (p) cfgShow(); }); }
  var _showView = showView;
  showView = function () { cfgClose(); closeMore(); return _showView.apply(this, arguments); };
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    closeMore();
    var v = $('vAdmin'); if (v && v.classList.contains('ovl') && !document.querySelector('.mask')) cfgClose();
  });

  /* ---------------- ⋮ : whatever does not fit ---------------- */
  var moved = [], isOpen = false, mo = null, queued = false;
  function closeMore() { isOpen = false; var p = $('scsOvf'); if (p) p.classList.remove('open'); }
  function placeMore() {
    var tb = $('tools'), p = $('scsOvf'); if (!tb || !p) return;
    var b = tb.getBoundingClientRect().bottom + 4;
    p.style.top = b + 'px'; p.style.maxHeight = Math.max(160, window.innerHeight - b - 8) + 'px';
  }
  function mkBtn(id, icon, tip, fn) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.id = id; b.textContent = icon;
    b.setAttribute('data-tip', tip); b.setAttribute('aria-label', tip);
    b.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fn(); });
    return b;
  }
  function restore() {
    moved.forEach(function (m) {
      if (m.ph.parentNode && m.node.parentNode) m.ph.parentNode.replaceChild(m.node, m.ph);
      else if (m.ph.parentNode) m.ph.parentNode.removeChild(m.ph);
    });
    moved = [];
  }
  function fit() {
    queued = false;
    var tb = $('tools'); if (!tb || !tb.clientWidth) return;
    restore();
    var pin = $('scsPin'), pop = $('scsOvf');
    if (pin) pin.parentNode.removeChild(pin);
    if (pop) pop.parentNode.removeChild(pop);
    if (S.doc && tb.querySelector('button')) {
      pin = document.createElement('div'); pin.id = 'scsPin';
      pin.appendChild(mkBtn('tbSetBtn', '⚙', LL('Settings', 'সেটিংস'), function () { closeMore(); openSettings(); }));
      pin.appendChild(mkBtn('tbMoreBtn', '⋮', LL('More tools', 'আরও টুল'), function () {
        isOpen = !isOpen; $('scsOvf').classList.toggle('open', isOpen); if (isOpen) placeMore();
      }));
      pop = document.createElement('div'); pop.id = 'scsOvf';
      tb.appendChild(pin); tb.appendChild(pop);

      var list = [];
      [].forEach.call(tb.children, function (c) {
        if (c === pin || c === pop || c.id === 'tbSubRow') return;
        if (c.classList.contains('tbg')) [].push.apply(list, c.children); else list.push(c);
      });
      var limit = function () { var s = getComputedStyle(tb); return tb.getBoundingClientRect().right - parseFloat(s.paddingRight || 0) + 1; };
      var i = list.length;
      while (i-- > 0 && pin.getBoundingClientRect().right > limit()) {
        var n = list[i], ph = document.createComment('ovf');
        if (n.tagName === 'BUTTON' && !n.getAttribute('data-tip')) {
          var tip = n.getAttribute('title') || (n.querySelector('span') || {}).textContent;
          if (tip) n.setAttribute('data-tip', tip);
        }
        n.parentNode.replaceChild(ph, n);
        pop.insertBefore(n, pop.firstChild);
        moved.push({ node: n, ph: ph });
      }
      pop.insertBefore(mkBtn('scsOvfCfg', '⚙', LL('Settings', 'সেটিংস'), function () { closeMore(); openSettings(); }), pop.firstChild);
      pop.insertBefore(mkBtn('scsOvfHist', '🕘', LL('History', 'হিস্টোরি'), function () { closeMore(); showView('Archive'); }), pop.firstChild);
      /* a tool picked from the menu: let it act first, then close the menu */
      pop.addEventListener('click', function (e) { if (e.target.closest('button')) setTimeout(closeMore, 0); });
      if (isOpen) { pop.classList.add('open'); placeMore(); }
    }
    if (mo) mo.takeRecords();
  }
  function later() { if (queued) return; queued = true; setTimeout(fit, 0); }

  function wire() {
    var tb = $('tools'); if (!tb || tb.__scsFit) return; tb.__scsFit = 1;
    mo = new MutationObserver(function (records) {
      var real = records.some(function (r) {
        return [].concat([].slice.call(r.addedNodes), [].slice.call(r.removedNodes)).some(function (n) { return n.nodeType === 1 && n.id !== 'tbSubRow'; });
      });
      if (real) later();
    });
    mo.observe(tb, { childList: true });
    if (window.ResizeObserver) new ResizeObserver(later).observe(tb);
    window.addEventListener('resize', later);
  }
  var _renderTools = renderTools;
  renderTools = function () { closeMore(); var r = _renderTools.apply(this, arguments); wire(); later(); return r; };
  /* bold / italic / align stay highlighted when they sit inside the menu */
  if (typeof syncTb === 'function') {
    var _syncTb = syncTb;
    syncTb = function () {
      _syncTb.apply(this, arguments);
      var el = S.sel && S.doc ? findEl(S.sel) : null; if (!el) return;
      qsa('#scsOvf [data-tbk]').forEach(function (b) { b.classList.toggle('on', !!el[b.getAttribute('data-tbk')]); });
    };
  }
  document.addEventListener('pointerdown', function (e) { if (isOpen && !e.target.closest('#scsOvf,#tbMoreBtn')) closeMore(); }, true);
  wire(); later();
})();

/* বাম পাশের টুল (Header, Text, Table …): দুই কলাম পুরো ধরে; উচ্চতায় না ধরলে বাকিগুলো নিচের ⋮ এ */
(function () {
  var lb = document.getElementById('leftbar'); if (!lb) return;
  var css = document.createElement('style');
  css.textContent =
    '#leftbar.c2{grid-template-columns:repeat(2,minmax(0,1fr))!important;width:108px!important}' +
    '#leftbar .lbb{min-width:0!important;max-width:100%;padding-left:1px!important;padding-right:1px!important}' +
    '#leftbar .lbb span{max-width:100%;overflow-wrap:anywhere;line-height:1.15}' +
    '@media (max-width:900px){#leftbar.c2{width:102px!important}#leftbar.c2 .lbb span{font-size:9px!important}}' +
    '#lbOvf{position:fixed;z-index:800;display:none;grid-template-columns:repeat(3,76px);gap:4px;max-width:calc(100vw - 12px);overflow-y:auto;background:var(--card);border:1px solid var(--line);border-radius:12px;box-shadow:0 10px 28px rgba(0,0,0,.25);padding:6px}' +
    '#lbOvf.open{display:grid}#leftbar #lbMore{grid-column:1/-1;font-size:18px!important;font-weight:900;min-height:30px}';
  document.head.appendChild(css);

  var moved = [], open = false, mo, queued = false;
  function close() { open = false; var p = document.getElementById('lbOvf'); if (p) p.classList.remove('open'); }
  function place() {
    var p = document.getElementById('lbOvf'), m = document.getElementById('lbMore'); if (!p || !m) return;
    var r = lb.getBoundingClientRect();
    p.style.left = Math.min(r.right + 4, window.innerWidth - p.offsetWidth - 6) + 'px';
    p.style.bottom = Math.max(6, window.innerHeight - m.getBoundingClientRect().bottom) + 'px';
    p.style.maxHeight = (window.innerHeight - 20) + 'px';
  }
  function fit() {
    queued = false;
    if (!lb.clientHeight) return;
    var pop = document.getElementById('lbOvf'), more = document.getElementById('lbMore');
    moved.forEach(function (n) { if (pop && n.parentNode === pop) lb.insertBefore(n, pop); });
    moved = [];
    if (pop) pop.parentNode.removeChild(pop);
    if (more) more.parentNode.removeChild(more);
    var items = [].slice.call(lb.children);
    if (lb.scrollHeight > lb.clientHeight + 1) {
      more = document.createElement('button'); more.type = 'button'; more.id = 'lbMore'; more.className = 'lbb'; more.textContent = '⋮';
      more.title = S.lang === 'bn' ? 'আরও টুল' : 'More tools';
      more.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open = !open; document.getElementById('lbOvf').classList.toggle('open', open); if (open) place(); });
      pop = document.createElement('div'); pop.id = 'lbOvf';
      lb.appendChild(more); lb.appendChild(pop);
      var i = items.length;
      while (i-- > 1 && lb.scrollHeight > lb.clientHeight + 1) { pop.insertBefore(items[i], pop.firstChild); moved.unshift(items[i]); }
      pop.addEventListener('click', function (e) { if (e.target.closest('button')) setTimeout(close, 0); });
      if (open) { pop.classList.add('open'); place(); }
    }
    mo.takeRecords();
  }
  function later() { if (queued) return; queued = true; setTimeout(fit, 0); }
  mo = new MutationObserver(later);
  mo.observe(lb, { childList: true });
  if (window.ResizeObserver) new ResizeObserver(later).observe(lb);
  window.addEventListener('resize', function () { close(); later(); });
  document.addEventListener('pointerdown', function (e) { if (open && !e.target.closest('#lbOvf,#lbMore')) close(); }, true);
  later();
})();

window.SCS_TOOLS_OWN = 1;   /* this app has its own toolbar menu (above) */
/* compact document list + title editing (assets/scs-doclist.js) */
(function () { var s = document.createElement('script'); s.src = '../../assets/scs-doclist.js?v=202612081000'; document.body.appendChild(s); })();
/* v74: keep formatting inside elements; autosave does not move the cursor */
(function () { var s = document.createElement('script'); s.src = '../../assets/scs-richtext.js?v=202612081500'; document.body.appendChild(s); })();

/* =====================================================================
 *  v70: সিগনেচারের নিচে তারিখ — ডান প্যানেলে প্রতিটি সিগনেচারের পাশে অন/অফ
 * ===================================================================== */
(function () {
  if (typeof nodeFor !== 'function' || typeof elSection !== 'function' || typeof S === 'undefined') return;
  var st = document.createElement('style');
  st.textContent = '.sigs .sp.hasd{display:flex;flex-direction:column;justify-content:flex-end!important;align-items:center}.sigs .sg.v2 .sp.hasd{align-items:flex-start}.sigs .sp.hasd img{max-height:46px;max-width:100%}' +
    '.sigs .sdt{display:flex;align-items:flex-end;gap:4px;width:100%;font-size:.85em;line-height:1.25;margin-top:3px;white-space:nowrap}.sigs .sg:not(.v2) .sdt{justify-content:center}' +
    '#stage .sigs .sdt[title]{cursor:pointer}#stage .sigs .sdt[title]:hover .dv{background:rgba(229,0,125,.08)}' +
    '.props .swrow{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;margin:4px 0;padding:5px 9px;border:1px solid var(--line,#d6dbe3);border-radius:9px;background:var(--card,#fff);color:inherit;font:inherit;font-size:12.5px;text-align:left;cursor:pointer}' +
    '.props .swrow:hover{border-color:#e5007d}.props .swrow small{opacity:.65;font-size:11px;margin-left:6px}' +
    '.props .sw{flex:none;width:36px;height:20px;border-radius:999px;background:#cbd5e1;position:relative;transition:background .15s}.props .sw:after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:left .15s}.props .sw.on{background:#16a34a}.props .sw.on:after{left:18px}';
  document.head.appendChild(st);

  var _nodeFor = nodeFor;
  nodeFor = function (el) {
    var d = _nodeFor.apply(this, arguments);
    var box = d && el && el.type === 'sig' && d.querySelector('.sigs');
    if (!box) return d;
    qsa('.sg', box).forEach(function (sgn, k) {
      var g = el.list[k] || {}, sp = sgn.querySelector('.sp');
      if (!sp || !g.sdt || !fmtDate(g.sdt)) return;
      sp.classList.add('hasd');
      sp.style.height = Math.max(parseInt(sp.style.height, 10) || 0, g.img ? 72 : 40) + 'px';
      sp.insertAdjacentHTML('beforeend', '<div class="sdt" data-sd="' + k + '"' + (S.ro ? '' : ' title="' + esc(L('Click to change the date', 'তারিখ বদলাতে ক্লিক করুন')) + '"') + '><span class="dl">Date:</span><span class="dv">' + esc(fmtDate(g.sdt)) + '</span></div>');
    });
    if (box.querySelector('.sp.hasd')) {   /* সব কলামের সই-এর জায়গা সমান, যেন নামগুলো এক লাইনে থাকে */
      var sps = qsa('.sp', box), mx = 0;
      sps.forEach(function (s) { mx = Math.max(mx, parseInt(s.style.height, 10) || 0); });
      sps.forEach(function (s) { s.style.height = mx + 'px'; });
    }
    return d;
  };

  /* সই-এর ছবি বসলে সেদিনের তারিখ নিজে বসে (অফ করা যায়) */
  function stampSig(el) { (el.list || []).forEach(function (g) { if (g && g.img && !g.sdt) g.sdt = todayISO(); }); }
  if (typeof mkSigEl === 'function') {
    var _mk = mkSigEl;
    mkSigEl = function () { var el = _mk.apply(this, arguments); stampSig(el); return el; };
  }
  if (DO.sigDefault) {
    var _def = DO.sigDefault;
    DO.sigDefault = function () { _def.apply(this, arguments); var el = curEl(); if (el && el.type === 'sig') { stampSig(el); afterEdit(true); } };
  }

  var _elSection = elSection;
  elSection = function (el) {
    var h = _elSection.apply(this, arguments);
    if (!el || el.type !== 'sig') return h;
    var rows = '';
    for (var i = 0; i < el.count; i++) {
      var g = el.list[i] || {}, who = g.title || g.name || '';
      rows += '<button type="button" class="swrow" data-do="sgSd' + i + '" role="switch" aria-checked="' + (g.sdt ? 'true' : 'false') + '"><span>📅 #' + (i + 1) + ' ' + esc(who || L('Signature', 'সিগনেচার')) + ' — ' + esc(L('Date', 'তারিখ')) + (g.sdt ? '<small>' + esc(fmtDate(g.sdt)) + '</small>' : '') + '</span><span class="sw' + (g.sdt ? ' on' : '') + '"></span></button>';
    }
    var at = h.indexOf('data-set="count"'), end = at >= 0 ? h.indexOf('</select>', at) : -1;
    if (end < 0) return h + '<div class="grp">' + rows + '</div>';
    return h.slice(0, end + 9) + '<label class="lab">' + esc(L('Date under signature', 'সইয়ের নিচে তারিখ')) + '</label>' + rows + h.slice(end + 9);
  };
  [0, 1, 2, 3].forEach(function (i) {
    DO['sgSd' + i] = function () {
      var el = curEl(); if (!el || el.type !== 'sig') return;
      if (!el.list[i]) el.list[i] = {};
      if (el.list[i].sdt) delete el.list[i].sdt; else el.list[i].sdt = todayISO();
      afterEdit(true);
    };
  });

  /* পেজে তারিখে ক্লিক = ক্যালেন্ডার থেকে বদল */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.sdt[data-sd]'); if (!b || S.ro) return;
    var node = b.closest('.el'), el = node && findEl(node.getAttribute('data-id')), g = el && el.list[+b.getAttribute('data-sd')]; if (!g) return;
    e.preventDefault(); e.stopPropagation();
    var r = b.getBoundingClientRect(), set = function (v) { if (!v) return; g.sdt = v; commit(); refresh(); };
    if (window.scsDatePop) { window.scsDatePop(r.left, r.bottom + 4, g.sdt || todayISO(), set); return; }
    var inp = document.createElement('input'); inp.type = 'date'; inp.value = g.sdt || todayISO();
    inp.style.cssText = 'position:fixed;left:' + Math.round(r.left) + 'px;top:' + Math.round(r.bottom) + 'px;width:1px;height:1px;opacity:0;z-index:5000';
    document.body.appendChild(inp);
    var done = function () { setTimeout(function () { if (inp.parentNode) inp.parentNode.removeChild(inp); }, 200); };
    inp.addEventListener('change', function () { set(inp.value); done(); });
    inp.addEventListener('blur', done);
    try { inp.focus(); if (inp.showPicker) inp.showPicker(); else inp.click(); } catch (er) { inp.click(); }
  }, true);
})();


/* =====================================================================
 *  v99 — PDF ফাইল মূল ফোল্ডার মেনুতে (Import ট্যাবে নয়)
 *  PDF ফাইল ডকুমেন্টের মতোই ফোল্ডার / সাব-ফোল্ডারে থাকে: খুলে দেখা, নাম বদল, ডাউনলোড, ডুপ্লিকেট, কপি, সরানো, ডিলিট।
 *  সার্ভার (adapter.gs) তালিকায় PDF কে kind:'pdf' সারি হিসেবে পাঠায়, তাই টিক দিয়ে একসাথে সরানো / ডিলিট এবং
 *  ফোল্ডার সরানো / নাম বদল / ডিলিটেও PDF সাথে যায়।
 * ===================================================================== */
(function () {
  if (typeof S === 'undefined' || typeof api !== 'function' || typeof renderCompanies !== 'function' || typeof qActs !== 'function') return;
  var PFX = 'submit-workorder/pdf/', MAXB = 50 * 1048576;
  var LL = function (en, bn) { return S.lang === 'bn' ? bn : en; };
  var isPdf = function (r) { return !!r && (r.kind === 'pdf' || /^pdf_/.test(String(r.id || ''))); };
  var rowOf = function (id) { return (S.list || []).filter(function (r) { return r.id === id; })[0]; };
  var title = function (r) { return String(r.title || r.subject || r.name || '').replace(/\.pdf$/i, '') || 'PDF'; };
  function fail(e) { try { hideLoad(); } catch (x) {} toast((e && e.message) || String(e), 'er', 6000); }
  function sync() { try { return reloadAll().then(function () { try { rerenderLists(); } catch (e) {} }); } catch (e) { try { reloadLists(); } catch (x) {} } }
  function newPath() { return PFX + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8) + '.pdf'; }
  function ask(msg, cur) { return (window.SCS && SCS.dialog) ? SCS.dialog('prompt', msg, cur) : Promise.resolve(window.prompt(msg, cur)); }

  var css = document.createElement('style'); css.id = 'pdfDocCss';
  css.textContent = '#impTabs{display:none!important}' +
    '#pfView{position:fixed;inset:0;z-index:9000;background:rgba(15,23,42,.92);display:flex;flex-direction:column}#pfView .pf-vh{display:flex;gap:8px;align-items:center;padding:8px 12px;color:#fff;flex-wrap:wrap}#pfView .pf-vh b{flex:1;min-width:140px;word-break:break-word}#pfView iframe{flex:1;border:0;width:100%;background:#fff}' +
    '.wsacts .pdfup,.wsbar-r .pdfup{white-space:nowrap}';
  document.head.appendChild(css);

  /* ---------- দেখা / ডাউনলোড ---------- */
  function viewer(r) {
    if (!(window.SCS && SCS.signedUrl)) return fail(new Error('Storage is not available'));
    var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    var w = mobile ? window.open('', '_blank') : null;   // মোবাইল ব্রাউজার ফ্রেমে PDF দেখায় না
    return SCS.signedUrl(r.path, 3600).then(function (u) {
      if (mobile) { if (w) w.location.href = u; else location.assign(u); return; }
      var o = document.getElementById('pfView'); if (o) o.remove();
      o = document.createElement('div'); o.id = 'pfView';
      o.innerHTML = '<div class="pf-vh"><b>📄 ' + esc(title(r)) + '</b><button type="button" class="btn sm" data-v="tab">↗ ' + esc(LL('New tab', 'নতুন ট্যাব')) + '</button><button type="button" class="btn sm pk" data-v="down">⬇ ' + esc(LL('Download', 'ডাউনলোড')) + '</button><button type="button" class="btn sm dn" data-v="x">✕ ' + esc(LL('Close', 'বন্ধ')) + '</button></div><iframe></iframe>';
      o.querySelector('iframe').src = u;
      o.addEventListener('click', function (e) { var b = e.target.closest('[data-v]'); if (!b) return; var k = b.getAttribute('data-v'); if (k === 'x') o.remove(); else if (k === 'tab') window.open(u, '_blank'); else download(r); });
      document.body.appendChild(o);
    }).catch(function (e) { if (w) w.close(); fail(e); });
  }
  function download(r) {
    toast(LL('Downloading…', 'ডাউনলোড হচ্ছে…'), 'ok');
    return SCS.download(r.path).then(function (blob) {
      var a = document.createElement('a'), u = URL.createObjectURL(blob);
      a.href = u; a.download = title(r) + '.pdf'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(u); }, 30000);
    }).catch(fail);
  }

  /* ---------- আপলোড (ফোল্ডার / সাব-ফোল্ডারে) ---------- */
  function upload(files, co, pj) {
    files = [].slice.call(files || []); if (!files.length) return;
    if (!(window.SCS && SCS.upload)) return fail(new Error('Storage is not available'));
    co = up(co || ''); pj = wsNorm(pj || '');
    var ok = 0, bad = [], chain = Promise.resolve();
    showLoad(LL('Uploading…', 'আপলোড হচ্ছে…'));
    files.forEach(function (f) {
      chain = chain.then(function () {
        if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') { bad.push(f.name + ' — ' + LL('not a PDF', 'পিডিএফ নয়')); return; }
        if (f.size > MAXB) { bad.push(f.name + ' — ' + LL('larger than 50 MB', '৫০ MB এর বেশি')); return; }
        var path = newPath();
        return SCS.upload(path, f, 'application/pdf').then(function () {
          return api('scsPdfAdd', { name: f.name.replace(/\.pdf$/i, ''), company: co, project: pj, size: f.size, path: path }).catch(function (e) { SCS.removeFile(path).catch(function () {}); throw e; });
        }).then(function () { ok++; }).catch(function (e) { bad.push(f.name + ' — ' + ((e && e.message) || e)); });
      });
    });
    return chain.then(function () {
      hideLoad();
      if (ok) { try { ensureReg20(co, pj); } catch (e) {} toast(LL(ok + ' PDF uploaded', ok + 'টা পিডিএফ আপলোড হয়েছে'), 'ok'); }
      if (bad.length) toast(bad.join(' | '), 'er', 9000);
      return sync();
    });
  }
  var pick = null;
  function pickFiles(cb) {
    if (!pick) {
      pick = document.createElement('input'); pick.type = 'file'; pick.accept = 'application/pdf,.pdf'; pick.multiple = true; pick.style.display = 'none';
      document.body.appendChild(pick);
      pick.addEventListener('change', function () { var f = [].slice.call(pick.files), cb2 = pick._cb; pick.value = ''; if (cb2) cb2(f); });
    }
    pick._cb = cb; pick.click();
  }

  /* ---------- কপি / ডুপ্লিকেট (নতুন ফাইল হিসেবে) ---------- */
  function copyTo(r, co, pj, suffix) {
    showLoad(LL('Copying…', 'কপি হচ্ছে…'));
    var np = newPath(), nco = up(co || ''), npj = wsNorm(pj || '');
    return SCS.download(r.path).then(function (blob) { return SCS.upload(np, blob, 'application/pdf'); })
      .then(function () {
        return api('scsPdfAdd', { name: title(r) + (suffix || ''), company: nco, project: npj, size: r.size, path: np }).catch(function (e) { SCS.removeFile(np).catch(function () {}); throw e; });
      })
      .then(function () { hideLoad(); try { ensureReg20(nco, npj); } catch (e) {} toast(suffix ? LL('Duplicated', 'ডুপ্লিকেট হয়েছে') : LL('Copied to ', 'কপি হয়েছে: ') + nco + (npj ? ' / ' + npj : ''), 'ok', 3500); return sync(); })
      .catch(fail);
  }

  /* ---------- PDF এর বাটনের কাজ ---------- */
  function act(a, r) {
    if (a === 'view') return viewer(r);
    if (a === 'pdf') return download(r);
    if (a === 'edit') {
      var mo = modal('<h3>✏ ' + esc(title(r)) + '</h3><div class="muted" style="margin-top:6px">' + esc(LL('A PDF is a finished file, so it cannot be typed into here. Download it, edit it in a PDF editor, then upload the edited file to replace this one — same folder, same name.', 'PDF একটা তৈরি ফাইল, এখানে সরাসরি লেখা যায় না। ডাউনলোড করে PDF এডিটরে এডিট করুন, তারপর এডিট করা ফাইল আপলোড করে এটার জায়গায় বসান — একই ফোল্ডার, একই নাম।')) + '</div>' +
        '<div style="display:grid;gap:8px;margin-top:12px"><button class="btn" data-pe="down">⬇ ' + esc(LL('1. Download to edit', '১. এডিটের জন্য ডাউনলোড')) + '</button><button class="btn pk" data-pe="rep">📎 ' + esc(LL('2. Replace with the edited PDF…', '২. এডিট করা PDF দিয়ে বদলান…')) + '</button><button class="btn" data-pe="ren">✏ ' + esc(LL('Only rename the title', 'শুধু টাইটেল বদলান')) + '</button></div>' +
        '<div class="foot"><button class="btn" data-pe="x">' + esc(LL('Cancel', 'বাতিল')) + '</button></div>');
      mo.box.addEventListener('click', function (e) {
        var b = e.target.closest('[data-pe]'); if (!b) return; var k = b.getAttribute('data-pe'); mo.close();
        if (k === 'down') return download(r);
        if (k === 'rep') return pickFiles(function (fs) {
          var f = fs && fs[0]; if (!f) return;
          if (!/\.pdf$/i.test(f.name) && f.type !== 'application/pdf') return fail(new Error(LL('Choose a PDF file', 'একটা PDF ফাইল বাছুন')));
          if (f.size > MAXB) return fail(new Error(LL('larger than 50 MB', '৫০ MB এর বেশি')));
          var path = newPath(); showLoad(LL('Replacing…', 'বদলানো হচ্ছে…'));
          SCS.upload(path, f, 'application/pdf').then(function () {
            return api('scsPdfReplace', r.id, path, f.size).catch(function (er) { SCS.removeFile(path).catch(function () {}); throw er; });
          }).then(function () { hideLoad(); toast(LL('File replaced', 'ফাইল বদলে গেছে'), 'ok'); return sync(); }).catch(fail);
        });
        if (k === 'ren') return ask(LL('PDF title', 'পিডিএফের টাইটেল'), title(r)).then(function (n) {
          if (n === null || n === undefined || !String(n).trim()) return;
          showLoad('…');
          return api('scsPdfRename', r.id, String(n)).then(function () { hideLoad(); toast(LL('Saved', 'সেভ হয়েছে'), 'ok'); return sync(); }).catch(fail);
        });
      });
      return;
    }
    if (a === 'dup') return copyTo(r, r.company, r.project, ' (copy)');
    if (a === 'copy') return pickGroupProject(LL('Copy “', 'কপি করুন “') + title(r) + LL('” to…', '” → কোথায়?'), function (co, pj) { copyTo(r, co, pj, ''); });
    if (a === 'move') {
      return pickGroupProject(LL('Move “', 'সরান “') + title(r) + LL('” to…', '” → কোথায়?'), function (co, pj) {
        co = up(co); pj = wsNorm(pj || ''); showLoad('…');
        api('moveQuotations', JSON.stringify([r.id]), co, pj, '').then(function () { hideLoad(); try { ensureReg20(co, pj); } catch (e) {} toast(LL('Moved to ', 'সরানো হয়েছে: ') + co + (pj ? ' / ' + pj : ''), 'ok', 3500); return sync(); }).catch(fail);
      });
    }
    if (a === 'del') {
      return confirmBox(LL('Delete this PDF? You can restore it from Trash.', 'এই পিডিএফ ডিলিট করবেন? ট্র্যাশ থেকে ফেরত আনা যাবে।') + ' — ' + title(r), LL('Delete', 'ডিলিট'), true).then(function (ok) {
        if (!ok) return;
        showLoad('…');
        api('deleteQuotation', r.id, '').then(function () { hideLoad(); toast(LL('Deleted', 'ডিলিট হয়েছে'), 'ok'); return sync(); }).catch(fail);
      });
    }
  }

  /* ---------- ডকুমেন্টের তালিকার সাথে জোড়া ---------- */
  var _qa = qActs;
  qActs = function (r) {
    if (!isPdf(r)) return _qa.apply(this, arguments);
    var b = function (a, ico, lab, cls) { return '<button class="btn sm ' + (cls || '') + '" data-ar="' + a + '" data-id="' + esc(r.id) + '" title="' + esc(lab) + '">' + ic(ico) + '</button>'; };
    return '<div class="acts">' + b('view', 'eye', LL('Open', 'খুলুন')) + b('edit', 'pen', LL('Rename', 'নাম বদল')) + b('pdf', 'pdf', LL('Download', 'ডাউনলোড')) +
      b('dup', 'copy', LL('Duplicate', 'ডুপ্লিকেট')) + b('copy', 'folder', LL('Copy to another folder', 'অন্য ফোল্ডারে কপি')) + b('move', 'move', LL('Move to another folder', 'অন্য ফোল্ডারে সরান')) +
      b('del', 'trash', LL('Delete', 'ডিলিট'), 'dn') + '</div>';
  };
  if (typeof archiveAction === 'function') {
    var _aa = archiveAction;
    archiveAction = function (a, id) { var r = rowOf(id); return isPdf(r) ? act(a, r) : _aa.apply(this, arguments); };
  }
  if (typeof openDoc === 'function') {
    var _od = openDoc;
    openDoc = function (id) { if (/^pdf_/.test(String(id || ''))) { var r = rowOf(id); return r ? viewer(r) : undefined; } return _od.apply(this, arguments); };
  }
  if (typeof uploadAll === 'function') {   /* ড্রাইভে আপলোড শুধু ডকুমেন্টের — PDF বাদ */
    var _ua = uploadAll;
    uploadAll = function () { var keep = S.list; S.list = (keep || []).filter(function (r) { return !isPdf(r); }); try { return _ua.apply(this, arguments); } finally { S.list = keep; } };
  }

  /* ---------- মূল মেনুতে "PDF ইম্পোর্ট" বাটন ---------- */
  function decorate() {
    var b = document.getElementById('companiesBody'); if (!b) return;
    if (!CV.co) {
      var acts = b.querySelector('.wsacts');
      if (acts && !acts.querySelector('[data-pdf="rootup"]')) acts.insertAdjacentHTML('afterbegin', '<button type="button" class="btn pdfup" data-pdf="rootup" title="' + esc(LL('Import PDF files into a folder', 'পিডিএফ ফাইল কোনো ফোল্ডারে ইম্পোর্ট করুন')) + '">⬆ ' + esc(LL('Import PDF', 'পিডিএফ ইম্পোর্ট')) + '</button>');
    } else if (CV.co !== '(NO COMPANY)') {
      var bar = b.querySelector('.wsbar-r');
      if (bar && !bar.querySelector('[data-pdf="up"]')) bar.insertAdjacentHTML('afterbegin', '<button type="button" class="btn sm pdfup" data-pdf="up" title="' + esc(LL('Import PDF into this folder', 'এই ফোল্ডারে পিডিএফ ইম্পোর্ট')) + '">⬆ ' + esc(LL('Import PDF', 'পিডিএফ ইম্পোর্ট')) + '</button>');
    }
    /* মোবাইল কার্ডে PDF এর জন্য "৳ 0.00" দেখানোর দরকার নেই */
    b.querySelectorAll('.qc input[data-sel^="pdf_"]').forEach(function (cb) {
      var card = cb.closest('.qc'); if (!card) return;
      [].slice.call(card.children).forEach(function (el) { if (el.getAttribute && /font-weight:700/.test(el.getAttribute('style') || '') && /^৳/.test(el.textContent.trim())) el.style.display = 'none'; });
    });
  }
  if (typeof wsAfter === 'function') {
    var _wa = wsAfter;
    wsAfter = function () { var o = _wa.apply(this, arguments); try { decorate(); } catch (e) {} return o; };
  }
  document.addEventListener('click', function (e) {
    var x = e.target.closest && e.target.closest('[data-pdf]'); if (!x) return;
    e.preventDefault(); e.stopPropagation();
    var k = x.getAttribute('data-pdf');
    if (k === 'up') { var co = CV.co, pj = CV.pj || ''; return pickFiles(function (f) { upload(f, co, pj); }); }
    if (k === 'rootup') return pickGroupProject(LL('Import PDF into which folder?', 'পিডিএফ কোন ফোল্ডারে রাখবেন?'), function (co, pj) { pickFiles(function (f) { upload(f, co, pj); }); });
  }, true);
  try { if (document.getElementById('companiesBody') && S.view === 'Companies') renderCompanies(); } catch (e) {}
})();

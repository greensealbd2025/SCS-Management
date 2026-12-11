/* SCS dates — loaded in every app (by scs-core.js, and by the bill editor frame)
 *  1) every <input type="date">  becomes  one box "24 Apr 2026" — type it (24 4 26 · 24/04/2026 · 24 apr · 24) or tap 📅
 *     (calendar: tap the month name for all months, the year for all years). data-selects = old [Day][Month][Year] boxes
 *     every <input type="month"> becomes  [Month name] [Year]
 *     the original input stays in the page (hidden) and keeps the ISO value, so existing code works unchanged
 *  2) every date shown on screen is written as  7 December 2026  (day, full month name, year)
 *     typed text, editable areas and the pages of a document are never touched; add data-nodate to skip a part
 *  - window.scsDatePop(x, y, iso, cb): small floating picker used by the bill editor's signature date */
(function () {
  if (window.__scsDP) return; window.__scsDP = 1;
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var pd = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function p2(n) { return ('0' + n).slice(-2); }
  function dim(y, m) { return new Date(y, m, 0).getDate(); }
  function isoParts(v) { var m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(v || ''); return m ? { y: +m[1], m: +m[2], d: m[3] ? +m[3] : 0 } : null; }
  function todayParts() { var n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }; }
  function css() {
    if (document.getElementById('scsdpCss')) return;
    var s = document.createElement('style'); s.id = 'scsdpCss';
    /* the three boxes share whatever room the form gives them; when it is too narrow they wrap, never spill out */
    s.textContent = '.scsdp{display:inline-flex;flex-wrap:wrap;gap:3px;align-items:center;vertical-align:middle;max-width:100%;min-width:0}.scsdp.full{display:flex;width:100%}' +
      '.scsdp select{appearance:auto;box-sizing:border-box;max-width:100%;cursor:pointer;font:inherit;color:inherit;padding-left:6px!important;padding-right:2px!important;margin:0}' +
      '.scsdp select option{color:#111;background:#fff}' +
      '.scsdp.plain select{padding:3px 4px;border:1px solid #cbd5e1;border-radius:6px;background:transparent}' +
      '.scsdp select.d{flex:1 1 3.5em;width:3.5em;min-width:3.5em}.scsdp select.m{flex:3 1 6.6em;width:6.6em;min-width:6.6em}.scsdp select.y{flex:1.4 1 4.6em;width:4.6em;min-width:4.6em}' +
      '.scsdp:not(.full) select{flex-grow:0}' +
      '.scsdt{display:inline-flex;flex-wrap:nowrap;align-items:center;gap:4px;min-width:0;max-width:100%;vertical-align:middle}.scsdt.full{display:flex;width:100%}.scsdt .scsdt-i{flex:1 1 auto;min-width:0;width:8.4em;font-variant-numeric:tabular-nums;cursor:text}.scsdt.full .scsdt-i{width:auto}' +
      '.scsdt.plain .scsdt-i{padding:4px 7px;border:1px solid #cbd5e1;border-radius:8px;background:transparent;color:inherit;font:inherit}.scsdt .scsdt-i:focus{outline:2px solid rgba(233,30,99,.45);outline-offset:1px}' +
      '.scsdt .scsdcb{transition:background .15s,transform .1s}.scsdt .scsdcb:hover{background:#fce7f3}.scsdt .scsdcb:active{transform:scale(.92)}.dark .scsdt .scsdcb,html.dark .scsdt .scsdcb{background:#1e293b;border-color:#334155;color:#f1f5f9}' +
      '#scsdcal{animation:scsdIn .14s ease-out;transform-origin:top left}@keyframes scsdIn{from{opacity:0;transform:translateY(-4px) scale(.97)}to{opacity:1;transform:none}}#scsdcal .gd button,#scsdcal .gm button,#scsdcal .gy button{transition:background .1s}' +
      '.scsdt .scsdt-i.bad{border-color:#e11d48!important;background:#fff1f2!important;color:#9f1239!important}.scsdt .scsdcb{padding:5px 8px;font-size:15px}' +
      '#scsdpop{position:fixed;z-index:2147483000;background:#fff;color:#111;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.28);padding:10px;font:13px/1.3 system-ui,sans-serif}' +
      '.scsdcb{border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#111;padding:2px 7px;cursor:pointer;font-size:14px;line-height:1.4;flex:0 0 auto}' +
      '#scsdcal{position:fixed;z-index:2147483000;background:#fff;color:#111;border:1px solid #cbd5e1;border-radius:14px;box-shadow:0 12px 36px rgba(0,0,0,.28);padding:10px;width:264px;font:13px/1.3 system-ui,sans-serif}' +
      '#scsdcal button{font:inherit;color:#111;border:0;background:transparent;border-radius:8px;cursor:pointer;padding:0}#scsdcal button:disabled{opacity:.3;cursor:default}' +
      '#scsdcal .hd{display:flex;gap:4px;align-items:center;margin-bottom:6px}#scsdcal .hd button{height:32px;min-width:32px;background:#f1f5f9;font-weight:700}#scsdcal .hd .ttl{flex:1;padding:0 4px;white-space:nowrap;font-size:12.5px}' +
      '#scsdcal .wk,#scsdcal .gd{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;text-align:center}#scsdcal .wk i{font-style:normal;font-size:11px;color:#64748b;padding:3px 0}' +
      '#scsdcal .gd button{height:32px}#scsdcal .gd button:hover:not(:disabled),#scsdcal .gm button:hover,#scsdcal .gy button:hover{background:#e0f2fe}#scsdcal .td{outline:1.5px solid #e91e63}' +
      '#scsdcal .on{background:#e91e63!important;color:#fff!important;font-weight:700}' +
      '#scsdcal .gm{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}#scsdcal .gm button{height:40px}' +
      '#scsdcal .gy{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;max-height:210px;overflow:auto;position:relative}#scsdcal .gy button{height:34px}' +
      '#scsdcal .ft{display:flex;justify-content:flex-end;gap:6px;margin-top:8px}#scsdcal .ft button{padding:6px 10px;border:1px solid #cbd5e1;background:#f8fafc}' +
      '#scsdpop .r{display:flex;gap:4px;margin-bottom:8px}#scsdpop select{padding:5px 6px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;background:#fff;color:#111}' +
      '#scsdpop button{padding:5px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;color:#111;font:inherit;cursor:pointer}#scsdpop button.pk{background:#0ea5e9;border-color:#0ea5e9;color:#fff}';
    document.head.appendChild(s);
  }
  function opts(first, from, to, label) { var h = '<option value="">' + first + '</option>', i; for (i = from; i <= to; i++) h += '<option value="' + i + '">' + (label ? label(i) : i) + '</option>'; return h; }
  function fill(dS, mS, yS, p, minY) {
    var t = todayParts(), y0 = Math.min(minY || 2010, p && p.y ? p.y : (minY || 2010)), y1 = Math.max(t.y + 10, p && p.y ? p.y : 0);
    if (dS) dS.innerHTML = opts('Day', 1, 31);
    mS.innerHTML = opts('Month', 1, 12, function (i) { return MON[i - 1]; });
    yS.innerHTML = opts('Year', y0, y1);
  }
  function show(dS, mS, yS, p) { if (dS) dS.value = p && p.d ? p.d : ''; mS.value = p ? p.m : ''; yS.value = p ? p.y : ''; }
  function read(dS, mS, yS) {
    var d = dS ? +dS.value : 0, m = +mS.value, y = +yS.value; if ((dS && !d) || !m || !y) return '';
    return dS ? y + '-' + p2(m) + '-' + p2(Math.min(d, dim(y, m))) : y + '-' + p2(m);
  }

  function enhance(inp) {
    if (inp.__dp || inp.hasAttribute('data-nodp') || !inp.parentNode) return;
    var type = inp.getAttribute('type'); if (type !== 'date' && type !== 'month') return;
    /* an invisible date box that only opens the browser calendar stays as it is */
    var cs = window.getComputedStyle ? getComputedStyle(inp) : null;
    if (cs && (cs.opacity === '0' || cs.visibility === 'hidden')) return;
    inp.__dp = 1; css();
    var monthOnly = type === 'month';
    var wide = inp.offsetWidth > 230 || /\bw-full\b|\bw-\[100%\]/.test(inp.className);
    /* v100: সব তারিখের ঘর = লেখা যায় এমন এক ঘর + 📅 ক্যালেন্ডার (পুরনো দিন/মাস/বছর ঘর চাইলে data-selects) */
    if (type === 'date' && !inp.hasAttribute('data-selects')) return typed(inp, wide);
    var w = document.createElement('span'); w.className = 'scsdp' + (wide ? ' full' : '');
    var cls = (inp.className || '').replace(/\bw-full\b|\bmax-w-\S+|\bw-\S+/g, '').trim();
    var mk = function (c) { var s = document.createElement('select'); s.className = c + ' ' + cls; s.setAttribute('aria-label', c === 'd' ? 'Day' : c === 'm' ? 'Month' : 'Year'); s.setAttribute('data-nodate', ''); return s; };
    if (!/\b(border|rounded)/.test(cls)) w.className += ' plain';
    var dS = monthOnly ? null : mk('d'), mS = mk('m'), yS = mk('y'), boxes = monthOnly ? [mS, yS] : [dS, mS, yS];
    boxes.forEach(function (s) { w.appendChild(s); });
    inp.parentNode.insertBefore(w, inp.nextSibling);
    var need = inp.required;
    inp.style.display = 'none'; inp.removeAttribute('required'); inp.__dpWrap = w;
    boxes.forEach(function (s) { s.required = need; });
    /* React keeps its own "value" property on the input — programmatic writes must still go through it */
    var own = Object.getOwnPropertyDescriptor(inp, 'value') || pd;
    var sync = function () {
      var p = isoParts(pd.get.call(inp));
      fill(dS, mS, yS, p, inp.hasAttribute('data-cal') ? 2000 : 0); show(dS, mS, yS, p);
      boxes.forEach(function (s) { s.disabled = !!(inp.disabled || inp.readOnly); });
    };
    Object.defineProperty(inp, 'value', { configurable: true, get: function () { return pd.get.call(inp); }, set: function (v) { own.set.call(inp, v); sync(); } });
    w.addEventListener('change', function (e) {
      e.stopPropagation();
      var v = read(dS, mS, yS), cur = pd.get.call(inp);
      if (v && dS) dS.value = isoParts(v).d;
      if (!v && boxes.some(function (s) { return s.value; })) return;   /* still choosing */
      if (v === cur) return;
      pd.set.call(inp, v);
      inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, true);
    w.addEventListener('input', function (e) { e.stopPropagation(); }, true);
    w.addEventListener('click', function (e) { e.stopPropagation(); });
    new MutationObserver(sync).observe(inp, { attributes: true, attributeFilter: ['disabled', 'readonly', 'value'] });
    /* data-cal: a 📅 button opens a calendar — day grid; tap the month name for all months, the year for all years */
    if (inp.hasAttribute('data-cal') && !monthOnly) {
      var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'scsdcb'; cb.textContent = '📅'; cb.title = 'Calendar'; cb.setAttribute('aria-label', 'Calendar'); cb.setAttribute('data-nodate', '');
      w.appendChild(cb);
      cb.addEventListener('click', function (e) {
        e.stopPropagation(); e.preventDefault();
        if (inp.disabled || inp.readOnly) return;
        openCal(cb, inp.getAttribute('min'), inp.getAttribute('max'), pd.get.call(inp), function (v) {
          if (v === pd.get.call(inp)) return;
          inp.value = v;
          inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
        });
      });
    }
    sync();
    if (wide) room(w);
  }
  /* ---------- data-typed: one box "24 Apr 2026" — type it (24 4 26, 24/04/2026, 24 apr, 24042026, just 24) or tap 📅 ---------- */
  function fmtTyped(v) { var p = isoParts(v); return p && p.d ? p2(p.d) + ' ' + MON[p.m - 1].slice(0, 3) + ' ' + p.y : ''; }
  function parseTyped(s) {
    s = String(s || '').trim().toLowerCase(); if (!s) return '';
    var t = todayParts(), d, m, y, q;
    if (/^\d{6}$|^\d{8}$/.test(s)) { d = +s.slice(0, 2); m = +s.slice(2, 4); y = +s.slice(4); }
    else if ((q = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s))) { y = +q[1]; m = +q[2]; d = +q[3]; }
    else {
      q = s.replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2').split(/[\s\/\-.,]+/).filter(Boolean);
      if (q.length < 1 || q.length > 3 || !/^\d{1,2}$/.test(q[0])) return null;
      d = +q[0]; m = t.m; y = t.y;
      if (q[1]) m = /^\d+$/.test(q[1]) ? +q[1] : (IDX[q[1].slice(0, 3)] + 1);
      if (q[2]) { if (!/^\d{2}$|^\d{4}$/.test(q[2])) return null; y = +q[2]; }
    }
    if (y < 100) y += 2000;
    if (!(m >= 1 && m <= 12) || !(y >= 1900 && y <= 2100) || !(d >= 1 && d <= dim(y, m))) return null;
    return y + '-' + p2(m) + '-' + p2(d);
  }
  function typed(inp, wide) {
    if (wide == null) wide = inp.offsetWidth > 230 || /\bw-full\b|\bw-\[100%\]/.test(inp.className);
    var icls = wide ? (inp.className || '') : (inp.className || '').replace(/\bw-full\b|\bmax-w-\S+|\bw-\S+/g, '').trim();
    /* "scsdp" রাখা হলো যাতে অ্যাপের পুরনো CSS (যেমন বিল এডিটরের #dpN+.scsdp) আগের মতো কাজ করে */
    var w = document.createElement('span'); w.className = 'scsdp scsdt' + (wide ? ' full' : '') + (/\b(border|rounded|inp|form-control)/.test(icls) ? '' : ' plain'); w.setAttribute('data-nodate', '');
    var tx = document.createElement('input'); tx.type = 'text'; tx.className = icls + ' scsdt-i';
    if (inp.style.cssText) tx.style.cssText = inp.style.cssText;
    tx.placeholder = 'DD Mon YYYY'; tx.autocomplete = 'off'; tx.setAttribute('data-scs-lib', 'no'); tx.setAttribute('inputmode', 'text');
    tx.title = 'Type: 24 4 2026 · 24/04/26 · 24 apr · 24 (this month) — or tap 📅. ↑ ↓ = next / previous day';
    var cb = document.createElement('button'); cb.type = 'button'; cb.className = 'scsdcb'; cb.textContent = '📅'; cb.title = 'Calendar'; cb.setAttribute('aria-label', 'Calendar');
    w.appendChild(tx); w.appendChild(cb);
    inp.parentNode.insertBefore(w, inp.nextSibling);
    tx.required = inp.required; inp.removeAttribute('required'); inp.style.display = 'none'; inp.__dpWrap = w;
    if (inp.placeholder) tx.placeholder = inp.placeholder;
    /* অ্যাপ যদি লুকানো ঘরে showPicker() / focus() ডাকে — নতুন ক্যালেন্ডার / লেখার ঘর খোলে */
    inp.showPicker = function () { setTimeout(function () { cb.click(); }, 0); };
    inp.focus = function () { try { tx.focus(); } catch (e) {} };
    var own = Object.getOwnPropertyDescriptor(inp, 'value') || pd;
    var bad = function (b) { tx.classList.toggle('bad', b); tx.setCustomValidity(b ? 'Date? e.g. 24 4 2026' : ''); };
    var sync = function () { if (document.activeElement !== tx || !tx.value) tx.value = fmtTyped(pd.get.call(inp)); bad(false); tx.disabled = cb.disabled = !!(inp.disabled || inp.readOnly); };
    Object.defineProperty(inp, 'value', { configurable: true, get: function () { return pd.get.call(inp); }, set: function (v) { own.set.call(inp, v); tx.value = fmtTyped(v); sync(); } });
    var put = function (v) {
      tx.value = fmtTyped(v); bad(false);
      if (v === pd.get.call(inp)) return;
      pd.set.call(inp, v);
      inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    };
    var commit = function () { var v = parseTyped(tx.value); if (v === null) { bad(true); return false; } put(v); return true; };
    tx.addEventListener('input', function (e) { e.stopPropagation(); if (tx.classList.contains('bad') && parseTyped(tx.value) !== null) bad(false); });
    tx.addEventListener('change', function (e) { e.stopPropagation(); commit(); });
    tx.addEventListener('blur', commit);
    tx.addEventListener('focus', function () { setTimeout(function () { try { tx.select(); } catch (e) {} }, 0); });
    tx.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { if (!commit()) e.preventDefault(); return; }
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault(); var p = isoParts(parseTyped(tx.value) || pd.get.call(inp)) || todayParts();
        var dt = new Date(p.y, p.m - 1, (p.d || 1) + (e.key === 'ArrowUp' ? 1 : -1));
        put(dt.getFullYear() + '-' + p2(dt.getMonth() + 1) + '-' + p2(dt.getDate())); tx.select();
      }
    });
    cb.addEventListener('click', function (e) {
      e.stopPropagation(); e.preventDefault();
      if (inp.disabled || inp.readOnly) return;
      openCal(tx, inp.getAttribute('min'), inp.getAttribute('max'), parseTyped(tx.value) || pd.get.call(inp), put);
    });
    new MutationObserver(sync).observe(inp, { attributes: true, attributeFilter: ['disabled', 'readonly'] });
    sync();
  }
  /* ---------- calendar popup (only for inputs marked data-cal) ---------- */
  function openCal(anchor, minIso, maxIso, curIso, cb) {
    css();
    var old = document.getElementById('scsdcal'); if (old) old.remove();
    var t = todayParts(), sel = isoParts(curIso), mn = isoParts(minIso), mx = isoParts(maxIso);
    var key = function (y, m, d) { return y * 10000 + m * 100 + d; };
    var kmin = mn && mn.d ? key(mn.y, mn.m, mn.d) : 0, kmax = mx && mx.d ? key(mx.y, mx.m, mx.d) : 99999999;
    var st = { y: (sel || t).y, m: (sel || t).m, mode: 'd' }, y0 = 2000, y1 = Math.max(t.y + 10, st.y);
    var el = document.createElement('div'); el.id = 'scsdcal'; el.setAttribute('data-nodate', '');
    document.body.appendChild(el);
    function draw() {
      var h = '<div class="hd"><button type="button" data-a="prev" aria-label="Previous">‹</button>' +
        '<button type="button" class="ttl" data-a="mon">' + MON[st.m - 1] + ' ▾</button><button type="button" class="ttl" data-a="yr">' + st.y + ' ▾</button>' +
        '<button type="button" data-a="next" aria-label="Next">›</button></div>';
      if (st.mode === 'd') {
        h += '<div class="wk"><i>Su</i><i>Mo</i><i>Tu</i><i>We</i><i>Th</i><i>Fr</i><i>Sa</i></div><div class="gd">';
        var first = new Date(st.y, st.m - 1, 1).getDay(), n = dim(st.y, st.m), i;
        for (i = 0; i < first; i++) h += '<span></span>';
        for (i = 1; i <= n; i++) {
          var k = key(st.y, st.m, i), off = k < kmin || k > kmax;
          h += '<button type="button" data-d="' + i + '"' + (off ? ' disabled' : '') + ' class="' + (sel && sel.y === st.y && sel.m === st.m && sel.d === i ? 'on ' : '') + (t.y === st.y && t.m === st.m && t.d === i ? 'td' : '') + '">' + i + '</button>';
        }
        h += '</div>';
      } else if (st.mode === 'm') {
        h += '<div class="gm">' + MON.map(function (nm, i) { return '<button type="button" data-m="' + (i + 1) + '" class="' + (i + 1 === st.m ? 'on' : '') + '">' + nm + '</button>'; }).join('') + '</div>';
      } else {
        h += '<div class="gy" id="scsdcalY">'; for (var y = y0; y <= y1; y++) h += '<button type="button" data-y="' + y + '" class="' + (y === st.y ? 'on' : '') + '">' + y + '</button>'; h += '</div>';
      }
      h += '<div class="ft"><button type="button" data-a="today">Today</button><button type="button" data-a="x">Cancel</button></div>';
      el.innerHTML = h;
      if (st.mode === 'y') { var on = el.querySelector('.gy .on'); if (on && on.scrollIntoView) { var box = el.querySelector('.gy'); box.scrollTop = on.offsetTop - box.clientHeight / 2 + 16; } }
    }
    function place() {
      var r = anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
      var x = Math.max(6, Math.min(r.left, innerWidth - w - 6)), y = r.bottom + 4; if (y + hh > innerHeight - 6) y = Math.max(6, r.top - hh - 4);
      el.style.left = x + 'px'; el.style.top = y + 'px';
    }
    var close = function () { el.remove(); document.removeEventListener('mousedown', away, true); document.removeEventListener('keydown', esc, true); };
    var away = function (e) { if (!el.contains(e.target) && e.target !== anchor) close(); };
    var esc = function (e) { if (e.key === 'Escape') close(); };
    el.addEventListener('click', function (e) {
      e.stopPropagation();
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      var a = b.getAttribute('data-a');
      if (a === 'x') return close();
      if (a === 'today') { var k2 = key(t.y, t.m, t.d); if (k2 < kmin || k2 > kmax) return; close(); return cb(t.y + '-' + p2(t.m) + '-' + p2(t.d)); }
      if (a === 'mon') { st.mode = st.mode === 'm' ? 'd' : 'm'; draw(); return; }
      if (a === 'yr') { st.mode = st.mode === 'y' ? 'd' : 'y'; draw(); return; }
      if (a === 'prev' || a === 'next') {
        var s = a === 'prev' ? -1 : 1;
        if (st.mode === 'y') { st.y = Math.max(y0, Math.min(y1, st.y + s * 12)); } else if (st.mode === 'm') st.y += s;
        else { st.m += s; if (st.m < 1) { st.m = 12; st.y--; } if (st.m > 12) { st.m = 1; st.y++; } }
        draw(); return;
      }
      if (b.hasAttribute('data-m')) { st.m = +b.getAttribute('data-m'); st.mode = 'd'; draw(); return; }
      if (b.hasAttribute('data-y')) { st.y = +b.getAttribute('data-y'); st.mode = 'd'; draw(); return; }
      if (b.hasAttribute('data-d')) { var dd = +b.getAttribute('data-d'); close(); cb(st.y + '-' + p2(st.m) + '-' + p2(dd)); }
    });
    draw(); place();
    setTimeout(function () { document.addEventListener('mousedown', away, true); document.addEventListener('keydown', esc, true); }, 0);
  }
  /* সরু দুই-তিন কলামের ফর্মে দিন-মাস-বছর ভেঙে নিচে নামত — তখন তারিখের ঘরটা পুরো সারি নেয় */
  function room(w) {
    var box = w.parentNode, grid = box && box.parentNode;
    if (!grid || grid.nodeType !== 1 || !window.getComputedStyle) return;
    var g = getComputedStyle(grid);
    if (g.display.indexOf('grid') < 0 || g.gridTemplateColumns.split(' ').length < 2) return;
    var n = box.clientWidth;
    if (n > 0 && n < 240) box.style.gridColumn = '1 / -1';
  }
  var PICK = 'input[type=date],input[type=month]';
  function scan(root) { if (!root.querySelectorAll) return; var l = root.querySelectorAll(PICK); for (var i = 0; i < l.length; i++) enhance(l[i]); }
  function drop(n) {
    if (n.nodeType !== 1) return;
    var list = n.tagName === 'INPUT' ? [n] : n.querySelectorAll ? [].slice.call(n.querySelectorAll('input')) : [];
    list.forEach(function (i) { if (i.__dpWrap && !i.isConnected && i.__dpWrap.parentNode) { i.__dpWrap.parentNode.removeChild(i.__dpWrap); i.__dp = 0; } });
  }

  /* ---------- 7 December 2026 ---------- */
  var SH = 'Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?';
  var NB = ' ';
  var IDX = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
  /* a date is never taken out of the middle of a code such as SCS/2026-12-07 or Q-07.12.2026 */
  var PRE = '(^|[^\\w/.\\-])', POST = '(?![\\w/]|[.\\-]\\d)';
  var RX_ISO = new RegExp(PRE + '((?:19|20)\\d\\d)-(\\d\\d)-(\\d\\d)' + POST, 'g');
  var RX_DMY = new RegExp(PRE + '(\\d{1,2})([./\\-])(\\d{1,2})\\3((?:19|20)\\d\\d)' + POST, 'g');
  var RX_DMON = new RegExp(PRE + '(\\d{1,2})([ \\u00a0\\-])(' + SH + ')\\.?,?\\3((?:19|20)\\d\\d|\\d\\d(?![\\d:]))' + POST, 'gi');
  var RX_MOND = new RegExp(PRE + '(' + SH + ')\\.? (\\d{1,2}), ((?:19|20)\\d\\d)' + POST, 'gi');
  var RX_MONY = new RegExp(PRE + '(' + SH + ')\\.?([ \\u00a0\\-]| ’| \')((?:19|20)\\d\\d)' + POST, 'gi');
  function month(name) { return IDX[String(name).slice(0, 3).toLowerCase()]; }
  function say(pre, d, mi, y) {
    if (mi < 0 || mi > 11 || !(d >= 1 && d <= 31)) return null;
    return pre + d + NB + MON[mi] + NB + y;
  }
  function longDates(s) {
    if (!/\d\d/.test(s)) return s;
    return s
      .replace(RX_ISO, function (all, pre, y, m, d, at, whole) { return /No:\s*$/.test(whole.slice(0, at + pre.length)) ? all : say(pre, +d, +m - 1, y) || all; })   /* "SCSWO No:2026-12-01" is a number, not a date */
      .replace(RX_DMY, function (all, pre, d, sep, m, y) { return say(pre, +d, +m - 1, y) || all; })
      .replace(RX_DMON, function (all, pre, d, sep, mon, y) { return say(pre, +d, month(mon), y.length === 2 ? '20' + y : y) || all; })
      .replace(RX_MOND, function (all, pre, mon, d, y) { return say(pre, +d, month(mon), y) || all; })
      .replace(RX_MONY, function (all, pre, mon, sep, y) { return pre + MON[month(mon)] + NB + y; });
  }
  window.scsLongDates = longDates;
  var SKIP = 'script,style,textarea,input,code,pre,svg,noscript,.el,.page,.pages,.scsdp,[contenteditable]:not([contenteditable="false"]),[data-nodate]';
  function textNode(t) {
    var p = t.parentNode; if (!p || p.nodeType !== 1) return;
    var v = t.nodeValue, out = longDates(v);
    if (out === v) return;
    /* an <option> without a value uses its text as the value */
    if (p.tagName === 'OPTION' && !p.hasAttribute('value')) return;
    if (p.closest(SKIP)) return;
    t.nodeValue = out;
  }
  function dates(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1 || (root.closest && root.closest(SKIP))) return;
    var w = root.ownerDocument.createTreeWalker(root, 4), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(textNode);
  }
  function watch(doc) {
    if (!doc || !doc.body || doc.__scsDates) return; doc.__scsDates = 1;
    dates(doc.body);
    new (doc.defaultView || window).MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') { textNode(m.target); continue; }
        for (var j = 0; j < m.addedNodes.length; j++) dates(m.addedNodes[j]);
      }
    }).observe(doc.body, { childList: true, subtree: true, characterData: true });
  }
  /* print windows and print frames get the same date style */
  function frame(f) {
    var go = function () { try { var d = f.contentDocument; if (d && d.body && !d.defaultView.__scsDP) watch(d); } catch (e) {} };
    f.addEventListener('load', go); setTimeout(go, 60);
  }
  var nativeOpen = window.open;
  window.open = function () {
    var win = nativeOpen.apply(this, arguments);
    if (win) setTimeout(function () { try { if (win.document && win.document.body && !win.__scsDP) dates(win.document.body); } catch (e) {} }, 80);
    return win;
  };

  function start() {
    scan(document); watch(document);
    [].forEach.call(document.querySelectorAll('iframe'), frame);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var a = ms[i].addedNodes, r = ms[i].removedNodes, j, n;
        for (j = 0; j < r.length; j++) drop(r[j]);
        for (j = 0; j < a.length; j++) {
          n = a[j]; if (n.nodeType !== 1) continue;
          if (n.tagName === 'INPUT') enhance(n); else scan(n);
          if (n.tagName === 'IFRAME') frame(n);
        }
        if (ms[i].type === 'attributes' && ms[i].target.tagName === 'INPUT') enhance(ms[i].target);
      }
    }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['type'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* floating picker: scsDatePop(x, y, 'YYYY-MM-DD', function (iso) {}) */
  window.scsDatePop = function (x, y, iso, cb) {
    css(); var old = document.getElementById('scsdpop'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'scsdpop'; el.setAttribute('data-nodate', '');
    el.innerHTML = '<div class="r"><select class="d"></select><select class="m"></select><select class="y"></select></div><div style="display:flex;gap:6px;justify-content:flex-end"><button data-a="t">Today</button><button data-a="x">Cancel</button><button class="pk" data-a="o">OK</button></div>';
    document.body.appendChild(el);
    var dS = el.querySelector('.d'), mS = el.querySelector('.m'), yS = el.querySelector('.y'), p = isoParts(iso) || todayParts();
    fill(dS, mS, yS, p); show(dS, mS, yS, p);
    var r = el.getBoundingClientRect(); el.style.left = Math.max(6, Math.min(x, innerWidth - r.width - 6)) + 'px'; el.style.top = Math.max(6, Math.min(y, innerHeight - r.height - 6)) + 'px';
    var close = function () { el.remove(); document.removeEventListener('mousedown', away, true); };
    var away = function (e) { if (!el.contains(e.target)) close(); };
    setTimeout(function () { document.addEventListener('mousedown', away, true); }, 0);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return; var a = b.getAttribute('data-a');
      if (a === 't') { show(dS, mS, yS, todayParts()); return; }
      if (a === 'o') { var v = read(dS, mS, yS); if (!v) return; close(); cb(v); return; }
      close();
    });
  };
})();

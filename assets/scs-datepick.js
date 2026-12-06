/* SCS date picker: every <input type="date"> becomes  [Day] [Month name] [Year]
 *  - ordering is always day -> month -> year (the browser's own date box follows the phone/PC language)
 *  - the original input stays in the page (hidden) and keeps the ISO value, so existing code works unchanged
 *  - window.scsDatePop(x, y, iso, cb): small floating picker used by the bill editor's signature date */
(function () {
  if (window.__scsDP) return; window.__scsDP = 1;
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MS = MON.map(function (m) { return m.slice(0, 3); });
  var pd = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  function p2(n) { return ('0' + n).slice(-2); }
  function dim(y, m) { return new Date(y, m, 0).getDate(); }
  function isoParts(v) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || ''); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
  function todayParts() { var n = new Date(); return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() }; }
  function css() {
    if (document.getElementById('scsdpCss')) return;
    var s = document.createElement('style'); s.id = 'scsdpCss';
    s.textContent = '.scsdp{display:inline-flex;gap:3px;align-items:center;vertical-align:middle;max-width:100%}.scsdp.full{display:flex;width:100%}' +
      '.scsdp select{appearance:auto;min-width:0;cursor:pointer;font:inherit;color:inherit}' +
      '.scsdp select option{color:#111;background:#fff}' +
      '.scsdp.plain select{padding:3px 4px;border:1px solid #cbd5e1;border-radius:6px;background:transparent}' +
      '.scsdp .d{flex:0 0 auto;width:3.4em}.scsdp .m{flex:1 1 auto;min-width:5.2em}.scsdp .y{flex:0 0 auto;width:4.8em}' +
      '#scsdpop{position:fixed;z-index:2147483000;background:#fff;color:#111;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 12px 36px rgba(0,0,0,.28);padding:10px;font:13px/1.3 system-ui,sans-serif}' +
      '#scsdpop .r{display:flex;gap:4px;margin-bottom:8px}#scsdpop select{padding:5px 6px;border:1px solid #cbd5e1;border-radius:6px;font:inherit;background:#fff;color:#111}' +
      '#scsdpop button{padding:5px 10px;border:1px solid #cbd5e1;border-radius:6px;background:#f8fafc;color:#111;font:inherit;cursor:pointer}#scsdpop button.pk{background:#0ea5e9;border-color:#0ea5e9;color:#fff}';
    document.head.appendChild(s);
  }
  function fill(dS, mS, yS, p) {
    var t = todayParts(), y0 = Math.min(2010, p && p.y ? p.y : 2010), y1 = Math.max(t.y + 10, p && p.y ? p.y : 0), i, o;
    dS.innerHTML = '<option value="">Day</option>'; for (i = 1; i <= 31; i++) dS.innerHTML += '<option value="' + i + '">' + i + '</option>';
    mS.innerHTML = '<option value="">Month</option>'; for (i = 0; i < 12; i++) mS.innerHTML += '<option value="' + (i + 1) + '">' + MS[i] + '</option>';
    yS.innerHTML = '<option value="">Year</option>'; for (i = y0; i <= y1; i++) yS.innerHTML += '<option value="' + i + '">' + i + '</option>';
  }
  function show(dS, mS, yS, p) { dS.value = p ? p.d : ''; mS.value = p ? p.m : ''; yS.value = p ? p.y : ''; }
  function read(dS, mS, yS) {
    var d = +dS.value, m = +mS.value, y = +yS.value; if (!d || !m || !y) return '';
    d = Math.min(d, dim(y, m)); return y + '-' + p2(m) + '-' + p2(d);
  }

  function enhance(inp) {
    if (inp.__dp || inp.type !== 'date' || inp.hasAttribute('data-nodp')) return; inp.__dp = 1;
    css();
    var wide = inp.offsetWidth > 190 || /\bw-full\b|\bw-\[100%\]/.test(inp.className);
    var w = document.createElement('span'); w.className = 'scsdp' + (wide ? ' full' : '');
    var cls = (inp.className || '').replace(/\bw-full\b/g, '').trim();
    var mk = function (c) { var s = document.createElement('select'); s.className = c + ' ' + cls; s.setAttribute('aria-label', c === 'd' ? 'Day' : c === 'm' ? 'Month' : 'Year'); return s; };
    if (!/\b(border|rounded)/.test(cls)) w.className += ' plain';
    var dS = mk('d'), mS = mk('m'), yS = mk('y'); w.appendChild(dS); w.appendChild(mS); w.appendChild(yS);
    inp.parentNode.insertBefore(w, inp.nextSibling); inp.style.display = 'none'; inp.removeAttribute('required');
    var setNative = function (v) { pd.set.call(inp, v); };
    var sync = function () {
      var p = isoParts(pd.get.call(inp));
      fill(dS, mS, yS, p); show(dS, mS, yS, p);
      dS.disabled = mS.disabled = yS.disabled = !!inp.disabled;
    };
    Object.defineProperty(inp, 'value', { configurable: true, get: function () { return pd.get.call(inp); }, set: function (v) { setNative(v); sync(); } });
    w.addEventListener('change', function (e) {
      e.stopPropagation();
      var v = read(dS, mS, yS), cur = pd.get.call(inp);
      if (v) { var p = isoParts(v); dS.value = p.d; }
      if (v === cur) return;
      setNative(v);
      inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    }, true);
    sync();
  }
  function scan(root) { var l = (root || document).querySelectorAll ? (root || document).querySelectorAll('input[type=date]') : []; for (var i = 0; i < l.length; i++) enhance(l[i]); }
  function start() {
    scan(document);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) { var a = ms[i].addedNodes; for (var j = 0; j < a.length; j++) { var n = a[j]; if (n.nodeType !== 1) continue; if (n.tagName === 'INPUT') enhance(n); else scan(n); } }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  /* floating picker: scsDatePop(x, y, 'YYYY-MM-DD', function (iso) {}) */
  window.scsDatePop = function (x, y, iso, cb) {
    css(); var old = document.getElementById('scsdpop'); if (old) old.remove();
    var el = document.createElement('div'); el.id = 'scsdpop';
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

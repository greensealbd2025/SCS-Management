/* =====================================================================
 *  SCS — ডকুমেন্ট এডিটর: ঘরের ভেতরের লেখা ও সাজ ঠিক রাখা (v74)
 *  Quotation · Workspace · Submit Workorder · Bill & Measurement
 *   ১) Terms, শিরোনাম, সই, "কথায়", হেডারের লেবেল — এখানে করা বোল্ড / ইটালিক / রং / নতুন লাইন এখন থেকে যায়
 *   ২) অটো-সেভ লেখার মাঝে কার্সর বের করে দেয় না
 *   ৩) লেখার মাঝে পেজ নতুন করে আঁকা হলে আগে লেখাটা জমা হয়
 * ===================================================================== */
(function () {
  if (window.__scsRich || typeof S === 'undefined' || typeof nodeFor !== 'function' ||
      typeof ceAttr !== 'function' || typeof onFocusOut !== 'function' || typeof sanitize !== 'function') return;
  window.__scsRich = 1;

  var FMT = /<(b|strong|i|em|u|s|strike|sub|sup|span|font|br|div|p)[\s>\/]/i;
  var norm = function (s) { return String(s == null ? '' : s).replace(/[​﻿]/g, '').replace(/\s+/g, ' ').trim(); };
  /* এই ঘরগুলোর সাজ আগে জমা হতো না ('html', হেডারের মান আর টেবিলের ঘর আগে থেকেই হয়) */
  function plainBind(b) { return !!b && b !== 'html' && !/^hf:.*:v$/.test(b); }
  function elOf(n) { var box = n && n.closest && n.closest('.el'); return box ? findEl(box.getAttribute('data-id')) : null; }
  function richOfNode(n) {
    var h = n.innerHTML, css = n.tagName === 'LI' ? n.getAttribute('style') : '';
    if (css) h = '<span style="' + css.replace(/"/g, "'") + '">' + h + '</span>';
    h = sanitize(h).replace(/[​﻿]/g, '');
    return FMT.test(h) ? h : '';
  }

  /* ---------------- ঘর থেকে সাজ তুলে ডকুমেন্টে রাখা ---------------- */
  function keepRich(n) {
    if (!n || !n.getAttribute || !S.doc || S.ro) return false;
    var bind = n.getAttribute('data-bind'); if (!plainBind(bind)) return false;
    var el = elOf(n); if (!el) return false;
    var rt = el.rt || {}, before = JSON.stringify(rt);
    if (bind === 'items') {
      var map = {}, old = rt.li || {}, from = parseInt(n.getAttribute('data-from'), 10), cnt = parseInt(n.getAttribute('data-cnt'), 10) || 0;
      if (!isNaN(from)) (el.items || []).forEach(function (s, i) { var k0 = norm(s); if ((i < from || i >= from + cnt) && old[k0]) map[k0] = old[k0]; });   // অন্য পেজে থাকা পয়েন্ট
      qsa('li', n).forEach(function (li) {
        var k = norm(li.innerText); if (!k) return;
        var h = richOfNode(li); if (h) map[k] = h; else delete map[k];
      });
      if (Object.keys(map).length) rt.li = map; else delete rt.li;
    } else {
      var h2 = richOfNode(n), t = norm(n.innerText);
      if (h2 && t) rt[bind] = { t: t, h: h2 }; else delete rt[bind];
    }
    if (JSON.stringify(rt) === before) return false;
    if (Object.keys(rt).length) el.rt = rt; else delete el.rt;
    return true;
  }

  /* ---------------- আঁকার সময় সাজ বসানো (দেখা / PDF / প্রিন্টেও) ---------------- */
  var _ceAttr = ceAttr;
  ceAttr = function (bind) { return ' data-rt="' + bind + '"' + _ceAttr.apply(this, arguments); };
  var _nodeFor = nodeFor;
  nodeFor = function (el) {
    var d = _nodeFor.apply(this, arguments);
    if (!d || !el || !el.rt) return d;
    var fill = function (h) { return typeof refFill === 'function' ? refFill(sanitize(h)) : sanitize(h); };
    qsa('[data-rt]', d).forEach(function (n) {
      var bind = n.getAttribute('data-rt');
      if (bind === 'items') {
        var map = el.rt.li; if (!map) return;
        qsa('li', n).forEach(function (li) { var h = map[norm(li.textContent)]; if (h) li.innerHTML = fill(h); });
      } else {
        var r = el.rt[bind];
        if (r && norm(r.t).toLowerCase() === norm(n.textContent).toLowerCase()) n.innerHTML = fill(r.h);   // লেখা অন্যভাবে বদলালে পুরনো সাজ বসে না
      }
    });
    return d;
  };

  /* ---------------- ঘরের বর্তমান লেখা ডকুমেন্টে জমা (ফোকাস না সরিয়ে) ---------------- */
  function bound() {
    var a = document.activeElement;
    return a && a.isContentEditable && a.getAttribute('data-bind') && a.closest('.el') ? a : null;
  }
  function modelOf(n) {
    var el = elOf(n), b = n.getAttribute('data-bind'); if (!el) return '';
    var p = b.split(':');
    return JSON.stringify(p[0] === 'hf' ? el.fields : p[0] === 'sg' ? el.list : [el[b]]);
  }
  function flush(n) {
    keepRich(n);
    onFocusOut({ target: n });
    if (n.getAttribute('data-from') != null) n.setAttribute('data-cnt', qsa('li', n).filter(function (li) { return norm(li.innerText); }).length);
    n.__scsModel = modelOf(n);
  }

  document.addEventListener('focusin', function (e) {
    var n = e.target;
    if (n && n.getAttribute && n.getAttribute('data-bind') && S.doc && elOf(n)) { n.__scsDoc = S.doc; n.__scsModel = modelOf(n); }
  }, true);

  /* অ্যাপের নিজের হ্যান্ডলারের আগে (capture): সাজ রাখা; শুধু সাজ বদলালেও সেভ হয় */
  document.addEventListener('focusout', function (e) {
    var n = e.target; if (!n || !n.getAttribute || !n.getAttribute('data-bind')) return;
    var changed = keepRich(n);
    setTimeout(function () {
      if (!S.doc || S.ro) return;
      if (changed) { commit(); scheduleRender(120); }
      if (S.dirty) { clearTimeout(S.asT); S.asT = setTimeout(autoSave, 500); }
    }, 0);
  }, true);

  /* লেখার মাঝে টুলবার ইত্যাদি থেকে পেজ আবার আঁকা হলে — আগে লেখাটা জমা */
  var flushing = false, _renderAll = renderAll;
  renderAll = function () {
    var a = !flushing && S.doc && !S.ro ? bound() : null;
    if (a && a.__scsDoc === S.doc && a.__scsModel === modelOf(a)) {   // undo বা অন্য কাজে লেখা বদলে থাকলে হাত দিই না
      flushing = true;
      try { flush(a); a.removeAttribute('data-bind'); } catch (e) { console.warn(e); }
      flushing = false;
    }
    return _renderAll.apply(this, arguments);
  };

  /* ---------------- অটো-সেভ কার্সর সরায় না ---------------- */
  function typingIn() {
    var a = document.activeElement;
    return a && a.isContentEditable && a.closest('#stage, #pages') ? a : null;
  }
  var lastInput = 0;
  document.addEventListener('input', function () {
    if (!S.doc || S.ro || !typingIn()) return;
    lastInput = Date.now();
    if (!S.dirty) { S.dirty = true; setSave('dirty'); }
    clearTimeout(S.asT); S.asT = setTimeout(autoSave, 3000);
  }, true);

  var _doSave = doSave;
  doSave = function (manual) {
    var a = !manual && S.doc && !S.ro ? typingIn() : null;
    if (!a) return _doSave.apply(this, arguments);
    var cell = a.classList.contains('ed');
    if (cell || Date.now() - lastInput < 2500) {   // এখনো লিখছেন — একটু পরে
      clearTimeout(S.asT); S.asT = setTimeout(autoSave, cell ? 2000 : 2600);
      return Promise.resolve(false);
    }
    if (a.getAttribute('data-bind')) flush(a);
    var keepBlur = blurEditing;
    blurEditing = function () {};
    try { return _doSave.apply(this, arguments); } finally { blurEditing = keepBlur; }
  };

  /* অন্য কেউ সেভ করলে লেখার মাঝখানে ডকুমেন্ট নতুন করে খোলা হয় না */
  if (typeof reloadDocSilent === 'function') {
    var _reload = reloadDocSilent;
    reloadDocSilent = function (id) {
      if (typingIn()) { setTimeout(function () { if (S.doc && S.doc.id === id && !S.dirty) reloadDocSilent(id); }, 4000); return; }
      return _reload.apply(this, arguments);
    };
  }

  /* সার্ভার দেরি করলে ইংরেজি ডাটাবেস-বার্তার বদলে সহজ কথা (সেভ নিজে আবার চেষ্টা করে) */
  if (typeof toast === 'function') {
    var _toast = toast;
    toast = function (msg, kind, ms) {
      if (/statement timeout/i.test(String(msg))) msg = S.lang === 'bn' ? 'সার্ভার দেরি করছে — একটু পরে আবার চেষ্টা হবে' : 'The server is slow — will try again shortly';
      return _toast.call(this, msg, kind, ms);
    };
  }
})();

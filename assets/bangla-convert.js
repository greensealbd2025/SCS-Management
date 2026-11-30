/* =====================================================================
 *  SCS — বিজয় (ANSI / SutonnyMJ) → ইউনিকোড রূপান্তর (Quotation ও Workspace)
 *  ব্যবহার: লেখা সিলেক্ট করুন → পাশে ভেসে ওঠা "অ ANSI → ইউনিকোড" বাটন চাপুন
 *  (সিলেক্ট না করলে ⚙ মেনুর "বিজয় → ইউনিকোড" দিয়ে যে ঘরে লিখছেন তার পুরো লেখা)
 *  রূপান্তরের নিয়ম: খোলা-উৎস লাইব্রেরি bijoy2unicode@1.0.2 (MIT) — প্রথমবার চাপলে লোড হয়
 * ===================================================================== */
(function () {
  if (window.__scsBnConv) return; window.__scsBnConv = 1;
  var LIB = 'https://cdn.jsdelivr.net/npm/bijoy2unicode@1.0.2/dist/index.js', lib = null;
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  function load() { return lib ? Promise.resolve(lib) : import(LIB).then(function (m) { lib = m; return m; }); }
  function msg(t) { if (window.SCS && SCS.toast) SCS.toast(t); else alert(t); }

  /* ভেসে ওঠা ছোট বাটন */
  var b = document.createElement('button');
  b.type = 'button'; b.id = 'scsBnConv';
  b.innerHTML = '<b style="font-size:13px">অ</b> ANSI → ' + T('Unicode', 'ইউনিকোড');
  b.title = T('Convert the selected Bijoy (ANSI / SutonnyMJ) text to Unicode', 'সিলেক্ট করা বিজয় (ANSI / SutonnyMJ) লেখা ইউনিকোডে রূপান্তর');
  b.style.cssText = 'position:fixed;z-index:2147483300;display:none;align-items:center;gap:5px;padding:5px 10px;border:0;border-radius:99px;background:#111827;color:#fff;font:700 12px system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.25);cursor:pointer';
  (document.body || document.documentElement).appendChild(b);

  var saved = null;   // { kind:'input', el, s, e } বা { kind:'range', range }
  function editable(el) { return el && (el.isContentEditable || /^(TEXTAREA)$/.test(el.tagName) || (el.tagName === 'INPUT' && /^(text|search|)$/i.test(el.type || ''))); }
  function place() {
    saved = null;
    var ae = document.activeElement, x = 0, y = 0;
    if (ae && (ae.tagName === 'TEXTAREA' || ae.tagName === 'INPUT') && editable(ae) && ae.selectionEnd > ae.selectionStart) {
      saved = { kind: 'input', el: ae, s: ae.selectionStart, e: ae.selectionEnd };
      var r0 = ae.getBoundingClientRect(); x = r0.left + 8; y = r0.top - 34;
    } else {
      var sel = window.getSelection();
      if (sel && sel.rangeCount && !sel.isCollapsed) {
        var rg = sel.getRangeAt(0), host = rg.commonAncestorContainer; host = host.nodeType === 1 ? host : host.parentElement;
        if (host && host.closest && host.closest('[contenteditable=""],[contenteditable="true"]')) {
          saved = { kind: 'range', range: rg.cloneRange() };
          var r1 = rg.getBoundingClientRect(); x = r1.left; y = r1.top - 34;
        }
      }
    }
    if (!saved) { b.style.display = 'none'; return; }
    b.style.left = Math.max(6, Math.min(x, window.innerWidth - 190)) + 'px';
    b.style.top = Math.max(6, y < 6 ? y + 60 : y) + 'px';
    b.style.display = 'inline-flex';
  }
  var tmr = null;
  document.addEventListener('selectionchange', function () { clearTimeout(tmr); tmr = setTimeout(place, 180); });
  document.addEventListener('keyup', function () { clearTimeout(tmr); tmr = setTimeout(place, 180); }, true);
  window.addEventListener('scroll', function () { b.style.display = 'none'; }, true);
  b.addEventListener('mousedown', function (e) { e.preventDefault(); });   // সিলেকশন যেন না হারায়

  function convertSaved(conv) {
    if (!saved) return false;
    if (saved.kind === 'input') {
      var el = saved.el, v = el.value, part = v.slice(saved.s, saved.e), out = conv(part);
      el.focus(); el.setSelectionRange(saved.s, saved.e);
      if (!document.execCommand || !document.execCommand('insertText', false, out)) { el.value = v.slice(0, saved.s) + out + v.slice(saved.e); }
      el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(saved.range);
    var txt = saved.range.toString(), res = conv(txt);
    var host = saved.range.commonAncestorContainer; host = host.nodeType === 1 ? host : host.parentElement;
    var ok = document.execCommand && document.execCommand('insertText', false, res);   // আন্ডু করা যায়
    if (!ok) { saved.range.deleteContents(); saved.range.insertNode(document.createTextNode(res)); }
    var ed = host && host.closest ? host.closest('[contenteditable=""],[contenteditable="true"]') : null;
    if (ed) ed.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }
  b.addEventListener('click', function () {
    var keep = saved; b.style.display = 'none';
    if (!keep) return;
    saved = keep;
    msg(T('Converting…', 'রূপান্তর হচ্ছে…'));
    load().then(function (m) {
      var conv = function (s) { return m.convertBijoyToUnicode(String(s || '')); };
      if (convertSaved(conv)) msg('✅ ' + T('Converted to Unicode. Ctrl+Z to undo.', 'ইউনিকোডে রূপান্তর হয়েছে। ফেরাতে Ctrl+Z।'));
    }).catch(function (e) { msg(T('Could not load the converter (internet needed): ', 'রূপান্তরের নিয়ম লোড হয়নি (ইন্টারনেট লাগবে): ') + (e && e.message || e)); });
  });

  /* ⚙ মেনু: সিলেক্ট ছাড়া — যে ঘরে কার্সর আছে তার পুরো লেখা */
  if (window.SCS) {
    SCS.gearExtras = SCS.gearExtras || [];
    var lastEd = null;
    document.addEventListener('focusin', function (e) { if (editable(e.target)) lastEd = e.target; });
    SCS.gearExtras.push({
      icon: 'অ',
      label: function () { return T('Bijoy (ANSI) → Unicode — whole box', 'বিজয় (ANSI) → ইউনিকোড — পুরো ঘর'); },
      run: function () {
        var el = lastEd;
        if (!el || !document.contains(el)) { msg(T('Click inside the text box first, or select some text.', 'আগে লেখার ঘরে ক্লিক করুন, অথবা লেখা সিলেক্ট করুন।')); return; }
        load().then(function (m) {
          if (el.isContentEditable) {
            var r = document.createRange(); r.selectNodeContents(el); saved = { kind: 'range', range: r };
          } else saved = { kind: 'input', el: el, s: 0, e: el.value.length };
          convertSaved(function (s) { return m.convertBijoyToUnicode(String(s || '')); });
          msg('✅ ' + T('Converted to Unicode. Ctrl+Z to undo.', 'ইউনিকোডে রূপান্তর হয়েছে। ফেরাতে Ctrl+Z।'));
        }).catch(function (e) { msg(String(e && e.message || e)); });
      }
    });
  }
})();

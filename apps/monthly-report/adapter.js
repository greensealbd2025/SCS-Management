/* SCS Monthly Report — Admin এর ভেতরে থাকলে শুধু Admin এর মেনু:
 *  রিপোর্ট বাছাই, মাস বাছাই আর রিপোর্টের ট্যাব সারি তখন দেখায় না (⊞ বাটনে আবার রিপোর্টে ফেরা যায়) */
(function () {
  var css = document.createElement('style');
  css.textContent = 'body.scs-mr-admin [data-mr-out]{display:none!important}' +
    // মোবাইলেও "ড্যাশবোর্ড" ও "অ্যাডমিন" লেখা দেখা যাবে (আসল অ্যাপে ফোনে শুধু আইকন থাকত)
    '@media (max-width:640px){#root button:has(>svg.lucide-layout-dashboard)>span,#root button:has(>svg.lucide-shield-check)>span{display:inline!important;white-space:nowrap}' +
    '#root div:has(>button>svg.lucide-layout-dashboard)>button{padding:6px 8px!important;gap:4px!important;font-size:11.5px!important}' +
    '#root div:has(>button>svg.lucide-layout-dashboard)>button>svg{width:14px!important;height:14px!important;flex:none}' +
    '#root button:has(>svg.lucide-file-spreadsheet){min-width:0!important;flex:1 1 0!important}}';
  document.head.appendChild(css);
  function mark() {
    var admin = [].some.call(document.querySelectorAll('h1'), function (h) { return /Admin Control|অ্যাডমিন নিয়ন্ত্রণ/.test(h.textContent); });
    document.body.classList.toggle('scs-mr-admin', admin);
    if (!admin) return;
    // Admin থেকে রিপোর্টে ফেরার বাটন (উপরের রিপোর্ট মেনু তখন লুকানো থাকে)
    var h1 = [].filter.call(document.querySelectorAll('h1'), function (h) { return /Admin Control|অ্যাডমিন নিয়ন্ত্রণ/.test(h.textContent); })[0];
    var head = h1 && h1.closest('div.flex');
    if (head && !document.querySelector('[data-mr-back]')) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-mr-back', '1');
      b.textContent = /অ্যাডমিন/.test(h1.textContent) ? '← রিপোর্টে ফিরুন' : '← Back to reports';
      b.style.cssText = 'margin-left:auto;border:0;border-radius:12px;padding:7px 12px;font-weight:700;font-size:12px;background:#fff;color:#0f172a;cursor:pointer;white-space:nowrap';
      b.onclick = function () {
        var nav = document.querySelector('nav'), first = nav && nav.querySelector('button');   // ⊞ ড্যাশবোর্ড বাটন
        if (first) first.click();
      };
      (head.parentElement || head).appendChild(b);
    }
    var strip = document.querySelector('.scs-nav-scroll');
    var row = strip && strip.closest('div.w-full.border-t'); if (row) row.setAttribute('data-mr-out', '1');
    document.querySelectorAll('select').forEach(function (s) {
      if (s.options.length === 12 && /January|জানুয়ারি/.test(s.options[0].text)) { var box = s.closest('div.flex') || s.parentElement; while (box && box.parentElement && !box.parentElement.matches('nav,header') && box.parentElement.children.length === 1) box = box.parentElement; if (box) box.setAttribute('data-mr-out', '1'); }
    });
    [].forEach.call(document.querySelectorAll('button'), function (b) {
      if (/All 10 Reports|সকল ১০টি রিপোর্ট/.test(b.textContent)) { var w = b.parentElement && b.parentElement.children.length <= 3 ? b.parentElement : b; w.setAttribute('data-mr-out', '1'); }
    });
  }
  var t = 0;
  try { new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; mark(); }, 40); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();

/* ইউজার পিন নেই: অ্যাকাউন্ট দিয়েই কাজ — ইউজার পিনের ঘর এলে নিজে থেকে পূরণ হয়ে এগিয়ে যায়
 *  (অ্যাডমিন পিনের ঘর আগের মতোই; লকড আগের মাসের নিয়মও আগের মতো — কে কী করেছে Activity Log এ থাকে) */
(function () {
  var ADMIN_ONLY = /Admin Security PIN|অ্যাডমিন নিরাপত্তা পিন|access Admin|অ্যাডমিন প্যানেলে|only the Admin PIN|শুধু অ্যাডমিন PIN|Warning 3\/3|সতর্কতা ৩\/৩|Change Admin PIN|অ্যাডমিন পিন পরিবর্তন|Current PIN|বর্তমান পিন|restore the admin PIN|অ্যাডমিন PIN-ও/i;
  var setVal = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  function box(inp) {
    var el = inp;
    while (el && el !== document.body) {
      var cs = getComputedStyle(el);
      if (cs.position === 'fixed') return el;
      el = el.parentElement;
    }
    return null;
  }
  function scan() {
    if (!window.SCS_ROLE) return;
    document.querySelectorAll('input[type=password]').forEach(function (inp) {
      if (inp.__scsAuto || !inp.offsetParent || inp.value) return;
      var b = box(inp); if (!b) return;
      if (ADMIN_ONLY.test(b.textContent || '')) return;
      inp.__scsAuto = 1;
      // মুছে ফেলা / রিসেট / রিস্টোর: নিজে থেকে এগোয় না — নিশ্চিত করতে যেকোনো ৪ সংখ্যা (পিন মনে রাখতে হয় না)
      if (/delete|ডিলিট|মুছ|reset|রিসেট|restore|রিস্টোর/i.test(b.textContent || '')) {
        inp.placeholder = (window.SCS && SCS.lang === 'bn') ? 'নিশ্চিত করতে যেকোনো ৪ সংখ্যা' : 'Any 4 digits to confirm';
        return;
      }
      setVal.call(inp, '0000');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      setTimeout(function () {
        if (!inp.isConnected) return;   // নিজে থেকেই এগিয়ে গেছে
        inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
        setTimeout(function () {
          if (!inp.isConnected) return;
          var btn = [].filter.call(b.querySelectorAll('button'), function (x) { return /Unlock|যাচাই|Confirm|নিশ্চিত|Verify|OK|Continue|এগিয়ে|প্রবেশ|Enter|Submit|সাবমিট/i.test(x.textContent) && !/Cancel|বাতিল|Close|বন্ধ/i.test(x.textContent); }).pop();
          if (btn) btn.click();
        }, 80);
      }, 60);
    });
  }
  var t = 0;
  try { new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; scan(); }, 30); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
})();

/* v37: অ্যাডমিনে রবীন্দ্র সংগীত ও অ্যাপস স্ক্রিপ্ট ট্যাব বাদ (লুকানো) */
(function () { var s = document.createElement('style'); s.textContent = '[data-scs-gone]{display:none!important}'; document.head.appendChild(s); })();

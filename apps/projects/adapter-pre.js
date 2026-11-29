/* SCS Projects — আগে-চলা অ্যাডাপ্টার: লগইন স্ক্রিন ছাড়া সরাসরি (SCS অ্যাকাউন্ট), ডিফল্ট ইংরেজি */
(function () {
  try {
    if (!sessionStorage.getItem('scs_pj_role')) sessionStorage.setItem('scs_pj_role', 'user');
    if (!/^scs-/.test(sessionStorage.getItem('scs_pj_tok') || '')) sessionStorage.setItem('scs_pj_tok', 'scs-user');
    if (!localStorage.getItem('scs_pj_lang')) localStorage.setItem('scs_pj_lang', 'en');
  } catch (e) {}
  // অ্যাপের নিজের গিয়ার (Settings · Export · Activity) -> SCS গিয়ার মেনুর ভেতরে (টপবারে একটাই সেটিংস)
  if (window.SCS && SCS.absorbButton && !/bill\.html$/.test(location.pathname)) SCS.absorbButton('header [data-a="gear"]', '⚙️', function () { return SCS.lang === 'bn' ? 'প্রজেক্ট সেটিংস · এক্সপোর্ট · লগ' : 'Projects settings · Export · Log'; });
  // v16: কালেকশন ফর্মে Collection অ্যাপের ব্যাংক অ্যাকাউন্টের তালিকা; Admin এর জন্য "Collection এর সাথে মেলানো"
  if (!/bill\.html$/.test(location.pathname)) {
    var loadAccts = function () {
      if (!window.google || !google.script || !google.script.run) return;
      google.script.run.withSuccessHandler(function (a) { window.__scsColAccts = a || []; }).scsColAccounts();
    };
    window.addEventListener('scs-app-loaded', function () { setTimeout(loadAccts, 1500); }, { once: true });
    /* Admin > "SCS Collection" ট্যাব: প্রজেক্টের কালেকশন নিজে থেকে Collection অ্যাপে যাবে কি না + এখনই সব পাঠানো */
    var COL = { on: null };
    var bnL = function () { return window.SCS && SCS.lang === 'bn'; };
    var Lx = function (en, bn) { return bnL() ? bn : en; };
    var reTab = function () { var t = document.querySelector('[data-a="atab"][data-v="col"]'); if (t) t.click(); };
    window.scsPjColTab = function () {
      if (COL.on === null) {
        COL.on = 'wait';
        google.script.run.withSuccessHandler(function (r) { COL.on = !!(r && r.on); reTab(); }).withFailureHandler(function () { COL.on = true; reTab(); }).scsPjAutoColGet();
      }
      var on = COL.on === true, wait = COL.on === 'wait';
      var card = 'rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 mb-3';
      return '<div class="' + card + '"><div class="text-sm font-black mb-1">🔗 ' + Lx('Collections go to SCS Collection automatically', 'কালেকশন নিজে থেকে SCS Collection এ যাবে') + '</div>' +
        '<p class="text-xs text-slate-500 mb-3">' + Lx('Every collection entered in a project goes to SCS Collection → Project Bill Collection (net amount, by date). Deleting a project does NOT remove its money there — delete it in SCS Collection by hand if needed.', 'প্রজেক্টে যেকোনো কালেকশন দিলে সেটা SCS Collection → Project Bill Collection এ চলে যায় (নিট টাকা, তারিখ অনুযায়ী)। প্রজেক্ট ডিলিট করলেও সেখানের টাকার হিসাব থেকে যায় — দরকার হলে Collection অ্যাপ থেকে হাতে মুছবেন।') + '</p>' +
        '<label class="flex items-center gap-2 text-sm font-bold cursor-pointer"><input type="checkbox" ' + (on ? 'checked ' : '') + (wait ? 'disabled ' : '') + 'onchange="scsPjColSet(this.checked)" class="w-4 h-4"> ' +
          (wait ? Lx('Loading…', 'লোড হচ্ছে…') : on ? Lx('ON — sends automatically', 'চালু — নিজে থেকে যায়') : Lx('OFF — nothing is sent', 'বন্ধ — কিছু যায় না')) + '</label></div>' +
        '<div class="' + card + '"><div class="text-sm font-black mb-1">📤 ' + Lx('Send all existing collections now', 'আগের সব কালেকশন এখনই পাঠান') + '</div>' +
        '<p class="text-xs text-slate-500 mb-3">' + Lx('For collections entered before. Entries already in SCS Collection with the same date, amount and name are linked, not duplicated. Nothing is deleted.', 'আগে দেওয়া কালেকশনের জন্য। SCS Collection এ একই তারিখ, একই টাকা আর একই নামের এন্ট্রি থাকলে নতুন বসে না — সেটার সাথেই যুক্ত হয়। কিছু মোছে না।') + '</p>' +
        '<button type="button" onclick="scsPjColSendAll()" class="px-4 py-2 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold cursor-pointer">📤 ' + Lx('Send all now', 'এখনই সব পাঠান') + '</button></div>';
    };
    window.scsPjColSet = function (on) {
      COL.on = 'wait'; reTab();
      google.script.run.withSuccessHandler(function (r) { COL.on = !!r.on; reTab(); })
        .withFailureHandler(function (e) { COL.on = null; reTab(); SCS.dialog('alert', e.message); }).scsPjAutoColSet(!!on);
    };
    window.scsPjColSendAll = function () {
      var bn = bnL();
      SCS.dialog('confirm', bn ? 'প্রজেক্টের সব কালেকশন SCS Collection এ পাঠানো হবে। একই এন্ট্রি দুবার বসবে না, কিছু মুছবে না।' : 'All project collections will be sent to SCS Collection. Nothing is duplicated or deleted.').then(function (ok) {
        if (!ok) return;
        google.script.run.withSuccessHandler(function (r) {
          SCS.dialog('alert', (bn ? 'হয়ে গেছে ✅\n\nমোট কালেকশন: ' : 'Done ✅\n\nCollections: ') + r.payments + (bn ? '\nআগের এন্ট্রির সাথে যুক্ত: ' : '\nLinked to existing: ') + r.linked +
            (bn ? '\nনতুন বসানো: ' : '\nNewly added: ') + r.added + (bn ? '\nআগে থেকেই ছিল: ' : '\nAlready there: ') + r.already);
        }).withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsSyncAllCollections();
      });
    };  }
  // আলাদা ট্যাবে বিল পাতা (bill.html): পিন লগইন ছাড়া সরাসরি
  if (/bill\.html$/.test(location.pathname) && !window.SCS_CTX) {
    window.SCS_CTX = { tok: 'scs-user', lang: (function () { try { return localStorage.getItem('scs_pj_lang') || 'en'; } catch (e) { return 'en'; } })() };
    var s = document.createElement('style'); s.textContent = '#login{display:none!important}'; document.head.appendChild(s);
  }
})();

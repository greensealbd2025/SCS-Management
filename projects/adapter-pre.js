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
        google.script.run.withSuccessHandler(function (s) { COL.on = true; COL.st = s; reTab(); }).withFailureHandler(function (e) { COL.on = true; COL.st = { payments: 0, inCollection: 0, readErr: e.message }; reTab(); }).scsPjColStatus();
      }
      var card = 'rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 mb-3';
      return '<div class="' + card + '"><div class="text-sm font-black mb-1">🔗 ' + Lx('Collections go to SCS Collection automatically', 'কালেকশন নিজে থেকে SCS Collection এ যায়') + '</div>' +
        '<p class="text-xs text-slate-500 mb-1">' + Lx('All project collections (old and new) go to SCS Collection → Project Bill Collection by themselves (net amount, by date) — no button needed.', 'প্রজেক্টের আগের ও নতুন সব কালেকশন নিজে থেকেই SCS Collection → Project Bill Collection এ যায় (নিট টাকা, তারিখ অনুযায়ী) — কোনো বাটন লাগে না।') + '</p>' +
        '<ul class="text-xs text-slate-500 list-disc ml-5 mb-0">' +
          '<li>' + Lx('Edited here → changes there too.', 'এখানে এডিট করলে সেখানেও বদলায়।') + '</li>' +
          '<li>' + Lx('Only the collection deleted here (project still exists) → removed there too.', 'শুধু কালেকশনটা এখানে মুছলে (প্রজেক্ট আছে) সেখান থেকেও যায়।') + '</li>' +
          '<li>' + Lx('Whole project deleted → its money stays in SCS Collection.', 'পুরো প্রজেক্ট ডিলিট করলে তার কালেকশনের টাকা SCS Collection এ থেকে যায়।') + '</li></ul></div>' +
        (COL.st ? '<div class="' + card + '"><div class="text-sm font-black mb-1">📊 ' + Lx('Status', 'অবস্থা') + '</div><div class="text-xs">' +
          Lx('Collections in projects: ', 'প্রজেক্টে কালেকশন: ') + '<b>' + COL.st.payments + '</b> · ' + Lx('In SCS Collection: ', 'SCS Collection এ আছে: ') + '<b style="color:' + (COL.st.inCollection >= COL.st.payments ? '#059669' : '#b45309') + '">' + COL.st.inCollection + '</b>' +
          (COL.st.inCollection < COL.st.payments ? '<div class="mt-1" style="color:#b45309">⏳ ' + Lx('The rest arrive when SCS Collection is opened.', 'বাকিগুলো SCS Collection অ্যাপ খুললেই চলে আসবে।') + '</div>' : '') +
          (COL.st.readErr ? '<div class="mt-1" style="color:#dc2626">⚠ ' + Lx('Cannot open SCS Collection: ', 'SCS Collection খোলা যাচ্ছে না: ') + String(COL.st.readErr).replace(/</g, '&lt;') + '</div>' : '') + '</div></div>' : '');
    };    window.scsPjColSet = function (on) {
      COL.on = 'wait'; reTab();
      google.script.run.withSuccessHandler(function (r) { COL.on = !!r.on; reTab(); })
        .withFailureHandler(function (e) { COL.on = null; reTab(); SCS.dialog('alert', e.message); }).scsPjAutoColSet(!!on);
    };
    /* v20: হুট করে চাপ লেগে যেন না যায় — আগে বাংলায় সতর্কবার্তা, তারপর অ্যাডমিন পিন */
    var askPinBox = function (bn) {
      return new Promise(function (res) {
        if (SCS.dialogCss) SCS.dialogCss();
        var d = document.createElement('div'); d.className = 'scs-dlg';
        d.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><div class="ic">🔐</div><div class="tx"><b>' + (bn ? 'অ্যাডমিন পিন দিন' : 'Enter the admin PIN') + '</b><br>' + (bn ? 'পিন দিলে তবেই পুরনো কালেকশনের টাকা পাঠানো হবে।' : 'The old collections are sent only after the PIN.') + '</div>' +
          '<input type="password" inputmode="numeric" autocomplete="off" maxlength="12" style="letter-spacing:6px;text-align:center;font-size:20px">' +
          '<div class="bt"><button type="button" class="n">' + (bn ? 'বাতিল' : 'Cancel') + '</button><button type="button" class="y">' + (bn ? 'পাঠান' : 'Send') + '</button></div></div>';
        var inp = d.querySelector('input'), done = function (v) { d.remove(); res(v); };
        d.querySelector('.n').onclick = function () { done(null); };
        d.querySelector('.y').onclick = function () { done(inp.value.trim() || null); };
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(inp.value.trim() || null); if (e.key === 'Escape') done(null); });
        document.body.appendChild(d); setTimeout(function () { inp.focus(); }, 30);
      });
    };
    window.scsPjColSendAll = function () {
      var bn = bnL();
      SCS.confirmBox('⚠️ সতর্কতা / Warning',
        'আপনি কিন্তু পুরনো (আগে দেওয়া) সব কালেকশনের টাকা SCS Collection অ্যাপে পাঠিয়ে দিচ্ছেন। একই এন্ট্রি দুবার বসবে না। একবার গেলে আর ফেরত আসবে না — Collection অ্যাপের হিসাব বদলে যাবে।\n\nআপনি কি রাজি?' +
        (bn ? '' : '\n\nYou are about to send ALL old project collections to SCS Collection. Do you agree?'),
        bn ? 'হ্যাঁ, আমি রাজি' : 'Yes, I agree', true).then(function (ok) {
        if (!ok) return null;
        return askPinBox(bn);
      }).then(function (pin) {
        if (!pin) return;
        google.script.run.withSuccessHandler(function (r) {
          COL.on = null; COL.st = null; setTimeout(reTab, 300);   // অবস্থা নতুন করে (কয়টা পৌঁছেছে)
          SCS.dialog('alert', (bn ? 'পাঠানোর জন্য তৈরি ✅\n\nমোট কালেকশন: ' : 'Ready to send ✅\n\nCollections: ') + r.payments + (bn ? '\nনতুন যোগ হলো: ' : '\nNewly queued: ') + r.queued +
            (bn ? '\n\nএখন SCS Collection অ্যাপ খুলুন — খুললেই সব টাকা সেখানে চলে আসবে। একবার এলে আর যাবে না (প্রজেক্টে ডিলিট করলেও); এডিট/ডিলিট Collection থেকে করবেন।'
                : '\n\nNow open the SCS Collection app — the money comes in as soon as it opens. Once there it stays (even if deleted in Projects); edit/delete it in Collection.'));
        }).withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsSyncAllCollections(pin);
      });
    };  }
  // আলাদা ট্যাবে বিল পাতা (bill.html): পিন লগইন ছাড়া সরাসরি
  if (/bill\.html$/.test(location.pathname) && !window.SCS_CTX) {
    window.SCS_CTX = { tok: 'scs-user', lang: (function () { try { return localStorage.getItem('scs_pj_lang') || 'en'; } catch (e) { return 'en'; } })() };
    var s = document.createElement('style'); s.textContent = '#login{display:none!important}'; document.head.appendChild(s);
  }
})();

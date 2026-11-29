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
    if (window.SCS) {
      SCS.gearExtras = SCS.gearExtras || [];
      SCS.gearExtras.push({
        icon: '🔗',
        label: function () { return SCS.lang === 'bn' ? 'সব কালেকশন Collection অ্যাপে পাঠান (একবার)' : 'Send all collections to SCS Collection (once)'; },
        show: function () { return SCS.role === 'admin' || !!(SCS.me && SCS.me.isSuper); },
        run: function () {
          var bn = SCS.lang === 'bn';
          SCS.dialog('confirm', bn ? 'প্রজেক্টের সব কালেকশন SCS Collection অ্যাপের "Project Bill Collection" এ পাঠানো হবে।\n\nআগে হাতে দেওয়া একই তারিখ, একই টাকা আর একই নামের এন্ট্রি থাকলে নতুন বসবে না — সেটার সাথেই যুক্ত হবে। কিছু মুছবে না।'
            : 'All project collections will be sent to SCS Collection → Project Bill Collection.\n\nEntries you already typed there with the same date, amount and name are linked instead of duplicated. Nothing is deleted.').then(function (ok) {
            if (!ok) return;
            google.script.run.withSuccessHandler(function (r) {
              SCS.dialog('alert', (bn ? 'হয়ে গেছে ✅\n\nমোট কালেকশন: ' : 'Done ✅\n\nCollections: ') + r.payments + (bn ? '\nআগের এন্ট্রির সাথে যুক্ত: ' : '\nLinked to existing entries: ') + r.linked +
                (bn ? '\nনতুন বসানো: ' : '\nNewly added: ') + r.added + (bn ? '\nআগে থেকেই যুক্ত ছিল: ' : '\nAlready linked: ') + r.already +
                (bn ? '\n\nCollection অ্যাপে কোনো প্রজেক্টের সাথে মেলেনি এমন এন্ট্রি: ' : '\n\nEntries in Collection that match no project: ') + r.unlinkedInCollection +
                (bn ? '\n(সেগুলো হাতে দেওয়া — দরকার না হলে Collection অ্যাপ থেকে মুছতে পারেন)' : '\n(typed by hand — delete them in SCS Collection if not needed)'));
            }).withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsSyncAllCollections();
          });
        }
      });
    }
  }
  // আলাদা ট্যাবে বিল পাতা (bill.html): পিন লগইন ছাড়া সরাসরি
  if (/bill\.html$/.test(location.pathname) && !window.SCS_CTX) {
    window.SCS_CTX = { tok: 'scs-user', lang: (function () { try { return localStorage.getItem('scs_pj_lang') || 'en'; } catch (e) { return 'en'; } })() };
    var s = document.createElement('style'); s.textContent = '#login{display:none!important}'; document.head.appendChild(s);
  }
})();

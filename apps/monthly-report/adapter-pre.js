/* SCS Monthly Report — আগে-চলা অ্যাডাপ্টার: অ্যাপের নিজের Settings বাটন SCS গিয়ারের ভেতরে (শুধু এই অ্যাপে) */
(function () {
  if (!window.SCS || !SCS.absorbButton) return;
  SCS.absorbButton('header button[title="Settings"], header button[title="সেটিংস"]', '📊',
    function () { return SCS.lang === 'bn' ? 'রিপোর্ট সেটিংস ও লগ' : 'Report settings & log'; });
})();
/* জাতীয় সংগীত এখন SCS Management এর হোম পেজ থেকে বাজে (সব অ্যাপে চলতে থাকে) — এই অ্যাপের নিজের গানের বাটন লুকানো */
(function () {
  if (!window.SCS || !SCS.hideMatch) return;
  SCS.hideMatch(function (b) { return /^play\b|^pause\b|music|গান|সংগীত/i.test((b.getAttribute('title') || '') + ' ' + (b.getAttribute('data-act') || '')); });
})();
/* v16: সব মাসের কেমিক্যাল সেলস কালেকশন SCS Collection অ্যাপে পাঠানো (একবার, Admin) */
(function () {
  if (!window.SCS) return;
  SCS.gearExtras = SCS.gearExtras || [];
  SCS.gearExtras.push({
    icon: '🔗',
    label: function () { return SCS.lang === 'bn' ? 'সব কালেকশন Collection অ্যাপে পাঠান (একবার)' : 'Send all collections to SCS Collection (once)'; },
    show: function () { return SCS.role === 'admin' || !!(SCS.me && SCS.me.isSuper); },
    run: function () {
      var bn = SCS.lang === 'bn';
      SCS.dialog('confirm', bn ? 'সব মাসের কেমিক্যাল সেলস কালেকশন SCS Collection অ্যাপের "Chemical Sales Collection" এ পাঠানো হবে।\n\nআগে হাতে দেওয়া একই তারিখ আর একই টাকার এন্ট্রি থাকলে নতুন বসবে না — সেটার সাথেই যুক্ত হবে। কিছু মুছবে না।'
        : 'All chemical sales collections (every month) will be sent to SCS Collection → Chemical Sales Collection.\n\nEntries already typed there with the same date and amount are linked instead of duplicated. Nothing is deleted.').then(function (ok) {
        if (!ok) return;
        google.script.run.withSuccessHandler(function (r) {
          SCS.dialog('alert', (bn ? 'হয়ে গেছে ✅\n\nমাস: ' : 'Done ✅\n\nMonths: ') + r.months + (bn ? '\nনতুন বসানো: ' : '\nNewly added: ') + r.added + (bn ? '\nআগের এন্ট্রির সাথে যুক্ত: ' : '\nLinked to existing entries: ') + r.linked +
            (bn ? '\nআগে থেকেই ঠিক ছিল: ' : '\nAlready up to date: ') + r.already + (bn ? '\n\nCollection অ্যাপে কোনো রিপোর্টের সাথে মেলেনি এমন এন্ট্রি: ' : '\n\nEntries in Collection matching no report collection: ') + r.unlinkedInCollection);
        }).withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsSyncAllChemCollections();
      });
    }
  });
})();

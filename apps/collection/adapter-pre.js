/* SCS Collection — আগে-চলা অ্যাডাপ্টার: ডিফল্ট ইংরেজি, লগইন স্ক্রিন ছাড়া সরাসরি, নিজের সেটিংস বাটন SCS গিয়ারে */
(function () {
  try {
    if (!localStorage.getItem('scs_col_lang')) localStorage.setItem('scs_col_lang', 'en');
    if (!sessionStorage.getItem('scs_col_role')) sessionStorage.setItem('scs_col_role', 'user');
  } catch (e) {}
  if (!window.SCS || !SCS.absorbButton) return;
  SCS.absorbButton('header [data-a="nav"][title*="Settings"], header [data-a="nav"][title*="সেটিংস"]', '💰',
    function () { return SCS.lang === 'bn' ? 'কালেকশন সেটিংস ও লগ' : 'Collection settings & log'; });
})();
/* v29: প্রজেক্টের কোনো কালেকশন না এলে চুপ থাকে না — অ্যাপ খুললেই কারণ দেখায় */
(function () {
  if (!window.SCS) return;
  var tries = 0;
  var iv = setInterval(function () {
    if (++tries > 40) return clearInterval(iv);
    if (!(window.google && google.script && google.script.run) || !document.querySelector('#root [data-a="nav"]')) return;
    clearInterval(iv);
    setTimeout(function () {
      google.script.run.withSuccessHandler(function (s) {
        if (!s) return;
        var miss = (s.pjTotal || 0) - (s.pjHave || 0) - (s.pjGone || 0), err = (s.err || []);
        if (!err.length && miss <= 0) return;
        var B = SCS.lang === 'bn';
        SCS.dialog('alert', '⚠ ' + (B ? 'প্রজেক্টের কালেকশন ঠিকমতো আসছে না' : 'Project collections are not arriving') +
          '\n\n' + (B ? 'প্রজেক্টে মোট: ' : 'In Projects: ') + (s.pjTotal || 0) + (B ? ' · এখানে আছে: ' : ' · here: ') + (s.pjHave || 0) +
          (err.length ? '\n\n' + err.join('\n') : '') + ((s.skipList || []).length ? '\n\n' + s.skipList.join('\n') : '') +
          '\n\n' + (B ? 'এই বার্তার ছবি তুলে পাঠান।' : 'Please send a photo of this message.'));
      }).withFailureHandler(function (e) { if (SCS.toast) SCS.toast('Projects: ' + e.message); }).scsColPullStatus();
    }, 5000);
  }, 1000);
})();
/* v26: প্রজেক্ট ও মান্থলি রিপোর্ট থেকে কালেকশন এখনই আনুন (অ্যাপ খুললে নিজে থেকেও আসে) — ফলাফল আর সমস্যা দেখায় */
(function () {
  if (!window.SCS) return;
  var bn = function () { return SCS.lang === 'bn'; };
  SCS.gearExtras = SCS.gearExtras || [];
  SCS.gearExtras.push({
    icon: '🔄',
    label: function () { return bn() ? 'প্রজেক্ট ও রিপোর্ট থেকে কালেকশন আনুন' : 'Bring collections from Projects & Report'; },
    run: function () {
      if (SCS.toast) SCS.toast(bn() ? 'আনা হচ্ছে…' : 'Bringing…');
      google.script.run.withSuccessHandler(function (r) {
        var B = bn(), m = (B ? 'হয়ে গেছে ✅\n\n' : 'Done ✅\n\n') +
          (B ? 'প্রজেক্ট থেকে নতুন এলো: ' : 'New from Projects: ') + (r.pj || 0) + (B ? ' (প্রজেক্টে মোট কালেকশন ' : ' (collections in Projects: ') + (r.pjTotal || 0) + ')\n' +
          (B ? 'মান্থলি রিপোর্ট থেকে নতুন: ' : 'New from Monthly Report: ') + (r.rp || 0) + (B ? ', আগের সাথে যুক্ত: ' : ', linked: ') + (r.rpLinked || 0) + (B ? ', বদলানো: ' : ', updated: ') + (r.rpUpd || 0) + (B ? ', বাদ: ' : ', removed: ') + (r.rpDel || 0) +
          (B ? ' (রিপোর্টে মোট ' : ' (in report: ') + (r.rpTotal || 0) + ')' +
          '\n' + (B ? 'প্রজেক্টের কালেকশন এখানে আছে: ' : 'Project collections here: ') + (r.pjHave || 0) + ' / ' + (r.pjTotal || 0) + (r.pjLinked ? (B ? ' (হাতে দেওয়া এন্ট্রির সাথে যুক্ত: ' : ' (linked to typed entries: ') + r.pjLinked + ')' : '') + (r.pjGone ? '\n' + (B ? 'আপনি এখান থেকে ডিলিট করেছেন, তাই আনা হয়নি: ' : 'Not brought (you deleted them here): ') + r.pjGone : '') +
          (r.pjUpd || r.pjDel ?'\n' + (B ? 'প্রজেক্ট থেকে বদলানো: ' : 'Updated from Projects: ') + (r.pjUpd || 0) + (B ? ', মোছা: ' : ', removed: ') + (r.pjDel || 0) : '') +
          (r.note ? '\n\nℹ️ ' + r.note : '') +
          (r.skip ? '\n\n' + (B ? 'ভুল তথ্যের জন্য বাদ: ' : 'Skipped (bad data): ') + r.skip + '\n' + (r.skipList || []).join('\n') : '') +
          ((r.err || []).length ? '\n\n⚠ ' + r.err.join('\n⚠ ') + '\n\n' + (B ? 'Supabase এ নতুন supabase/schema.sql Run করুন, আর অ্যাকাউন্টে এই অ্যাপের অ্যাক্সেস আছে কি না দেখুন।' : 'Run the latest supabase/schema.sql in Supabase and check app access.') : '') +
          '';
        SCS.dialog('alert', m).then(function () { location.reload(); });
      }).withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsColPullNow();
    }
  });
})();
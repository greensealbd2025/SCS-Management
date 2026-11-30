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
          (r.skip ? '\n\n' + (B ? 'ভুল তথ্যের জন্য বাদ: ' : 'Skipped (bad data): ') + r.skip + '\n' + (r.skipList || []).join('\n') : '') +
          ((r.err || []).length ? '\n\n⚠ ' + r.err.join('\n⚠ ') + '\n\n' + (B ? 'Supabase এ নতুন supabase/schema.sql Run করুন, আর অ্যাকাউন্টে এই অ্যাপের অ্যাক্সেস আছে কি না দেখুন।' : 'Run the latest supabase/schema.sql in Supabase and check app access.') : '') +
          (r.pjTotal && !r.pj && !(r.err || []).length ? '\n\n' + (B ? 'পুরনো প্রজেক্ট কালেকশন আনতে: Projects → Admin → বিল সেটিংস → SCS Collection → "এখনই সব পাঠান"।' : 'For old project collections: Projects → Admin → Bill settings → SCS Collection → "Send all now".') : '');
        SCS.dialog('alert', m).then(function () { location.reload(); });
      }).withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsColPullNow();
    }
  });
})();
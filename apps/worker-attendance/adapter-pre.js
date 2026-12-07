/* SCS Worker Attendance & Wage — আগে-চলা অ্যাডাপ্টার: ডিফল্ট ইংরেজি, নিজের সেটিংস বাটন SCS গিয়ারে */
(function () {
  try { if (!localStorage.getItem('lab_lang')) localStorage.setItem('lab_lang', 'en'); } catch (e) {}
  // মোবাইলেও অ্যাপের নাম দেখা যাবে (আসল অ্যাপ ছোট স্ক্রিনে নামটা লুকাতো)
  var s = document.createElement('style');
  s.textContent = '@media (max-width:480px){.scs-topbar .scs-tb-name{display:block!important;font-size:11.5px!important;line-height:1.1!important;white-space:normal!important;max-width:34vw}}';
  document.head.appendChild(s);
  // v66: অ্যাপের নিজের গিয়ারে শুধু আরেকটা অ্যাক্টিভিটি লগ ছিল — বাদ; লগ SCS ⚙ মেনুতে
  var hg = document.createElement('style'); hg.textContent = '.scs-gear-wrap:has([data-act="gear"]),header [data-act="gear"]{display:none!important}'; document.head.appendChild(hg);
})();
/* জাতীয় সংগীত এখন SCS Management এর হোম পেজ থেকে বাজে (সব অ্যাপে চলতে থাকে) — এই অ্যাপের নিজের গানের বাটন লুকানো */
(function () {
  if (!window.SCS || !SCS.hideMatch) return;
  SCS.hideMatch(function (b) { return /^play\b|^pause\b|music|গান|সংগীত/i.test((b.getAttribute('title') || '') + ' ' + (b.getAttribute('data-act') || '')); });
})();

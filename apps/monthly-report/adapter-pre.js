/* SCS Monthly Report — আগে-চলা অ্যাডাপ্টার: অ্যাপের নিজের Settings বাটন SCS গিয়ারের ভেতরে (শুধু এই অ্যাপে) */
(function () {
  if (!window.SCS || !SCS.absorbButton) return;
  SCS.absorbButton('header button[title="Settings"], header button[title="সেটিংস"]', '📊',
    function () { return SCS.lang === 'bn' ? 'রিপোর্ট সেটিংস (লোন কর্তন)' : 'Report settings (loan deduction)'; });
})();
/* জাতীয় সংগীত এখন SCS Management এর হোম পেজ থেকে বাজে (সব অ্যাপে চলতে থাকে) — এই অ্যাপের নিজের গানের বাটন লুকানো */
(function () {
  if (!window.SCS || !SCS.hideMatch) return;
  SCS.hideMatch(function (b) { return /^play\b|^pause\b|music|গান|সংগীত/i.test((b.getAttribute('title') || '') + ' ' + (b.getAttribute('data-act') || '')); });
})();
/* v25: কেমিক্যাল সেলস কালেকশন → SCS Collection এখন নিজে থেকে (অ্যাপ খুললেই সব মাস) — বাটন লাগে না */

/* v34: স্টোর / প্রিভিয়াস ডিউ / লোন / সিগনেচার সেটআপ এখন Admin Console থেকে (?scs_setup=… দিয়ে সেখান থেকেই খোলে) */
(function () {
  var m = location.search.match(/[?&]scs_setup=(store|prevdue|loan|sign)\b/);
  if (m) { window.__scsSetupWanted = m[1]; window.__scsLoanSetup = m[1] === 'loan'; return; }
  if (/[?&]scs_embed=admin\b/.test(location.search) && window.top !== window) window.__scsLoanSetup = true;
  var rx = /loan setup|লোন সেটআপ|previous due setup|প্রিভিয়াস ডিউ সেটআপ|store setup|স্টোর সেটআপ|signature setup|সিগনেচার সেটআপ/i, tm = null;
  function run() {
    [].forEach.call(document.querySelectorAll('button'), function (b) {
      if (b.closest('.scs-ui')) return;
      var s = (b.textContent || '').trim(), ttl = b.getAttribute('title') || '';
      if (window.__scsLoanSetup && /loan|লোন/i.test(s + ' ' + ttl)) return;   // কনসোলের অ্যাডমিনে লোন সেটআপ ট্যাব থাকবে
      if (/^💰 /.test(s)) return;                 // স্যালারি রিপোর্টের "এ মাসে কাটবে কি না" থাকে
      if ((s.length < 90 && rx.test(s) || /previous due setup|প্রিভিয়াস ডিউ সেটআপ|store setup|স্টোর সেটআপ|signature setup|সিগনেচার সেটআপ/i.test(ttl)) && b.style.display !== 'none') b.style.setProperty('display', 'none', 'important');
    });
  }
  function start() { run(); new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(run, 40); }).observe(document.body, { childList: true, subtree: true }); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
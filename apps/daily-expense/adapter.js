/* =====================================================================
 *  SCS Daily Expense — পেজ অ্যাডাপ্টার
 *  - পিন লগইন স্ক্রিন নেই: SCS অ্যাকাউন্ট দিয়ে সরাসরি অ্যাপ
 *  - লগআউট = SCS থেকে লগআউট
 *  - অ্যাপের নিজের "Settings" (অ্যাক্টিভিটি লগ) উপরে আলাদা না রেখে SCS সেটিংস মেনুর ভেতরে
 * ===================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = 'button[onclick="openSettings()"]{display:none!important}';
  document.head.appendChild(st);

  if (window.SCS) {
    SCS.gearExtras = SCS.gearExtras || [];
    SCS.gearExtras.push({
      icon: '📋',
      label: function () { return SCS.lang === 'bn' ? 'খরচের সেটিংস ও লগ' : 'Expense settings & log'; },
      show: function () { return typeof window.openSettings === 'function' && window.S && !!S.token; },
      run: function () { window.openSettings(); }
    });
  }

  // ভাউচার যার, শুধু সে বানাবে: নতুন খরচের পাতায় নিজের নাম নিজে থেকে বাছা, তালিকায় শুধু নিজে (Admin সবাইকে দেখে)
  var myId = function () { return window.SCS && SCS.me && SCS.me.profile ? String(SCS.me.profile.employee_id || '') : String(window.SCS_EMP_ID || ''); };
  var isAdm = function () { return (window.S && S.role === 'admin') || !!(window.SCS && SCS.me && SCS.me.isSuper); };
  window.scsExpMeId = myId;
  window.scsExpOnlyMe = function (id) { return isAdm() || !myId() || String(id).toLowerCase() === myId().toLowerCase(); };

  function enter() {
    if (!window.S || typeof window.boot !== 'function') return;
    if (!window.__scsExpWrapped) {
      window.__scsExpWrapped = true;
      var _out = window.doLogout;
      window.doLogout = function (silent) {
        if (!silent && window.SCS && SCS.signOut) { SCS.signOut(); return; }   // নিশ্চিত করলে তবেই লগআউট
        if (typeof _out === 'function') _out.apply(this, arguments);
        if (silent) setTimeout(enter, 50);     // সেশন শেষ -> নিজে থেকে আবার ঢোকা
      };
    }
    if (!S.token || !/^scs-/.test(S.token)) {
      S.token = 'scs-user'; S.role = 'user';
      try { LS.set('scs_exp_token', S.token); LS.set('scs_exp_role', S.role); LS.set('scs_boot', null); } catch (e) {}
      S.boot = null;
      boot();
    }
  }
  if (window.SCS_APP_LOADED) enter(); else window.addEventListener('scs-app-loaded', enter, { once: true });
})();

/* =====================================================================
 *  v32: ক্লিকে অ্যাপ "লাফায়" না
 *  কারণ: ক্লিকের পর পুরো পাতা নতুন করে আঁকা হয়; ডাটা আসার আগে মুহূর্তের জন্য পাতা ছোট (লোডিং) হয়ে যায়,
 *  ব্রাউজার তখন স্ক্রল উপরের দিকে টেনে নেয় → লাফ। এখানে আঁকার সময় পাতার উচ্চতা ধরে রাখা হয়, আর
 *  মোডাল খুললে স্ক্রলবারের জায়গা থাকে (পাতা পাশে সরে না)।
 * ===================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = 'html{scrollbar-gutter:stable}#root{overflow-anchor:none}';
  document.head.appendChild(st);
  var tm = null;
  function wrap() {
    if (typeof window.render !== 'function' || window.render.__scsHold) return;
    var orig = window.render;
    window.render = function () {
      var root = document.getElementById('root'), y = window.scrollY, hh = document.documentElement.scrollHeight;
      if (root && y > 0) root.style.minHeight = hh + 'px';
      var r;
      try { r = orig.apply(this, arguments); }
      finally {
        if (y > 0 && Math.abs(window.scrollY - y) > 1 && !window.__scsGoTop) { try { window.scrollTo(0, y); } catch (e) {} }
        clearTimeout(tm); tm = setTimeout(function () { var rt = document.getElementById('root'); if (rt) rt.style.minHeight = ''; }, 900);
      }
      return r;
    };
    window.render.__scsHold = true;
  }
  wrap();
  var n = 0, iv = setInterval(function () { wrap(); if (window.render && window.render.__scsHold || ++n > 40) clearInterval(iv); }, 300);
})();
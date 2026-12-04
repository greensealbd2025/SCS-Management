/* SCS Attendance — হাজিরা যার, শুধু সে দেবে
 *  - "হাজিরা দিন" পাতায় নিজের নাম নিজে থেকেই বাছা থাকে, তালিকায় শুধু নিজে
 *  - Admin ⚙ মেনু থেকে "অন্যের হাজিরা দেওয়া" চালু করলে (জরুরি দরকারে) সবাইকে বাছা যায়; তখন রেকর্ডে লেখা থাকে কে দিয়েছে
 *  - Leave Record এ সবাই সবার হাজিরা দেখতে পারে (আগের মতো) */
(function () {
  var st = { on: false, me: String(window.SCS_EMP_ID || '').toLowerCase(), admin: false };
  var mine = function (x) { return x && st.me && String(x.empId || '').toLowerCase() === st.me; };
  window.scsAttEmployees = function (list) {
    if (st.on || !Array.isArray(list)) return list;
    return list.filter(mine);
  };
  window.scsAttMe = function (list) { return (Array.isArray(list) ? list.filter(mine)[0] : null) || null; };
  function load() {
    if (!window.google || !google.script || !google.script.run) return;
    google.script.run.withSuccessHandler(function (r) {
      if (!r) return; st.on = !!r.on; st.admin = !!r.admin; if (r.me) st.me = String(r.me).toLowerCase();
    }).scsGetAttProxy();
  }
  load();
  var gs = document.createElement('style'); gs.textContent = '[data-scs-gone]{display:none!important}'; document.head.appendChild(gs);
  if (window.SCS) {
    SCS.gearExtras = SCS.gearExtras || [];
    // অ্যাপের নিজের "Activity Log" (গিয়ার আইকন) — SCS সেটিংস মেনুর ভেতরে (আগের adapter.js এর কাজ)
    SCS.gearExtras.push({
      icon: '📋',
      label: function () { return SCS.lang === 'bn' ? 'হাজিরার অ্যাক্টিভিটি লগ' : 'Attendance activity log'; },
      show: function () { return typeof window.__scsAttLog === 'function'; },
      run: function () { window.__scsAttLog(); }
    });
    SCS.gearExtras.push({
      icon: '👥',
      label: function () { return (SCS.lang === 'bn' ? 'অন্যের হাজিরা দেওয়া: ' : 'Give attendance for others: ') + (st.on ? (SCS.lang === 'bn' ? 'চালু' : 'ON') : (SCS.lang === 'bn' ? 'বন্ধ' : 'OFF')); },
      show: function () { return st.admin || SCS.role === 'admin'; },
      run: function () {
        var to = !st.on;
        var q = to ? (SCS.lang === 'bn' ? 'জরুরি দরকারে একজনের হাজিরা আরেকজন দিতে পারবে (কে দিয়েছে তা রেকর্ডে লেখা থাকবে)। চালু করবেন?' : 'Allow giving attendance for someone else in an emergency (the record shows who gave it)?')
          : (SCS.lang === 'bn' ? 'বন্ধ করবেন? তখন সবাই শুধু নিজের হাজিরা দিতে পারবে।' : 'Turn it off? Then everyone can give only their own attendance.');
        SCS.dialog('confirm', q).then(function (ok) {
          if (!ok) return;
          google.script.run.withSuccessHandler(function (r) { st.on = !!(r && r.on); SCS.toast && SCS.toast(st.on ? '👥 ON' : '👥 OFF'); })
            .withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsSetAttProxy(to);
        });
      }
    });
  }
})();

/* =====================================================================
 *  SCS Leave Application — পেজ অ্যাডাপ্টার (আসল Index.html এর পরে চলে)
 *  - পিন লগইন স্ক্রিন দেখায় না: SCS অ্যাকাউন্ট দিয়ে সরাসরি অ্যাপ
 *  - আবেদন ফর্মে নিজের নাম আগে থেকে বাছাই করা থাকে
 *  - লগআউট = SCS থেকে লগআউট
 * ===================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = '#loginView{display:none!important}' +
    // "Fit" (দুই মাথায় তীর) বাটনের দরকার নেই; টপ বার অন্য অ্যাপের মতো সরু
    'button[onclick="toggleFit()"]{display:none!important}' +
    '.pill.bell{display:none!important}' +   // v37: মেনুবারের বাড়তি নোটিফিকেশন বাটন বাদ (উপরের নোটিফিকেশনই যথেষ্ট)
    '.apphead{min-height:0!important;padding-top:5px!important;padding-bottom:5px!important}' +
    '.apphead .hbtns{display:flex;align-items:center}' +
    '@media (max-width:640px){.apphead .tag{display:none!important}}';
  document.head.appendChild(st);

  var _load = window.loadData;
  if (typeof _load === 'function') {
    loadData = async function () {
      var me = window.SCS && SCS.me && SCS.me.profile ? String(SCS.me.profile.employee_id || '') : '';
      var r = await _load.apply(this, arguments);
      if (me && window.state && (state.employees || []).some(function (e) { return String(e.employeeId) === me; })) {
        if (!state.__scsPicked) { state.selectedEmployeeId = me; state.__scsPicked = true; try { renderAll(); } catch (e) {} }
      }
      return r;
    };
  }
  logout = function () { if (window.SCS && SCS.signOut) SCS.signOut(); };

  // আবেদন যার, শুধু সে দেবে: সাধারণ ইউজার অন্য কারও নাম বাছতে পারে না (Admin পারে — আবেদনে লেখা থাকে Admin দিয়েছেন)
  var PX = { can: false, ids: [] };   // Admin অনুমতি দিলে অন্যের হয়ে আবেদন করা যায়
  var isAdm = function () { return !!(window.SCS && (SCS.role === 'admin' || (SCS.me && SCS.me.isSuper))) || PX.can; };
  function loadPx() { if (window.google && google.script && google.script.run) google.script.run.withSuccessHandler(function (r) { if (r) { PX.can = !!r.can; PX.ids = r.ids || []; } }).scsLeaveProxyGet(); }
  setTimeout(loadPx, 1200);
  if (window.SCS) {
    SCS.gearExtras = SCS.gearExtras || [];
    SCS.gearExtras.push({
      icon: '👥',
      label: function () { return SCS.lang === 'bn' ? 'অন্যের হয়ে আবেদনের অনুমতি' : 'Who may apply for others'; },
      show: function () { return !!(SCS.role === 'admin' || (SCS.me && SCS.me.isSuper)); },
      run: function () {
        var bn = SCS.lang === 'bn', emps = (window.state && state.employees) || [], on = {};
        PX.ids.forEach(function (i) { on[String(i).toLowerCase()] = 1; });
        if (SCS.dialogCss) SCS.dialogCss();
        var d = document.createElement('div'); d.className = 'scs-dlg';
        d.innerHTML = '<div class="bx" style="max-width:420px"><div class="ic">👥</div><b>' + (bn ? 'কে অন্যের হয়ে ছুটির আবেদন দিতে পারবে' : 'Who may apply for leave on behalf of others') + '</b>' +
          '<div style="font-size:12.5px;color:#64748b;margin:4px 0 10px">' + (bn ? 'টিক দেওয়া মানুষেরা অন্য কারও নামে আবেদন দিতে পারবে। আবেদনে লেখা থাকবে কে দিয়েছেন।' : 'Ticked people can apply in someone else\'s name. The application shows who applied.') + '</div>' +
          '<div style="max-height:46vh;overflow:auto;border:1px solid #eef0f4;border-radius:12px;padding:4px 10px">' + emps.map(function (e) {
            var id = String(e.employeeId || ''); return '<label style="display:flex;gap:8px;align-items:center;padding:7px 0;border-bottom:1px solid #f4f5f8;cursor:pointer"><input type="checkbox" value="' + id.replace(/"/g, '') + '"' + (on[id.toLowerCase()] ? ' checked' : '') + ' style="width:17px;height:17px;accent-color:#e91e63"><span><b>' + String(e.name || '').replace(/</g, '&lt;') + '</b> <span style="color:#64748b;font-size:12px">' + id.replace(/</g, '&lt;') + '</span></span></label>';
          }).join('') + '</div><div class="bt"><button type="button" class="n">' + (bn ? 'বাতিল' : 'Cancel') + '</button><button type="button" class="y">' + (bn ? 'সেভ করুন' : 'Save') + '</button></div></div>';
        document.body.appendChild(d);
        d.querySelector('.n').onclick = function () { d.remove(); };
        d.querySelector('.y').onclick = function () {
          var ids = [].map.call(d.querySelectorAll('input:checked'), function (c) { return c.value; });
          google.script.run.withSuccessHandler(function (r) { PX.ids = r.ids || []; PX.can = !!r.can; d.remove(); SCS.toast && SCS.toast(bn ? 'সেভ হয়েছে' : 'Saved'); })
            .withFailureHandler(function (e) { SCS.dialog('alert', e.message); }).scsLeaveProxySet(ids);
        };
      }
    });
  }
  var myId = function () { return window.SCS && SCS.me && SCS.me.profile ? String(SCS.me.profile.employee_id || '') : String(window.SCS_EMP_ID || ''); };
  var _open = window.openEmployeePicker, _pick = window.pickEmployee;
  if (typeof _open === 'function') openEmployeePicker = function () {
    if (isAdm()) return _open.apply(this, arguments);
    if (window.SCS && SCS.toast) SCS.toast(SCS.lang === 'bn' ? 'ছুটির আবেদন শুধু নিজের নামে দেওয়া যায়।' : 'You can apply only for yourself.');
  };
  if (typeof _pick === 'function') pickEmployee = function (id) {
    if (!isAdm() && myId() && String(id) !== myId()) return;
    return _pick.apply(this, arguments);
  };

  // v46: Admin এ ঢোকা এক ধাক্কায় — সার্ভারে "Verifying admin..." যাওয়া নেই; Super Admin সরাসরি, অ্যাপ Admin পিন দিলে সাথে সাথে (পিনের দৈর্ঘ্য পূর্ণ হলেই) যাচাই
  function fitPinLen() { if (window.SCS && SCS.adminPin && window.state) state.adminLen = String(SCS.adminPin).length; }
  openApprover = async function () {
    if (state.view === 'approver') return;
    if (!(window.SCS && SCS.role === 'admin')) return;                       // অনুমতি নেই — ঢোকা যায় না
    var inConsole = window.top !== window && /[?&]scs_embed=admin\b/.test(location.search);   // Admin Console এর ভেতরে — আলাদা পিন লাগে না
    if (!inConsole && !(SCS.superDirect && SCS.superDirect())) {
      fitPinLen();
      var pin = await openPinModal('Admin Security PIN');
      if (!pin) return;
      if (!SCS.checkAdminPin(pin)) return showToast(SCS.lang === 'bn' ? 'ভুল অ্যাডমিন পিন' : 'Invalid admin PIN');
    }
    state.approverUnlocked = true; state.approverTab = 'applications'; state.view = 'approver'; renderAll();
  };

  function go() {
    fitPinLen();
    // অনুমতি না থাকলে Admin বোতামই দেখাবে না (Super Admin / অ্যাপ Admin দেখবেন)
    if (!(window.SCS && SCS.role === 'admin')) { var nb = document.getElementById('navAdmin'); if (nb) nb.style.setProperty('display', 'none', 'important'); }
    var lv = document.getElementById('loginView'), av = document.getElementById('appView');
    if (lv) lv.classList.add('hidden');
    if (av) av.classList.remove('hidden');
    loadData();
  }
  if (/[?&]scs_test=1/.test(location.search)) go();
  else if (window.SCS && SCS.ready) SCS.ready.then(go);
})();

/* =====================================================================
 *  v31: ছুটির অ্যাপ্রুভার = Super Admin অ্যাকাউন্টগুলো (অটো); প্রত্যেকে শুধু নিজেরটা অ্যাপ্রুভ করতে পারে
 *  একজন করলে একটা সবুজ ✓, দুজন করলে দুটো ✓ আর তখনই "Approved"
 * ===================================================================== */
(function () {
  var APPR = [], ME = '';
  function load() {
    if (!(window.google && google.script && google.script.run)) return false;
    google.script.run.withSuccessHandler(function (r) { APPR = (r && r.names) || []; ME = (r && r.me) || ''; try { if (typeof renderAll === 'function') renderAll(); } catch (e) {} })
      .withFailureHandler(function () {}).scsLeaveApproversGet();
    return true;
  }
  var tries = 0, iv = setInterval(function () { if (load() || ++tries > 40) clearInterval(iv); }, 800);

  function ensure() {
    if (typeof window.allowedApprovers !== 'function' || window.__scsLvPatched) return;
    window.__scsLvPatched = true;
    var oldAllowed = window.allowedApprovers;
    var inCard = false;
    window.allowedApprovers = function (a) {
      if (!APPR.length) return oldAllowed(a);
      var list = APPR.slice(), has = function (n) { return list.some(function (x) { return x.toLowerCase() === String(n).toLowerCase(); }); };
      apNames(a).forEach(function (n) { if (!has(n)) list.push(n); });                                  // অ্যাপ Admin এর দেওয়া অ্যাপ্রুভ
      if (inCard && ME && window.SCS && SCS.role === 'admin' && !has(ME)) list.push(ME);               // অ্যাপ Admin এর নিজের অ্যাপ্রুভ বোতাম
      return list;
    };

    /* অ্যাডমিন পিন: Super Admin এর লাগে না; অ্যাপ Admin পিন দিয়ে Admin এ ঢুকে থাকলে আবার চাওয়া হয় না */
    async function pinFor(add) {
      if (!(window.SCS && SCS.role === 'admin')) return '';
      var title = add ? 'Admin PIN For Approve' : 'Admin PIN For Unapprove';
      if (SCS.superDirect && SCS.superDirect()) return openPinModal(title);   // অ্যাপ্রুভে সরাসরি, আনঅ্যাপ্রুভে শুধু কনফার্মেশন
      if (state.approverUnlocked && SCS.adminPin) {
        if (add) return SCS.adminPin;
        return (await SCS.dialog('confirm', SCS.lang === 'bn' ? 'আপনি কি নিশ্চিত?' : 'Are you sure?')) ? SCS.adminPin : '';
      }
      var pin = await openPinModal(title);
      if (pin && !SCS.checkAdminPin(pin)) { showToast(SCS.lang === 'bn' ? 'ভুল অ্যাডমিন পিন' : 'Invalid admin PIN'); return ''; }
      return pin;
    }

    window.toggleApprover = function (b) { window.applyApprove(b.dataset.id, b.dataset.name, b.dataset.on !== '1'); };

    /* প্রত্যেকে শুধু নিজের অ্যাপ্রুভ / আনঅ্যাপ্রুভ করতে পারেন। Super Admin সবাই করলে "Fully Approved"; অ্যাপ Admin করলে সাথে সাথে Approved */
    window.applyApprove = async function (id, name, add) {
      if (APPR.length && ME && String(name).toLowerCase() !== String(ME).toLowerCase()) { showToast('Only ' + name + ' can do this for ' + name + '. / ' + name + ' নিজেই করবেন।'); return; }
      var pin = await pinFor(add);
      if (!pin) return;
      var a = state.applications.find(function (x) { return x.applicationId === id; });
      if (!a) return;
      var cur = apNames(a);
      if (add) { if (cur.indexOf(name) < 0) cur.push(name); } else cur = cur.filter(function (x) { return x !== name; });
      a.approvedBy = cur.join(', ');
      var low = cur.map(function (x) { return x.toLowerCase(); });
      var appAdmin = !(SCS.me && SCS.me.isSuper);
      a.status = (add && appAdmin) || (APPR.length ? APPR.every(function (n) { return low.indexOf(n.toLowerCase()) >= 0; }) : cur.length) ? 'Approved' : 'Pending';
      renderAll();
      callServer(add ? 'approveApplication' : 'unapproveApplication', [id, name, pin]).then(function (r) { if (r && r.ok) updateStateFromServer(r); else { showToast((r && r.error) || 'Failed'); loadData(); } }).catch(function () { showToast('Failed'); loadData(); });
    };
    var oldBadge = window.stBadge;
    window.stBadge = function (a) {
      if (!APPR.length) return oldBadge(a);
      var low = String(a.approvedBy || '').split(',').map(function (x) { return x.trim().toLowerCase(); }).filter(Boolean);
      var n = APPR.filter(function (x) { return low.indexOf(x.toLowerCase()) >= 0; }).length, bn = window.SCS && SCS.lang === 'bn';
      var txt, col;
      if (a.status === 'Approved') { txt = bn ? 'সম্পূর্ণ অ্যাপ্রুভড' : 'Fully Approved'; col = '#059669'; }
      else if (n > 0) { txt = (bn ? 'আংশিক অ্যাপ্রুভড ' : 'Partially Approved ') + n + '/' + APPR.length; col = '#2563eb'; }
      else { txt = a.status; col = '#f59e0b'; }
      return '<span class="chip" style="background:' + col + '">' + h(txt) + '</span>';
    };

    var oldCard = window.applicationCard;
    window.applicationCard = function (app, mode) {
      var html;
      inCard = mode === 'admin';
      try { html = oldCard(app, mode); } finally { inCard = false; }
      if (!APPR.length) return html;
      var have = apNames(app).map(function (x) { return x.toLowerCase(); }), n = APPR.filter(function (x) { return have.indexOf(x.toLowerCase()) >= 0; }).length;
      var ticks = APPR.map(function (x, i) { return '<span title="' + h(x) + (i < n ? '' : ' — waiting') + '" style="font-weight:900;font-size:15px;color:' + (have.indexOf(x.toLowerCase()) >= 0 ? '#16a34a' : '#cbd5e1') + '">✓</span>'; }).join('');
      html = html.replace(/(<span class="chip"[^>]*>[^<]*<\/span>)/, function (m) { return m + ' ' + ticks; });
      if (mode === 'admin' && ME) {
        var me = String(ME).toLowerCase();
        html = html.replace(/<button class="ap[^"]*" data-id="[^"]*" data-name="([^"]*)" onclick="pickApprover\(this\)">[^<]*<\/button>/g, function (m, nm) { return String(nm).toLowerCase() === me ? m : '<span class="ap" style="opacity:.55;cursor:not-allowed" title="' + nm + ' নিজে অ্যাপ্রুভ করবেন / must approve themselves">' + nm + ' · waiting</span>'; });
        html = html.replace(/<b data-id="[^"]*" data-name="([^"]*)" onclick="removeApprover\(this\)" title="Unapprove">×<\/b>/g, function (m, nm) { return String(nm).toLowerCase() === me ? m : ''; });
      }
      return html;
    };
  }
  var t2 = setInterval(function () { ensure(); if (window.__scsLvPatched) clearInterval(t2); }, 300);
})();

/* v37: Admin → অ্যাপ্রুভার: সব Super Admin অটো; এখানে শুধু দেখানো নাম বদলানো যায় (এই পাতা Admin Console → App admin এ) */
(function () {
  if (window.top === window || typeof window.renderApprovers !== 'function') return;
  var L = null, busy = false;
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function run(fn, args, ok) {
    var r = google.script.run.withSuccessHandler(ok).withFailureHandler(function (e) { busy = false; SCS.dialog('alert', (e && e.message) || String(e)); });
    r[fn].apply(r, args);
  }
  function paint() {
    var M = document.getElementById('managerApr'); if (!M) return;
    var head = '<b>' + T('Approvers', 'অ্যাপ্রুভার') + '</b><div style="font-size:12px;color:#64748b;margin:4px 0 10px">' + T('Every Super Admin account is an approver automatically. You can change the name shown as approver.', 'যত Super Admin আছেন সবাই নিজে থেকে অ্যাপ্রুভার। অ্যাপ্রুভার হিসেবে দেখানো নাম এখান থেকে বদলানো যায়।') + '</div>';
    if (!L) { M.innerHTML = head + '<div style="font-size:12px;color:#64748b;padding:10px 0">…</div>'; return; }
    M.innerHTML = head + (L.length ? '<div class="table-wrap"><table><thead><tr><th class="c">#</th><th>' + T('Account', 'অ্যাকাউন্ট') + '</th><th>' + T('Approver name', 'অ্যাপ্রুভারের নাম') + '</th><th></th></tr></thead><tbody>' +
      L.map(function (x, i) { return '<tr><td class="c">' + (i + 1) + '</td><td>' + esc(x.acc) + '</td><td><input class="field" style="height:34px;min-width:150px" data-aprn="' + i + '" value="' + esc(x.name) + '"></td><td class="c"><button type="button" class="btn b" data-aprs="' + i + '">' + T('Save', 'সেভ') + '</button></td></tr>'; }).join('') + '</tbody></table></div>'
      : '<div style="font-size:12.5px;color:#be123c">' + T('No Super Admin with an Employee ID was found.', 'Employee ID সহ কোনো Super Admin পাওয়া যায়নি।') + '</div>');
  }
  window.renderApprovers = function () {
    paint();
    if (!L && !busy) { busy = true; run('scsLeaveAprList', [], function (r) { busy = false; L = (r && r.list) || []; paint(); }); }
  };
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-aprs]'); if (!b || busy) return;
    var i = +b.getAttribute('data-aprs'), inp = document.querySelector('[data-aprn="' + i + '"]'); if (!L[i] || !inp) return;
    busy = true; b.disabled = true;
    run('scsLeaveAprSet', [L[i].id, inp.value], function (r) {
      busy = false; L = r.list || []; paint(); SCS.toast && SCS.toast(T('Saved', 'সেভ হয়েছে'));
      if (typeof window.loadData === 'function') window.loadData();
    });
  });
})();

/* v37: Settings এ হাতে লেখা অ্যাপ্রুভার তালিকা ও অ্যাডমিন PIN বদলের ঘর বাদ (লুকানো); অ্যাপ্রুভার = Super Admin */
(function () {
  var G = document.getElementById('managerGlobal'); if (!G) return;
  function clean() {
    var a = G.querySelector('#gApprovers');
    if (a && a.style.display !== 'none') { a.style.display = 'none'; var l = a.previousElementSibling; if (l && l.tagName === 'LABEL') l.style.display = 'none'; }
    var p = G.querySelector('#pOld'), box = p && p.closest('div[style*="border-top"]');
    if (box && box.style.display !== 'none') box.style.display = 'none';
  }
  new MutationObserver(clean).observe(G, { childList: true, subtree: true }); clean();
})();

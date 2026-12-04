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

/* =====================================================================
 *  v34: (১) পুরো ভাউচার ডিলিটে পিন নেই, শুধু নিশ্চিত প্রশ্ন
 *       (২) উপরের মেনুতে "Total Report" — মাসের প্রতিদিনের মোট, প্রিন্টে ২–৪ জনের সই
 *       (৩) প্রত্যেকের সিগনেচার আগে থেকে সেট — সাবমিটে সেটাই বসে
 * ===================================================================== */
(function () {
  function B() { return window.S && S.lang === 'bn'; }
  function T(en, bn) { return B() ? bn : en; }
  function isAppAdmin() { return !!(window.SCS && SCS.me && (SCS.me.isSuper || (SCS.me.access || {})['daily-expense'] === 'admin')) || (window.S && S.role === 'admin') || !!(S.boot && S.boot.scsMe && S.boot.scsMe.isAdmin); }

  /* ---------- Total Report ---------- */
  var TR = { y: 0, m: 0, data: null, key: '', signers: null, loading: false, err: '' };
  function trLoad(force) {
    if (!TR.y) { TR.y = S.year; TR.m = S.month; }
    var key = TR.y + '-' + TR.m;
    if (TR.loading || (!force && TR.key === key && TR.data)) return;
    TR.loading = true; TR.err = ''; TR.key = key; TR.data = null;
    Promise.all([
      call('listVouchers', S.token, { mode: 'month', year: TR.y, month: TR.m, status: 'All', withItems: false }),
      call('scsTotalSigners', S.token)
    ]).then(function (r) {
      TR.loading = false;
      if (TR.key !== key) return trLoad(true);
      TR.data = ((r[0] && r[0].vouchers) || []).filter(function (v) { return v.status === 'Submitted' || v.status === 'Approved'; });
      TR.signers = r[1] || [];
      if (S.page === 'total') render();
    }).catch(function (e) { TR.loading = false; TR.err = (e && e.message) || String(e); TR.data = []; if (S.page === 'total') render(); });
  }
  function trDays() {
    var by = {};
    (TR.data || []).forEach(function (v) { var d = by[v.date] || (by[v.date] = { c: 0, t: 0, who: {} }); d.c++; d.t += num(v.total); d.who[v.empName || v.empId] = 1; });
    var n = new Date(TR.y, TR.m, 0).getDate(), out = [];
    for (var i = 1; i <= n; i++) {
      var iso = TR.y + '-' + (TR.m < 10 ? '0' : '') + TR.m + '-' + (i < 10 ? '0' : '') + i, d = by[iso];
      out.push({ iso: iso, c: d ? d.c : 0, t: d ? d.t : 0, who: d ? Object.keys(d.who).join(', ') : '' });
    }
    return out;
  }
  var DOW = [['Sun', 'রবি'], ['Mon', 'সোম'], ['Tue', 'মঙ্গল'], ['Wed', 'বুধ'], ['Thu', 'বৃহঃ'], ['Fri', 'শুক্র'], ['Sat', 'শনি']];
  function dow(iso) { var p = iso.split('-'); return DOW[new Date(+p[0], +p[1] - 1, +p[2]).getDay()][B() ? 1 : 0]; }
  function trTable(print) {
    var C = print ? 'border:1px solid #000;padding:2px 5px;' : '', cls = print ? '' : 'border border-slate-300 dark:border-slate-700 px-2 py-1';
    var td = function (v, a, extra) { return '<td class="' + cls + '" style="' + C + 'text-align:' + (a || 'center') + ';' + (extra || '') + '">' + v + '</td>'; };
    var days = trDays().filter(function (d) { return d.c; }), tot = 0, cnt = 0;   // v37: যেদিন কোনো ভাউচার নেই সেদিন টেবিলে আসে না
    var rows = days.map(function (d, i) {
      tot += d.t; cnt += d.c;
      return '<tr>' + td(i + 1) + td(h(dmy(d.iso)), 'center', 'white-space:nowrap') + td(h(dow(d.iso))) + td(d.c || '—') + td(h(d.who || '—'), 'left') + td(d.c ? fmt(d.t) : '—', 'right', 'font-weight:700') + '</tr>';
    }).join('') || '<tr><td colspan="6" class="' + cls + '" style="' + C + 'text-align:center;padding:10px">' + h(T('No expense in this month.', 'এই মাসে কোনো খরচ নেই।')) + '</td></tr>';
    var th = function (v, a, w) { return '<th class="' + (print ? '' : 'border border-slate-600 px-2 py-1.5') + '" style="' + C + 'text-align:' + (a || 'center') + ';' + (w ? 'width:' + w + ';' : '') + '">' + h(v) + '</th>'; };
    return {
      total: tot, count: cnt,
      html: '<table class="' + (print ? '' : 'w-full text-xs') + '" style="width:100%;border-collapse:collapse;' + (print ? 'font-size:10px;' : '') + '"><thead style="display:table-header-group"><tr class="' + (print ? '' : 'bg-slate-800 text-white') + '" style="' + (print ? 'background:#1e293b;color:#fff' : '') + '">' +
        th('SL', 'center', '34px') + th(T('Date', 'তারিখ'), 'center', '90px') + th(T('Day', 'বার'), 'center', '54px') + th(T('Vouchers', 'ভাউচার'), 'center', '64px') + th(T('Submitted by', 'কে কে দিয়েছেন'), 'left') + th(T('Total amount', 'মোট টাকা'), 'right', '110px') + '</tr></thead><tbody>' + rows + '</tbody>' +
        '<tfoot style="display:table-row-group"><tr class="' + (print ? '' : 'bg-slate-100 dark:bg-slate-800 font-black') + '" style="font-weight:800">' + '<td colspan="3" class="' + cls + '" style="' + C + 'text-align:right">' + h(T('GRAND TOTAL', 'সর্বমোট')) + '</td>' + td(cnt) + td('') + td(fmt(tot), 'right') + '</tr></tfoot></table>'
    };
  }
  window.scsTrNav = function (d) { var m = TR.m + d, y = TR.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } TR.y = y; TR.m = m; trLoad(true); render(); };
  window.scsTrSet = function (v) { var p = String(v).split('-'); if (p.length === 2) { TR.y = +p[0]; TR.m = +p[1]; trLoad(true); render(); } };
  window.scsTrReload = function () { trLoad(true); render(); };
  window.scsRenderTotal = function () {
    if (!TR.y) { TR.y = S.year; TR.m = S.month; }
    if (!TR.data && !TR.loading) setTimeout(function () { trLoad(); if (S.page === 'total') render(); }, 0);
    var btn = 'p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer';
    var head = '<div class="no-print flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3 py-2 mb-2">' +
      '<div class="flex items-center gap-2"><b class="text-sm">' + h(T('Monthly Total Report', 'মাসিক টোটাল রিপোর্ট')) + '</b>' +
      '<button type="button" class="' + btn + '" onclick="scsTrNav(-1)">' + ic('chevron-left', 'w-4 h-4') + '</button><input type="month" value="' + TR.y + '-' + (TR.m < 10 ? '0' : '') + TR.m + '" onchange="scsTrSet(this.value)" class="text-xs font-bold border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 bg-white dark:bg-slate-800"><button type="button" class="' + btn + '" onclick="scsTrNav(1)">' + ic('chevron-right', 'w-4 h-4') + '</button></div>' +
      '<div class="flex flex-wrap items-center gap-1.5"><button type="button" onclick="scsTrReload()" class="' + btn + '" title="' + h(T('Refresh', 'রিফ্রেশ')) + '">' + ic('refresh-cw', 'w-4 h-4') + '</button>' +
      (isAppAdmin() ? '<button type="button" onclick="scsTrSigners()" class="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer">✍️ ' + h(T('Signature setup', 'সই সেটআপ')) + '</button>' : '') +
      '<button type="button" onclick="scsTrPrint()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-pink-600 text-white cursor-pointer">🖨️ ' + h(T('Print', 'প্রিন্ট')) + '</button></div></div>';
    if (TR.loading || !TR.data) return head + '<div class="py-12 flex justify-center">' + ic('loader-circle', 'w-8 h-8 animate-spin text-pink-600') + '</div>';
    if (TR.err) return head + '<div class="p-4 text-sm text-rose-600">' + h(TR.err) + '</div>';
    var t = trTable(false);
    var tiles = '<div class="grid grid-cols-3 gap-2 mb-2">' + [[T('Total expense', 'মোট খরচ'), tk(t.total)], [T('Vouchers', 'ভাউচার'), t.count], [T('Days with expense', 'খরচের দিন'), trDays().filter(function (d) { return d.c; }).length]].map(function (x) { return '<div class="rounded-2xl p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><div class="text-[10px] font-bold uppercase text-slate-500">' + h(x[0]) + '</div><div class="text-lg font-black">' + x[1] + '</div></div>'; }).join('') + '</div>';
    return head + tiles + '<div class="overflow-x-auto bg-white dark:bg-slate-900 rounded-2xl p-2 border border-slate-200 dark:border-slate-800">' + t.html + '</div><p class="text-[11px] text-slate-500 mt-1">' + h(T('Submitted and approved vouchers are counted. Drafts and sent-back vouchers are not.', 'সাবমিট ও অ্যাপ্রুভ হওয়া ভাউচার ধরা হয়। ড্রাফট ও ফেরত ভাউচার ধরা হয় না।')) + '</p>';
  };
  window.scsTrPrint = function () {
    if (!TR.data) return;
    var t = trTable(true);
    var sg = (TR.signers || []).map(function (s) {
      return '<div style="flex:1;max-width:190px;text-align:center"><div style="height:46px;display:flex;align-items:flex-end;justify-content:center">' + (s.sign ? '<img src="' + h(s.sign) + '" style="max-height:44px;max-width:160px;object-fit:contain">' : '') + '</div><div style="border-top:1px solid #000;padding-top:2px;font-size:10.5px;font-weight:800">' + (h(s.name) || '&nbsp;') + '</div><div style="font-size:9.5px">' + h(s.title) + '</div></div>';
    }).join('');
    var title = T('MONTHLY TOTAL EXPENSE REPORT', 'মাসিক টোটাল খরচ রিপোর্ট'), sub = mName(TR.m) + ' ' + TR.y;
    doPrint('<div class="print-report">' + reportHead(title, sub) + t.html + '<div style="display:flex;justify-content:space-between;gap:22px;margin-top:46px;break-inside:avoid;page-break-inside:avoid">' + sg + '</div></div>', 'report');
  };

  /* ---------- ছোট পপআপ আর ছবি ---------- */
  function popup(title, bodyHtml) {
    var d = document.createElement('div'); d.className = 'scs-ui';
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:10px';
    d.innerHTML = '<div style="width:100%;max-width:560px;max-height:94vh;overflow:auto;background:#fff;color:#0f172a;border-radius:18px;padding:16px;font:13px/1.5 system-ui,sans-serif"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:15px">' + title + '</b><button type="button" data-x style="border:0;background:#f1f5f9;border-radius:9px;padding:6px 11px;cursor:pointer;font-weight:800">✕</button></div><div data-body>' + bodyHtml + '</div></div>';
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
    document.body.appendChild(d); return d;
  }
  var BT = 'border:1px solid #cbd5e1;background:#fff;border-radius:10px;padding:6px 11px;cursor:pointer;font-weight:700;font-size:12px', BTP = 'border:0;background:#e91e63;color:#fff;border-radius:10px;padding:7px 14px;cursor:pointer;font-weight:800;font-size:12px', INP = 'width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:10px;padding:7px 9px;font:inherit';
  function shrink(file, done) {
    var rd = new FileReader();
    rd.onload = function () {
      var im = new Image();
      im.onload = function () {
        var w = 360, out = '';
        do { var k = Math.min(1, w / im.width, (w * 0.4) / im.height), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); out = c.toDataURL('image/png'); w -= 60; } while (out.length > 30000 && w > 80);
        done(out);
      };
      im.onerror = function () { toast(T('Could not read this image.', 'ছবিটা পড়া গেল না।'), 'error'); };
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  }
  function fromDevice(done) { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = function () { if (i.files[0]) shrink(i.files[0], done); }; i.click(); }
  function pickImage(done) {
    if (!window.SCS || !SCS.pickAsset || !SCS.assetData) return fromDevice(done);
    var p = popup(T('Choose the signature', 'সিগনেচার বাছুন'), '<div style="display:flex;flex-wrap:wrap;gap:9px;justify-content:center;padding:8px 0"><button type="button" data-lib style="' + BTP + '">📚 ' + T('Pick from Documents', 'ডকুমেন্টস থেকে নিন') + '</button><button type="button" data-dev style="' + BT + '">🖼️ ' + T('From this device', 'এই ডিভাইস থেকে') + '</button></div>');
    p.querySelector('[data-dev]').onclick = function () { p.remove(); fromDevice(done); };
    p.querySelector('[data-lib]').onclick = function () {
      p.remove();
      SCS.pickAsset('signature').then(function (a) { if (a) return SCS.assetData(a.url, 39000).then(done); }).catch(function (e) { toast((e && e.message) || 'Failed', 'error'); });
    };
  }

  /* ---------- টোটাল রিপোর্টের সই সেটআপ (২–৪ জন) ---------- */
  window.scsTrSigners = function () {
    var L = JSON.parse(JSON.stringify(TR.signers || []));
    while (L.length < 2) L.push({ name: '', title: '', sign: '' });
    var d = popup(T('Report signatures', 'রিপোর্টের নিচের সই'), '');
    var body = d.querySelector('[data-body]');
    function read() { [].forEach.call(body.querySelectorAll('[data-row]'), function (r) { var i = +r.getAttribute('data-row'); L[i].name = r.querySelector('[data-n]').value; L[i].title = r.querySelector('[data-t]').value; }); }
    function draw() {
      body.innerHTML = '<div style="margin-bottom:10px">' + T('How many signatures: ', 'কয়জনের সই: ') + [2, 3, 4].map(function (n) { return '<button type="button" data-cnt="' + n + '" style="' + (L.length === n ? BTP : BT) + ';margin-right:5px">' + n + '</button>'; }).join('') + '</div>' +
        L.map(function (s, i) { return '<div data-row="' + i + '" style="border:1px solid #e2e8f0;border-radius:12px;padding:10px;margin-bottom:8px"><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px"><label>' + T('Name', 'নাম') + '<input data-n style="' + INP + '" value="' + h(s.name) + '"></label><label>' + T('Designation / label', 'পদবি / লেখা') + '<input data-t style="' + INP + '" value="' + h(s.title) + '"></label></div><div style="display:flex;align-items:center;gap:8px;margin-top:7px"><button type="button" data-up="' + i + '" style="' + BT + '">' + T('Signature image (optional)', 'সই-এর ছবি (ইচ্ছা হলে)') + '</button>' + (s.sign ? '<img src="' + h(s.sign) + '" style="height:30px"><button type="button" data-rm="' + i + '" style="' + BT + '">✕</button>' : '') + '</div></div>'; }).join('') +
        '<div style="text-align:right"><button type="button" data-save style="' + BTP + '">' + T('Save', 'সেভ করুন') + '</button></div>';
    }
    draw();
    body.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return; read();
      if (t.hasAttribute('data-cnt')) { var n = +t.getAttribute('data-cnt'); while (L.length < n) L.push({ name: '', title: '', sign: '' }); L.length = n; return draw(); }
      if (t.hasAttribute('data-up')) { var i = +t.getAttribute('data-up'); return pickImage(function (u) { L[i].sign = u; draw(); }); }
      if (t.hasAttribute('data-rm')) { L[+t.getAttribute('data-rm')].sign = ''; return draw(); }
      if (t.hasAttribute('data-save')) { t.disabled = true; call('scsTotalSignersSave', S.token, JSON.stringify(L)).then(function (r) { TR.signers = r; d.remove(); toast(T('Saved', 'সেভ হয়েছে'), 'success'); }).catch(function (er) { t.disabled = false; toast((er && er.message) || 'Failed', 'error'); }); }
    });
  };

  /* ---------- প্রত্যেকের সিগনেচার সেটআপ ---------- */
  window.scsMySigns = function () {
    var d = popup(T('Signature setup', 'সিগনেচার সেটআপ'), T('Loading…', 'আসছে…')), body = d.querySelector('[data-body]'), list = [];
    function draw() {
      body.innerHTML = '<p style="color:#64748b;margin:0 0 9px">' + T('This signature is placed automatically in "Prepared By" when the voucher is submitted.', 'ভাউচার সাবমিট করলে "Prepared By" ঘরে এই সই নিজে থেকে বসবে।') + '</p>' +
        (list.length ? list.map(function (e, i) { var nm = (empById(e.id) || {}).name || e.name || e.id; return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;border-bottom:1px solid #e2e8f0;padding:8px 0"><div style="flex:1;min-width:120px"><b>' + h(nm) + '</b><div style="font-size:11px;color:#64748b">' + h(e.id) + '</div></div>' + (e.sign ? '<img src="' + h(e.sign) + '" style="height:32px;max-width:120px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px">' : '<span style="font-size:11px;color:#b45309">' + T('Not set', 'সেট নেই') + '</span>') + '<button type="button" data-draw="' + i + '" style="' + BT + '">✍️ ' + T('Draw', 'আঁকুন') + '</button><button type="button" data-up="' + i + '" style="' + BT + '">🖼️ ' + T('Upload', 'ছবি') + '</button>' + (e.sign ? '<button type="button" data-rm="' + i + '" style="' + BT + '">🗑</button>' : '') + '</div>'; }).join('') : '<p>' + T('No employee ID is linked to your account.', 'আপনার অ্যাকাউন্টে কোনো Employee ID যুক্ত নেই।') + '</p>');
    }
    function save(i, data) { call('scsSignSave', S.token, list[i].id, data).then(function () { list[i].sign = data; draw(); toast(T('Saved', 'সেভ হয়েছে'), 'success'); }).catch(function (er) { toast((er && er.message) || 'Failed', 'error'); }); }
    function pad(i) {
      var p = popup(T('Draw your signature', 'সিগনেচার আঁকুন'), '<canvas width="360" height="140" style="width:100%;border:2px dashed #cbd5e1;border-radius:12px;touch-action:none;background:#fff"></canvas><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:9px"><button type="button" data-c style="' + BT + '">' + T('Clear', 'মুছুন') + '</button><button type="button" data-s style="' + BTP + '">' + T('Save', 'সেভ করুন') + '</button></div>');
      var c = p.querySelector('canvas'), g = c.getContext('2d'), on = false, used = false;
      g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = '#0b2a6f';
      var at = function (e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
      c.onpointerdown = function (e) { on = true; used = true; c.setPointerCapture(e.pointerId); var q = at(e); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + 0.1, q[1]); g.stroke(); };
      c.onpointermove = function (e) { if (!on) return; var q = at(e); g.lineTo(q[0], q[1]); g.stroke(); };
      c.onpointerup = c.onpointercancel = function () { on = false; };
      p.querySelector('[data-c]').onclick = function () { g.clearRect(0, 0, c.width, c.height); used = false; };
      p.querySelector('[data-s]').onclick = function () { if (!used) return toast(T('Draw first', 'আগে আঁকুন'), 'error'); var u = c.toDataURL('image/png'); p.remove(); save(i, u); };
    }
    body.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-draw')) return pad(+t.getAttribute('data-draw'));
      if (t.hasAttribute('data-up')) { var i = +t.getAttribute('data-up'); return pickImage(function (u) { save(i, u); }); }
      if (t.hasAttribute('data-rm')) { var j = +t.getAttribute('data-rm'); SCS.dialog('confirm', T('Remove this signature?', 'এই সিগনেচার মুছবেন?')).then(function (ok) { if (ok) save(j, ''); }); }
    });
    call('scsSignList', S.token).then(function (r) { list = r || []; draw(); }).catch(function (er) { body.textContent = (er && er.message) || 'Failed'; });
  };

  /* ---------- অ্যাপ লোড হলে: ভাউচার ডিলিট, সাবমিট, গিয়ার মেনু ---------- */
  function apply() {
    if (window.__scsV34 || typeof window.openSubmit !== 'function') return;
    window.__scsV34 = true;
    window.pinDeleteVoucher = function (id) {
      var v = findV(id) || { id: id, total: 0 };
      confirmBox(T('Delete this voucher?', 'এই ভাউচার ডিলিট করবেন?'), vNo(v) + (v.empName ? ' • ' + v.empName : '') + ' • ' + tk(v.total || 0) + T(' — it is kept in the activity log.', ' — অ্যাক্টিভিটি লগে থাকবে।'), function () {
        api('deleteVoucher', S.token, id).then(function () {
          S.modal = null; renderModal(); QC = {}; TR.data = null;
          if (S.vview && S.vview.id === id) { S.vview.dirty = true; closeVoucher(); }
          refreshAfterChange(); toast(T('Voucher deleted.', 'ভাউচার ডিলিট হয়েছে।'), 'success');
        }, function (e) { S.modal = null; renderModal(); toast((e && e.message) || String(e), 'error'); });
      });
    };
    /* v36: হাতে সিগনেচার দেওয়ার কোনো ধাপ নেই। দুইবার নিশ্চিত করলেই সাবমিট; সেভ করা সিগনেচার ও সাবমিটের সময় ভাউচারে নিজে থেকে বসে */
    function direct(id, empId, extra, fromList) {
      (empId ? Promise.resolve(empId) : call('getVoucher', S.token, id).then(function (v) { return v.empId; })).then(function (eid) { return call('scsSignGet', S.token, eid || ''); }).catch(function () { return null; }).then(function (s) {
        var note = s === null ? '' : s ? T('\n\nThe saved signature and the time are added automatically.', '\n\nসেভ করা সিগনেচার আর সময় নিজে থেকে বসবে।')
          : T('\n\n⚠ No saved signature for this person yet (⚙ → Signature setup). The signature box will stay empty.', '\n\n⚠ এই জনের সিগনেচার এখনো সেভ করা নেই (⚙ → সিগনেচার সেটআপ)। সিগনেচারের ঘর ফাঁকা থাকবে।');
        SCS.dialog('confirm', T('Submit this voucher?', 'এই ভাউচারটি সাবমিট করবেন?') + (extra ? '\n\n' + extra : '') + note).then(function (ok) {
          if (!ok) return;
          SCS.dialog('confirm', T('Please confirm again: after submitting you cannot edit it. Submit now?', 'আবার নিশ্চিত করুন: সাবমিটের পর আর এডিট করা যাবে না। এখনই সাবমিট করবেন?')).then(function (ok2) {
            if (!ok2) return;
            TR.data = null;
            S.modal = { type: 'pin', purpose: 'submit', id: id, sign: '', pin: 'scs-account', fromList: fromList, title: t('finalSubmit'), sub: '', __scs: 1, __go: true };
            window.doSubmit('scs-account');
          });
        });
      });
    }
    window.openSubmit = function (id) { var v = S.ne.v; direct(id, v && v.empId, v ? (v.empName + ' • ' + dmy(v.date) + ' • ' + tk(v.total)) : '', false); };
    window.submitFromList = function (id) { var o = ((S.ne.drafts || []).concat(S.ne.backList || [])).filter(function (x) { return x.id === id; })[0]; direct(id, o && o.empId, draftInfo(id), true); };
    if (window.SCS) {
      SCS.gearExtras = SCS.gearExtras || [];
      SCS.gearExtras.push({ icon: '✍️', label: function () { return SCS.lang === 'bn' ? 'সিগনেচার সেটআপ' : 'Signature setup'; }, run: function () { window.scsMySigns(); } });
    }
    if (window.render) render();
  }
  if (window.SCS_APP_LOADED) setTimeout(apply, 0); else window.addEventListener('scs-app-loaded', function () { setTimeout(apply, 0); }, { once: true });
})();

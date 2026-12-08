/* =====================================================================
 *  SCS Daily Expense — পেজ অ্যাডাপ্টার
 *  - পিন লগইন স্ক্রিন নেই: SCS অ্যাকাউন্ট দিয়ে সরাসরি অ্যাপ
 *  - লগআউট = SCS থেকে লগআউট
 *  - অ্যাক্টিভিটি লগ শুধু SCS ⚙ মেনুতে — অ্যাপের নিজের দ্বিতীয় লগ বোতাম লুকানো
 * ===================================================================== */
(function () {
  var st = document.createElement('style');
  st.textContent = 'button[onclick="openSettings()"]{display:none!important}';
  document.head.appendChild(st);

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

  /* ---------- Total Report ---------- */
  var TR = { y: 0, m: 0, data: null, key: '', signers: null, loading: false, err: '' };
  /* v38: সুপার অ্যাডমিনের নাম ও পদবি অ্যাকাউন্ট থেকে অ্যাপে সেভ রাখা (সাধারণ ইউজার প্রিন্ট করলেও আসে) */
  var superDone = null;
  function syncSupers() {
    if (!superDone) superDone = (window.SCS && SCS.sb && SCS.me && SCS.me.isSuper)
      ? SCS.q(SCS.sb.from('profiles').select('id,full_name,email,designation,employee_id').eq('is_super_admin', true).eq('status', 'active').order('created_at'))
        .then(function (rows) { return api('scsSupersPut', S.token, JSON.stringify((rows || []).map(function (p) { return { uid: p.id, name: p.full_name || p.email, designation: p.designation || '', empId: p.employee_id || '' }; }))); })
        .catch(function (e) { console.warn(e); })
      : Promise.resolve();
    return superDone;
  }
  function trLoad(force, quiet) {
    if (!TR.y) { TR.y = S.year; TR.m = S.month; }
    var key = TR.y + '-' + TR.m;
    if (TR.loading || (!force && TR.key === key && TR.data)) return;
    TR.loading = true; TR.err = ''; if (!quiet || TR.key !== key) TR.data = null; TR.key = key;
    syncSupers().then(function () {
      return Promise.all([
        call('listVouchers', S.token, { mode: 'month', year: TR.y, month: TR.m, status: 'All', withItems: false }),
        call('scsTotalSigners', S.token)
      ]);
    }).then(function (r) {
      var list = ((r[0] && r[0].vouchers) || []).filter(function (v) { return v.status === 'Submitted' || v.status === 'Approved'; });
      var need = list.filter(function (v) { return !v.voucherNo; }).map(function (v) { return v.id; });
      return (need.length ? call('assignVoucherNos', S.token, need).catch(function () { return {}; }) : Promise.resolve({})).then(function (m) {
        list.forEach(function (v) { if (m && m[v.id]) v.voucherNo = m[v.id]; });
        TR.loading = false;
        if (TR.key !== key) return trLoad(true);
        TR.data = list.sort(function (a, b) { return a.date === b.date ? (String(a.voucherNo) < String(b.voucherNo) ? -1 : 1) : (a.date < b.date ? -1 : 1); });
        TR.signers = r[1] || [];
        if (S.page === 'total') render();
      });
    }).catch(function (e) { TR.loading = false; TR.err = (e && e.message) || String(e); TR.data = []; if (S.page === 'total') render(); });
  }
  /* v38: টোটাল সামারি — প্রতিটি ভাউচার এক সারি */
  function trTable(print) {
    var C = print ? 'border:1px solid #000;padding:3px 6px;' : '', cls = print ? '' : 'border border-slate-300 dark:border-slate-700 px-2 py-1';
    var td = function (v, a, extra) { return '<td class="' + cls + '" style="' + C + 'text-align:' + (a || 'center') + ';' + (extra || '') + '">' + v + '</td>'; };
    var list = TR.data || [], tot = 0;
    var rows = list.map(function (v, i) {
      tot += num(v.total);
      return '<tr style="break-inside:avoid;page-break-inside:avoid">' + td(i + 1) + td(h(dmy(v.date)), 'center', 'white-space:nowrap') + td(h(v.voucherNo || '—'), 'center', 'white-space:nowrap') + td(h(v.empName || v.empId || '—'), 'center') + td(fmt(v.total), 'center', 'font-weight:700') + '</tr>';
    }).join('') || '<tr><td colspan="5" class="' + cls + '" style="' + C + 'text-align:center;padding:10px">' + h(T('No expense in this month.', 'এই মাসে কোনো খরচ নেই।')) + '</td></tr>';
    var th = function (v, a, w) { return '<th class="' + (print ? '' : 'border border-slate-600 px-2 py-1.5') + '" style="' + C + 'text-align:' + (a || 'center') + ';' + (w ? 'width:' + w + ';' : '') + '">' + h(v) + '</th>'; };
    return {
      total: tot, count: list.length,
      html: '<table class="' + (print ? '' : 'w-full text-xs') + '" style="width:100%;border-collapse:collapse;' + (print ? 'font-size:10.5px;' : '') + '"><thead style="display:table-header-group"><tr class="' + (print ? '' : 'bg-slate-800 text-white') + '" style="' + (print ? 'background:#1e293b;color:#fff' : '') + '">' +
        th(T('SL', 'ক্রম'), 'center', '38px') + th(T('Date', 'তারিখ'), 'center', '92px') + th(T('Voucher No', 'ভাউচার নং'), 'center', '120px') + th(T('Submitted by', 'কে দিয়েছেন'), 'center') + th(T('Total amount', 'মোট টাকা'), 'center', '112px') + '</tr></thead><tbody>' + rows + '</tbody>' +
        '<tfoot style="display:table-row-group"><tr class="' + (print ? '' : 'bg-slate-100 dark:bg-slate-800 font-black') + '" style="font-weight:800">' + '<td colspan="4" class="' + cls + '" style="' + C + 'text-align:right">' + h(T('GRAND TOTAL (' + list.length + ' vouchers)', 'সর্বমোট (' + list.length + ' টি ভাউচার)')) + '</td>' + td(fmt(tot), 'center') + '</tr><tr><td colspan="5" class="' + cls + '" style="' + C + 'text-align:left;font-weight:600"><b>' + h(t('inWord')) + '</b> <i>' + h(inWords(tot)) + '</i></td></tr></tfoot></table>'
    };
  }
  window.scsTrNav = function (d) { var m = TR.m + d, y = TR.y; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } TR.y = y; TR.m = m; trLoad(true); render(); };
  window.scsTrSet = function (v) { var p = String(v).split('-'); if (p.length === 2) { TR.y = +p[0]; TR.m = +p[1]; trLoad(true); render(); } };
  window.scsTrReload = function () { trLoad(true); render(); };
  window.scsRenderTotal = function () {
    if (!TR.y) { TR.y = S.year; TR.m = S.month; }
    window.scsTrQuiet = function () { if (TR.data) trLoad(true, true); };
    if (!TR.data && !TR.loading) setTimeout(function () { trLoad(); if (S.page === 'total') render(); }, 0);
    var btn = 'p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 cursor-pointer';
    var head = '<div class="no-print flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl px-3 py-2 mb-2">' +
      '<div class="flex items-center gap-2"><b class="text-sm">' + h(T('Monthly Total Summary', 'মাসিক টোটাল সামারি')) + '</b>' +
      '<button type="button" class="' + btn + '" onclick="scsTrNav(-1)">' + ic('chevron-left', 'w-4 h-4') + '</button><input type="month" value="' + TR.y + '-' + (TR.m < 10 ? '0' : '') + TR.m + '" onchange="scsTrSet(this.value)" class="text-xs font-bold border border-slate-200 dark:border-slate-700 rounded-lg px-2 py-1 bg-white dark:bg-slate-800"><button type="button" class="' + btn + '" onclick="scsTrNav(1)">' + ic('chevron-right', 'w-4 h-4') + '</button></div>' +
      '<div class="flex flex-wrap items-center gap-1.5"><button type="button" onclick="scsTrReload()" class="' + btn + '" title="' + h(T('Refresh', 'রিফ্রেশ')) + '">' + ic('refresh-cw', 'w-4 h-4') + '</button>' +
      '<button type="button" onclick="scsTrPrint()" class="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-pink-600 text-white cursor-pointer">🖨️ ' + h(T('Print', 'প্রিন্ট')) + '</button></div></div>';
    if (!TR.data) return head + '<div class="py-12 flex justify-center">' + ic('loader-circle', 'w-8 h-8 animate-spin text-pink-600') + '</div>';
    if (TR.err) return head + '<div class="p-4 text-sm text-rose-600">' + h(TR.err) + '</div>';
    var t = trTable(false);
    var tiles = '<div class="grid grid-cols-3 gap-2 mb-2">' + [[T('Total expense', 'মোট খরচ'), tk(t.total)], [T('Vouchers', 'ভাউচার'), t.count], [T('Days with expense', 'খরচের দিন'), Object.keys((TR.data || []).reduce(function (o, v) { o[v.date] = 1; return o; }, {})).length]].map(function (x) { return '<div class="rounded-2xl p-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"><div class="text-[10px] font-bold uppercase text-slate-500">' + h(x[0]) + '</div><div class="text-lg font-black">' + x[1] + '</div></div>'; }).join('') + '</div>';
    return head + tiles + '<div class="overflow-x-auto bg-white dark:bg-slate-900 rounded-2xl p-2 border border-slate-200 dark:border-slate-800">' + t.html + '</div><p class="text-[11px] text-slate-500 mt-1">' + h(T('Submitted and approved vouchers are counted. Drafts and sent-back vouchers are not.', 'সাবমিট ও অ্যাপ্রুভ হওয়া ভাউচার ধরা হয়। ড্রাফট ও ফেরত ভাউচার ধরা হয় না।')) + '</p>';
  };
  window.scsTrPrint = function () {
    if (!TR.data) return;
    var t = trTable(true);
    var sg = (TR.signers || []).map(function (s) {
      return '<div style="width:210px;text-align:center"><div style="font-size:11.5px;font-weight:800;min-height:16px;margin-bottom:2px">' + (h(s.org) || '&nbsp;') + '</div><div style="height:48px;display:flex;align-items:flex-end;justify-content:center">' + (s.sign ? '<img src="' + h(s.sign) + '" style="max-height:46px;max-width:170px;object-fit:contain">' : '') + '</div><div style="border-top:1px solid #000;padding-top:2px;font-size:11px;font-weight:800">' + (h(s.name) || '&nbsp;') + '</div><div style="font-size:10px">' + (h(s.title) || '&nbsp;') + '</div></div>';
    }).join('');
    var title = T('MONTHLY TOTAL SUMMARY', 'মাসিক টোটাল সামারি'), sub = mName(TR.m) + ' ' + TR.y;
    doPrint('<div class="print-report">' + reportHead(title, sub) + t.html + '<div style="display:flex;justify-content:flex-end;gap:44px;margin-top:46px;break-inside:avoid;page-break-inside:avoid">' + sg + '</div></div>', 'report');
  };

  /* v38: সিগনেচারের ছবি ছোট করা — সাদা কাগজ স্বচ্ছ, চারপাশের ফাঁকা অংশ কাটা, শিটের ঘরে ধরার মতো আকার */
  var SIG_MAX = 30000;
  function procSig(src, done) {
    var im = new Image();
    if (!/^data:/.test(src)) { im.crossOrigin = 'anonymous'; src += (src.indexOf('?') < 0 ? '?' : '&') + 'cors=1'; }
    im.onerror = function () { toast(T('Could not read this image.', 'ছবিটা পড়া গেল না।'), 'error'); };
    im.onload = function () {
      try {
        var iw = im.naturalWidth || 420, ih = im.naturalHeight || 170, k = Math.min(1, 900 / iw, 600 / ih);
        var w = Math.max(1, Math.round(iw * k)), ht = Math.max(1, Math.round(ih * k));
        var c = document.createElement('canvas'); c.width = w; c.height = ht;
        var g = c.getContext('2d'); g.drawImage(im, 0, 0, w, ht);
        var img = g.getImageData(0, 0, w, ht), p = img.data, i, clear = 0, hist = new Array(256).fill(0);
        for (i = 0; i < p.length; i += 4) { if (p[i + 3] < 30) clear++; else hist[Math.round(0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2])]++; }
        if (clear < w * ht * 0.05) {                       // স্বচ্ছ ছবি নয় — কাগজের রং বাদ
          var need = (w * ht - clear) * 0.25, sum = 0, bg = 255;
          for (i = 255; i >= 0; i--) { sum += hist[i]; if (sum >= need) { bg = i; break; } }
          if (bg > 100) {
            var cut = bg - 40, soft = 30;
            for (i = 0; i < p.length; i += 4) {
              var l = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2];
              if (l >= cut) p[i + 3] = 0; else if (l > cut - soft) p[i + 3] = Math.round(p[i + 3] * (cut - l) / soft);
            }
          }
        }
        var x0 = w, y0 = ht, x1 = -1, y1 = -1, ink = 0;
        for (var y = 0; y < ht; y++) for (var x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 60) { ink++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (ink > 20) { g.putImageData(img, 0, 0); x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(w - 1, x1 + 4); y1 = Math.min(ht - 1, y1 + 4); }
        else { x0 = 0; y0 = 0; x1 = w - 1; y1 = ht - 1; }  // কিছুই না থাকলে আসল ছবিই
        var cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, 420 / cw, 170 / ch), out = '';
        for (var n = 0; n < 14; n++, s *= 0.85) {
          var o = document.createElement('canvas'); o.width = Math.max(1, Math.round(cw * s)); o.height = Math.max(1, Math.round(ch * s));
          o.getContext('2d').drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height);
          out = o.toDataURL('image/png'); if (out.length <= SIG_MAX) return done(out);
        }
        toast(T('This picture is too large.', 'ছবিটা অনেক বড়।'), 'error');
      } catch (e) { toast((e && e.message) || 'Failed', 'error'); }
    };
    im.src = src;
  }
  function fromDevice(done) { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = function () { var f = i.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { procSig(rd.result, done); }; rd.readAsDataURL(f); }; i.click(); }
  function fromLibrary(done) {
    if (!window.SCS || !SCS.pickAsset) return toast(T('Documents library is not available here.', 'এখানে ডকুমেন্টস লাইব্রেরি পাওয়া যাচ্ছে না।'), 'error');
    SCS.pickAsset('signature').then(function (a) { if (a) procSig(a.url, function (u) { SCS.linkImage(a.url, u, { w: 420, h: 170, max: SIG_MAX, clear: 1 }); done(u); }); }).catch(function (e) { toast((e && e.message) || 'Failed', 'error'); });
  }
  function drawPad(done) {
    var p = popup(T('Draw the signature', 'সিগনেচার আঁকুন'), '<canvas width="360" height="140" style="width:100%;border:2px dashed #cbd5e1;border-radius:12px;touch-action:none;background:#fff"></canvas><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:9px"><button type="button" data-c style="' + BT + '">' + T('Clear', 'মুছুন') + '</button><button type="button" data-s style="' + BTP + '">' + T('Save', 'সেভ করুন') + '</button></div>');
    var c = p.querySelector('canvas'), g = c.getContext('2d'), on = false, used = false;
    g.lineWidth = 2.4; g.lineCap = 'round'; g.strokeStyle = '#0b2a6f';
    var at = function (e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.onpointerdown = function (e) { on = true; used = true; c.setPointerCapture(e.pointerId); var q = at(e); g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[0] + 0.1, q[1]); g.stroke(); };
    c.onpointermove = function (e) { if (!on) return; var q = at(e); g.lineTo(q[0], q[1]); g.stroke(); };
    c.onpointerup = c.onpointercancel = function () { on = false; };
    p.querySelector('[data-c]').onclick = function () { g.clearRect(0, 0, c.width, c.height); used = false; };
    p.querySelector('[data-s]').onclick = function () { if (!used) return toast(T('Draw first', 'আগে আঁকুন'), 'error'); var u = c.toDataURL('image/png'); p.remove(); procSig(u, done); };
  }
  function popup(title, bodyHtml) {
    var d = document.createElement('div'); d.className = 'scs-ui';
    d.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:10px';
    d.innerHTML = '<div style="width:100%;max-width:560px;max-height:94vh;overflow:auto;background:#fff;color:#0f172a;border-radius:18px;padding:16px;font:13px/1.5 system-ui,sans-serif"><div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px"><b style="font-size:15px">' + title + '</b><button type="button" data-x style="border:0;background:#f1f5f9;border-radius:9px;padding:6px 11px;cursor:pointer;font-weight:800">✕</button></div><div data-body>' + bodyHtml + '</div></div>';
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
    document.body.appendChild(d); return d;
  }
  var BT = 'border:1px solid #cbd5e1;background:#fff;color:#0f172a;border-radius:10px;padding:6px 11px;cursor:pointer;font-weight:700;font-size:12px', BTP = 'border:0;background:#e91e63;color:#fff;border-radius:10px;padding:7px 14px;cursor:pointer;font-weight:800;font-size:12px';

  /* ---------- v38: অ্যাডমিন → সিগনেচার সেটআপ (Admin Console থেকেও) ---------- */
  var SG = { data: null, loading: false, err: '' };
  function sgRender() { if (S.page === 'admin' && S.admin && S.admin.tab === 'sign') render(); }
  function sgLoad() {
    if (SG.loading) return;
    SG.loading = true; SG.err = '';
    syncSupers().then(function () { return call('scsSignPanel', S.token); }).then(function (r) { SG.loading = false; SG.data = r; sgRender(); })
      .catch(function (e) { SG.loading = false; SG.err = (e && e.message) || String(e); sgRender(); });
  }
  var CARD = 'bg-white dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-slate-300 dark:border-slate-700';
  var SB = 'px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[11px] font-bold cursor-pointer';
  /* v43: প্রতিটি সিগনেচারের উপরে প্রতিষ্ঠানের নাম, নিচে নাম ও পদবি — এখান থেকে সেটআপ */
  function textForm() {
    var d = SG.data, IN = 'mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold px-2 py-2';
    var box = function (i) {
      var t = (d.text && d.text[i]) || { org: '', name: '', title: '' };
      var s = d.supers.filter(function (x) { return x.key === d.picks[i]; })[0] || {};
      var person = d.people.filter(function (x) { return x.key === d.picks[i]; })[0] || {};
      var f = function (k, label, ph) { return '<label class="block text-[11px] font-bold text-slate-500 mt-2">' + h(label) + '<input type="text" data-scs-lib="no" maxlength="80" value="' + h(t[k]) + '" placeholder="' + h(ph) + '" oninput="scsSgText(' + i + ',\'' + k + '\',this.value)" class="' + IN + '"></label>'; };
      var pv = function (id, v, st) { return '<div id="scsPv' + id + i + '" style="' + st + '">' + (h(v) || '&nbsp;') + '</div>'; };
      return '<div class="rounded-xl border border-slate-200 dark:border-slate-700 p-3"><b class="text-xs">' + h(T('Signature ', 'সিগনেচার ') + (i + 1)) + '</b>' +
        f('org', T('Line above the signature (empty = hidden)', 'সিগনেচারের উপরের লেখা (ফাঁকা = দেখাবে না)'), 'Swarup Construction Solution') +
        f('name', T('Name (empty = from account)', 'নাম (ফাঁকা = অ্যাকাউন্ট থেকে)'), s.name || '') +
        f('title', T('Designation (empty = from account)', 'পদবি (ফাঁকা = অ্যাকাউন্ট থেকে)'), s.designation || 'Super Admin') +
        '<div style="background:#fff;color:#000;border:1px dashed #cbd5e1;border-radius:8px;padding:10px;margin-top:10px;text-align:center">' + pv('Org', t.org, 'font-size:12px;font-weight:800') +
        '<div style="height:42px;display:flex;align-items:flex-end;justify-content:center">' + (person.sign ? '<img src="' + h(person.sign) + '" alt="" style="max-height:40px;max-width:160px;object-fit:contain">' : '') + '</div><div style="width:180px;margin:0 auto;border-top:1px solid #000"></div>' +
        pv('Name', t.name || s.name, 'font-size:11px;font-weight:800') + pv('Title', t.title || s.designation || 'Super Admin', 'font-size:10px') + '</div></div>';
    };
    return '<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">' + box(0) + box(1) + '</div><div class="flex justify-end mt-3"><button type="button" onclick="scsSgTextSave()" class="px-4 py-2 rounded-xl text-xs font-bold bg-pink-600 text-white cursor-pointer">' + h(T('Save signature text', 'সিগনেচারের লেখা সেভ করুন')) + '</button></div>';
  }
  window.scsSgText = function (i, k, v) {
    var d = SG.data; if (!d || !d.text) return;
    d.text[i][k] = v; SG.dirty = true;
    var s = d.supers.filter(function (x) { return x.key === d.picks[i]; })[0] || {};
    var el = document.getElementById('scsPv' + k.charAt(0).toUpperCase() + k.slice(1) + i);
    if (el) el.textContent = v || (k === 'name' ? s.name : k === 'title' ? (s.designation || 'Super Admin') : '') || '\u00a0';
  };
  window.scsSgTextSave = function () {
    call('scsTotalTextSave', S.token, JSON.stringify(SG.data.text)).then(function (r) { SG.dirty = false; SG.data = r; TR.data = null; sgRender(); toast(T('Saved', 'সেভ হয়েছে'), 'success'); }).catch(function (e) { toast((e && e.message) || 'Failed', 'error'); });
  };
  window.scsAdminSigns = function () {
    if (!SG.data) {
      if (SG.err) return '<div class="' + CARD + ' text-sm text-rose-600">' + h(SG.err) + ' <button type="button" class="' + SB + '" onclick="scsSgReload()">' + h(T('Try again', 'আবার চেষ্টা')) + '</button></div>';
      setTimeout(sgLoad, 0);
      return '<div class="py-12 flex justify-center">' + ic('loader-circle', 'w-8 h-8 animate-spin text-pink-600') + '</div>';
    }
    var d = SG.data;
    var pick = function (i) {
      return '<label class="block text-[11px] font-bold text-slate-500">' + h(T('Signature ', 'সিগনেচার ') + (i + 1)) + '<select id="scsSgP' + i + '" onchange="scsSgPick()" class="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold px-2 py-2">' +
        (d.supers.length ? d.supers.map(function (s) { return '<option value="' + h(s.key) + '"' + (d.picks[i] === s.key ? ' selected' : '') + '>' + h(s.name + (s.designation ? ' — ' + s.designation : '')) + '</option>'; }).join('') : '<option value="">' + h(T('No Super Admin found', 'কোনো Super Admin পাওয়া যায়নি')) + '</option>') + '</select></label>';
    };
    var rows = d.people.map(function (e, i) {
      return '<div class="flex flex-wrap items-center gap-2 py-2.5 border-b border-slate-200 dark:border-slate-800"><div class="flex-1 min-w-[150px]"><b class="text-xs">' + h(e.name) + '</b>' + (e.isSuper ? ' <span class="text-[9px] font-black uppercase bg-pink-100 text-pink-700 rounded px-1.5 py-0.5">Super Admin</span>' : '') + '<div class="text-[11px] text-slate-500">' + h([e.designation, /^uid:/.test(e.key) ? '' : e.key].filter(Boolean).join(' · ')) + '</div></div>' +
        (e.sign ? '<img src="' + h(e.sign) + '" alt="" style="height:34px;width:112px;object-fit:contain;background:#fff;border:1px solid #e2e8f0;border-radius:6px">' : '<span class="text-[11px] font-bold text-amber-600" style="width:112px;text-align:center">' + h(T('Not set', 'সেট নেই')) + '</span>') +
        '<div class="flex gap-1.5"><button type="button" class="' + SB + '" onclick="scsSg(\'lib\',' + i + ')">📚 ' + h(T('Documents', 'ডকুমেন্টস')) + '</button><button type="button" class="' + SB + '" onclick="scsSg(\'up\',' + i + ')">🖼️ ' + h(T('Upload', 'আপলোড')) + '</button><button type="button" class="' + SB + '" onclick="scsSg(\'draw\',' + i + ')">✍️ ' + h(T('Draw', 'আঁকুন')) + '</button>' +
        (e.sign ? '<button type="button" class="' + SB + '" onclick="scsSg(\'rm\',' + i + ')">🗑</button>' : '') + '</div></div>';
    }).join('') || '<p class="text-xs text-slate-500 py-4">' + h(T('Nobody found.', 'কাউকে পাওয়া যায়নি।')) + '</p>';
    return '<div class="space-y-3"><div class="' + CARD + '"><h2 class="text-sm font-bold mb-1">' + h(T('Total Summary — two signatures (bottom right)', 'টোটাল সামারি — নিচে ডান পাশের দুই সিগনেচার')) + '</h2><p class="text-[11px] text-slate-500 mb-2">' + h(T('Super Admins only. Name and designation come from their accounts. Set each signature in the list below.', 'শুধু Super Admin। নাম ও পদবি অ্যাকাউন্ট থেকে আসে। সিগনেচার নিচের তালিকায় সেট করুন।')) + '</p><div class="grid grid-cols-1 sm:grid-cols-2 gap-3">' + pick(0) + pick(1) + '</div>' + textForm() + '</div>' +
      '<div class="' + CARD + '"><div class="flex items-center justify-between gap-2"><h2 class="text-sm font-bold">' + h(T('Everyone’s signature', 'প্রত্যেকের সিগনেচার')) + '</h2><button type="button" class="' + SB + '" onclick="scsSgReload()">' + ic('refresh-cw', 'w-3.5 h-3.5') + '</button></div><p class="text-[11px] text-slate-500">' + h(T('When this person submits a voucher, the signature prints in "Prepared By".', 'এই ব্যক্তি ভাউচার সাবমিট করলে প্রিন্টে "Prepared By" ঘরে এই সিগনেচার বসে।')) + '</p>' + rows + '</div></div>';
  };
  window.scsSgReload = function () { superDone = null; SG.dirty = false; SG.data = null; SG.err = ''; render(); };
  window.scsSgPick = function () {
    var a = document.getElementById('scsSgP0').value, b = document.getElementById('scsSgP1').value;
    call('scsTotalPickSave', S.token, a, b).then(function (r) { if (SG.dirty && SG.data) r.text = SG.data.text; SG.data = r; TR.data = null; sgRender(); toast(T('Saved', 'সেভ হয়েছে'), 'success'); }).catch(function (e) { toast((e && e.message) || 'Failed', 'error'); sgRender(); });
  };
  window.scsSg = function (act, i) {
    var e = SG.data && SG.data.people[i]; if (!e) return;
    function save(data) { call('scsSignSave', S.token, e.key, data).then(function () { e.sign = data; TR.data = null; sgRender(); toast(T('Saved', 'সেভ হয়েছে'), 'success'); }).catch(function (er) { toast((er && er.message) || 'Failed', 'error'); }); }
    if (act === 'lib') return fromLibrary(save);
    if (act === 'up') return fromDevice(save);
    if (act === 'draw') return drawPad(save);
    SCS.dialog('confirm', T('Remove this signature?', 'এই সিগনেচার মুছবেন?') + '\n' + e.name).then(function (ok) { if (ok) save(''); });
  };
  /* ভাউচার সেটিং এর দুই অ্যাপ্রুভার: ডকুমেন্টস থেকে বাছাই আর বড় ছবি নিজে থেকে ছোট */
  function setAppr(i, u) { if (!S.admin.ap || !S.admin.ap[i]) return; S.admin.ap[i].sign = u; render(); toast(T('Added — press Save.', 'বসেছে — এবার Save চাপুন।'), 'success'); }
  window.scsApprPick = function (i) { fromLibrary(function (u) { setAppr(i, u); }); };
  window.scsApprFile = function (i, src, file) { procSig(src, function (u) { var a = file && window.SCS && SCS.assetOf && SCS.assetOf(file); if (a) SCS.linkImage(a, u, { w: 420, h: 170, max: SIG_MAX, clear: 1 }); setAppr(i, u); }); };

  /* ---------- নিজের সিগনেচার (⚙ মেনু) ---------- */
  window.scsMySigns = function () {
    var d = popup(T('Signature setup', 'সিগনেচার সেটআপ'), T('Loading…', 'আসছে…')), body = d.querySelector('[data-body]'), list = [];
    function draw() {
      body.innerHTML = '<p style="color:#64748b;margin:0 0 9px">' + T('This signature is placed automatically in "Prepared By" when the voucher is submitted.', 'ভাউচার সাবমিট করলে "Prepared By" ঘরে এই সই নিজে থেকে বসবে।') + '</p>' +
        (list.length ? list.map(function (e, i) { var nm = (empById(e.id) || {}).name || e.name || e.id; return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;border-bottom:1px solid #e2e8f0;padding:8px 0"><div style="flex:1;min-width:120px"><b>' + h(nm) + '</b><div style="font-size:11px;color:#64748b">' + h(e.id) + '</div></div>' + (e.sign ? '<img src="' + h(e.sign) + '" style="height:32px;max-width:120px;object-fit:contain;border:1px solid #e2e8f0;border-radius:6px">' : '<span style="font-size:11px;color:#b45309">' + T('Not set', 'সেট নেই') + '</span>') + '<button type="button" data-lib="' + i + '" style="' + BT + '">📚 ' + T('Documents', 'ডকুমেন্টস') + '</button><button type="button" data-draw="' + i + '" style="' + BT + '">✍️ ' + T('Draw', 'আঁকুন') + '</button><button type="button" data-up="' + i + '" style="' + BT + '">🖼️ ' + T('Upload', 'ছবি') + '</button>' + (e.sign ? '<button type="button" data-rm="' + i + '" style="' + BT + '">🗑</button>' : '') + '</div>'; }).join('') : '<p>' + T('No employee ID is linked to your account.', 'আপনার অ্যাকাউন্টে কোনো Employee ID যুক্ত নেই।') + '</p>');
    }
    function save(i, data) { call('scsSignSave', S.token, list[i].id, data).then(function () { list[i].sign = data; SG.data = null; draw(); toast(T('Saved', 'সেভ হয়েছে'), 'success'); }).catch(function (er) { toast((er && er.message) || 'Failed', 'error'); }); }
    body.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      var on = function (a) { return t.hasAttribute(a) ? +t.getAttribute(a) : -1; }, i;
      if ((i = on('data-lib')) >= 0) return fromLibrary(function (u) { save(i, u); });
      if ((i = on('data-draw')) >= 0) { var k = i; return drawPad(function (u) { save(k, u); }); }
      if ((i = on('data-up')) >= 0) { var j = i; return fromDevice(function (u) { save(j, u); }); }
      if ((i = on('data-rm')) >= 0) { var m = i; SCS.dialog('confirm', T('Remove this signature?', 'এই সিগনেচার মুছবেন?')).then(function (ok) { if (ok) save(m, ''); }); }
    });
    call('scsSignList', S.token).then(function (r) { list = r || []; draw(); }).catch(function (er) { body.textContent = (er && er.message) || 'Failed'; });
  };

  /* ---------- অ্যাপ লোড হলে: ভাউচার ডিলিট, সাবমিট, গিয়ার মেনু ---------- */
  function apply() {
    if (window.__scsV34 || typeof window.openSubmit !== 'function') return;
    window.__scsV34 = true;
    (function w(n) { if (window.S && S.token && window.SCS && SCS.me) syncSupers(); else if (n < 40) setTimeout(function () { w(n + 1); }, 500); })(0);   /* v66: সুপার অ্যাডমিনের তালিকা অ্যাপ খুললেই সেভ হয় */
    /* v38: অ্যাপ্রুভারের সিগনেচার আপলোড — বড় ছবিও নিজে থেকে ছোট হয় */
    window.uploadSign = function (inp, i) { var f = inp.files[0]; if (!f) return; var rd = new FileReader(); rd.onload = function () { window.scsApprFile(i, rd.result, f); }; rd.readAsDataURL(f); };
    /* Asset Configure: লাইব্রেরি থেকে বাছা লোগো ছোট করে বসানো আর মনে রাখা */
    var pickLogo = window.uploadLogo;
    if (pickLogo) window.uploadLogo = function (inp) {
      var f = inp.files && inp.files[0], a = f && window.SCS && SCS.assetOf && SCS.assetOf(f);
      if (!a) return pickLogo.apply(this, arguments);
      var spec = { w: 300, h: 120, max: 42000 };
      SCS.assetCopy(a, spec).then(function (d) { SCS.linkImage(a, d, spec); saveSet({ logo: d }); }).catch(function (e) { toast((e && e.message) || 'Failed', 'error'); });
    };
    /* v43: সাবমিট করা খরচ মোছা = অ্যাডমিন পিন বাধ্যতামূলক */
    window.pinDeleteVoucher = function (id) {
      var v = findV(id) || { id: id, total: 0 };
      confirmBox(T('Delete this voucher?', 'এই ভাউচার ডিলিট করবেন?'), vNo(v) + (v.empName ? ' • ' + v.empName : '') + ' • ' + tk(v.total || 0) + T(' — needs the admin PIN. It is kept in the activity log.', ' — অ্যাডমিন পিন লাগবে। অ্যাক্টিভিটি লগে থাকবে।'), function () {
        askPin(t('adminPin'), T('Enter the admin PIN to delete the voucher', 'ভাউচার ডিলিট করতে অ্যাডমিন পিন দিন'), function (pin, M) {
          api('deleteVoucher', S.token, id, pin).then(function () {
            S.modal = null; renderModal(); QC = {}; TR.data = null;
            if (S.vview && S.vview.id === id) { S.vview.dirty = true; closeVoucher(); }
            refreshAfterChange(); toast(T('Voucher deleted.', 'ভাউচার ডিলিট হয়েছে।'), 'success');
          }, function (e) { pinFail(M, e); });
        });
      });
    };
    /* সাবমিট / অ্যাপ্রুভ করা ভাউচারের একটি খরচের সারি মুছতেও অ্যাডমিন পিন */
    var reDelNow = window.reDel;
    window.reDel = function (ctx, key) {
      var v = ctx === 'modal' && S.vview && S.vview.v, E = RE[ctx], r = E && findRow(E, key);
      if (!v || !r || !(r.id || r.st === 'saving') || (v.status !== 'Submitted' && v.status !== 'Approved')) return reDelNow(ctx, key);
      askPin(t('adminPin'), T('Enter the admin PIN to delete this expense', 'এই খরচ মুছতে অ্যাডমিন পিন দিন'), function (pin, M) {
        api('verifyAdminPin', S.token, pin).then(function (ok) {
          if (!ok) return pinFail(M, { message: T('Wrong admin PIN!', 'ভুল অ্যাডমিন পিন!') });
          window.__scsItemPin = pin; S.modal = null; renderModal(); reDelNow(ctx, key);
        }, function (e) { pinFail(M, e); });
      });
    };
    /* v36: হাতে সিগনেচার দেওয়ার কোনো ধাপ নেই। দুইবার নিশ্চিত করলেই সাবমিট; সেভ করা সিগনেচার ও সাবমিটের সময় ভাউচারে নিজে থেকে বসে */
    function direct(id, empId, extra, fromList) {
      (empId ? Promise.resolve(empId) : call('getVoucher', S.token, id).then(function (v) { return v.empId; })).then(function (eid) { return call('scsSignGet', S.token, eid || ''); }).catch(function () { return null; }).then(function (s) {
        var note = s === null ? '' : s ? T('\n\nThe saved signature and the time are added automatically.', '\n\nসেভ করা সিগনেচার আর সময় নিজে থেকে বসবে।')
          : T('\n\n⚠ No saved signature for this person yet (Admin → Signature Setup). The signature box will stay empty.', '\n\n⚠ এই জনের সিগনেচার এখনো সেভ করা নেই (অ্যাডমিন → সিগনেচার সেটআপ)। সিগনেচারের ঘর ফাঁকা থাকবে।');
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

/* =====================================================================
 *  v40: (১) মেনুতে ক্লিক করলে উপরের বার আর মেনু নতুন করে বানানো হয় না — শুধু যেটুকু বদলেছে (কাঁপে না)
 *       (২) রিয়েল-টাইম: অন্য কেউ কিছু বদলালে খোলা পাতা নিজে থেকে, কোনো লোডিং ছাড়াই, নতুন ডাটা দেখায়
 * ===================================================================== */
(function () {
  var shell = null, prev = null;
  function injected(n) { return n.nodeType === 1 && (n.classList.contains('scs-ui') || n.classList.contains('scs-gear-wrap') || n.hasAttribute('data-scs-gear')); }
  function attrs(o, n, l) {
    var names = {}, i;
    for (i = 0; i < o.attributes.length; i++) names[o.attributes[i].name] = 1;
    for (i = 0; i < n.attributes.length; i++) names[n.attributes[i].name] = 1;
    Object.keys(names).forEach(function (k) {
      var a = o.getAttribute(k), b = n.getAttribute(k);
      if (a === b) return;
      if (k === 'class') {                       // SCS এর যোগ করা ক্লাস থেকে যায়
        var A = (a || '').split(/\s+/).filter(Boolean), Bc = (b || '').split(/\s+/).filter(Boolean);
        A.forEach(function (c) { if (Bc.indexOf(c) < 0) l.classList.remove(c); });
        Bc.forEach(function (c) { l.classList.add(c); });
      } else if (b === null) l.removeAttribute(k); else l.setAttribute(k, b);
    });
  }
  function patch(o, n, l) {
    if (n.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) l.nodeValue = n.nodeValue; return; }
    if (n.tagName === 'MAIN') {                  // মেনুর নিচের অংশ: নতুন করে আঁকা
      attrs(o, n, l);
      if (!o.isEqualNode(n) || l.querySelector('input,select,textarea')) l.innerHTML = n.innerHTML;
      return;
    }
    if (o.isEqualNode(n)) return;
    attrs(o, n, l);
    var live = [].filter.call(l.childNodes, function (c) { return !injected(c); });
    var same = o.childNodes.length === n.childNodes.length && live.length === o.childNodes.length &&
      [].every.call(o.childNodes, function (c, i) { return c.nodeName === n.childNodes[i].nodeName && c.nodeName === live[i].nodeName; });
    if (!same) { l.innerHTML = n.innerHTML; return; }
    for (var i = 0; i < live.length; i++) patch(o.childNodes[i], n.childNodes[i], live[i]);
  }
  window.scsPaint = function (root, html) {
    var tp = document.createElement('template'); tp.innerHTML = html;
    var next = tp.content.firstElementChild;
    if (!prev || !shell || root.firstElementChild !== shell) { root.innerHTML = html; shell = root.firstElementChild; prev = next; return; }
    patch(prev, next, shell);
    prev = next;
    var spin = next.querySelector('#sync-ic'), ls = shell.querySelector('#sync-ic');
    if (spin && ls) ls.className = spin.className;
    var ns = next.querySelectorAll('nav select'), lsel = shell.querySelectorAll('nav select');
    [].forEach.call(ns, function (s, i) { var op = s.querySelector('option[selected]'); if (op && lsel[i]) lsel[i].value = op.value; });
  };

  /* ---------- রিয়েল-টাইম ---------- */
  var tm = null, running = false, again = false;
  function busy() {
    var a = document.activeElement;
    return !!(S.modal || S.ddOpen || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) || document.body.classList.contains('printing'));
  }
  function later(ms) { clearTimeout(tm); tm = setTimeout(live, ms); }
  function live() {
    if (!window.S || !S.token || !S.boot) return;
    if (busy()) return later(1500);              // লেখার মাঝে পাতা বদলায় না
    if (running) { again = true; return; }
    running = true;
    var done = function () { running = false; if (again) { again = false; later(200); } };
    call('getBootstrap', S.token).then(function (b) {
      S.boot = b; try { LS.set('scs_boot', JSON.stringify(b)); } catch (e) {}
      if (busy()) { later(1500); return; }
      if (S.vview) {
        if (RE.modal) return;                    // অ্যাডমিন এডিট চলছে
        var M = S.vview;
        return call('getVoucher', S.token, M.v.id).then(function (v) { if (S.vview === M && JSON.stringify(v) !== JSON.stringify(M.v)) { M.v = v; M.dirty = true; render(); } }, function () {});
      }
      if (S.page === 'dashboard') loadDash();
      else if (S.page === 'all') loadAll(true);
      else if (S.page === 'new') loadDraftCount();
      else if (S.page === 'total') { if (window.scsTrQuiet) window.scsTrQuiet(); }
      else if (S.page === 'admin' && S.admin && S.admin.tab === 'queue') loadAdminTab(true);
    }).then(done, done);
  }
  var H = window.SCS_GAS_HOST;
  if (H) H.onRemoteChange.push(function () { later(50); });
  setTimeout(function () { new Image().src = 'voucher-form.svg?v=42'; }, 2500);   // v41: ভাউচার ফর্ম আগে থেকে নামানো
})();

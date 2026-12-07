/* =====================================================================
 *  SCS Product Purchase — কোন কোম্পানি থেকে কী প্রোডাক্ট কেনা হলো, কত দেওয়া হলো, কত বাকি / অগ্রিম
 *  (Apps Script থেকে বানানো না; সরাসরি Supabase এর purchase_companies, purchase_entries টেবিলে চলে)
 *  চেহারা SCS Projects অ্যাপের মতো (ui.css সেখানকার স্টাইল)।
 *  - Dashboard · Purchase (কোম্পানি → সেই কোম্পানির ক্রয় হিসাব)
 *  - হিসাব: ব্যালেন্স = আগের ব্যালেন্স + Amount − Return − Payment (তারিখের ক্রমে)
 *           ব্যালেন্স ধনাত্মক হলে DUE, ঋণাত্মক হলে ADVANCED PAYMENT
 *  - যোগ ও সংশোধন: অ্যাপের যেকোনো ইউজার (Edit Mode); ডিলিট: শুধু অ্যাপ Admin
 * ===================================================================== */
(function () {
  'use strict';
  var APP = 'product-purchase', TC = 'purchase_companies', TE = 'purchase_entries';
  var EMBED = /[?&]scs_embed=admin\b/.test(location.search) && window.top !== window;
  var ME, sb;
  var D = { companies: [], entries: [], ready: false };

  var L = function (en, bn) { return SCS.t(en, bn); };
  var esc = function (s) { return SCS.esc(s == null ? '' : String(s)); };
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- তারিখ (ঢাকার সময়) ---------- */
  var TZ = (window.SCS_CONFIG || {}).TIMEZONE || 'Asia/Dhaka';
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  var pad = function (x) { return (x < 10 ? '0' : '') + x; };
  var dmy = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? m[3] + '.' + m[2] + '.' + m[1] : ''; };
  var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MB = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

  /* ---------- সংখ্যা ---------- */
  var n = function (v) { var x = Number(v); return isFinite(x) ? x : 0; };
  var r2 = function (v) { return Math.round(n(v) * 100) / 100; };
  var fmt = function (v) { return n(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }); };
  var money = function (v) { return '৳ ' + fmt(v); };
  var blank0 = function (v) { return n(v) ? fmt(v) : ''; };

  var S = {
    view: 'dash', cid: '', edit: false, gper: 'life', year: +today().slice(0, 4), month: +today().slice(5, 7),
    day: today(), q: '', vm: 'card', sort: 'name', lq: '', theme: localStorage.getItem('scs_purchase_theme') || 'light'
  };
  try { S.vm = localStorage.getItem('scs_purchase_vm') || 'card'; } catch (e) {}

  /* ---------- আইকন ---------- */
  var IC = {
    dash: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    cart: '<circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2 2h2l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L22 7H5.1"/>',
    cl: '<path d="m15 18-6-6 6-6"/>', cr: '<path d="m9 18 6-6-6-6"/>', arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    cal: '<path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    edit: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    build: '<path d="M3 21h18M5 21V5l8-3v19M19 21V10l-6-3M8 8h2M8 12h2M8 16h2"/>',
    wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a2 2 0 0 1-2-2V5"/><path d="M17 14h.01"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>', trend: '<path d="M22 7 13.5 15.5l-5-5L2 17M16 7h6v6"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>'
  };
  var ic = function (k, cls) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="' + (cls || 'w-3.5 h-3.5') + '" aria-hidden="true">' + IC[k] + '</svg>'; };

  /* ---------- SCS Projects এর ক্লাস ---------- */
  var BTN_P = 'px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-sm shadow-pink-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer';
  var BTN_S = 'flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-pink-50 hover:text-pink-600 hover:border-pink-300 dark:hover:bg-slate-700 active:scale-95 transition-all cursor-pointer shadow-xs';
  var NAVB = 'flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer active:scale-95 ';
  var NAV_ON = NAVB + 'bg-pink-600 text-white shadow-sm shadow-pink-600/30';
  var NAV_OFF = NAVB + 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-slate-700';
  var INP = 'w-full p-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-slate-50 dark:bg-slate-800 text-xs';
  var LBL = 'block text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1';
  var PILL = 'text-[11px] px-2 py-0.5 rounded-full bg-pink-50 dark:bg-pink-950/60 text-pink-700 dark:text-pink-300 font-bold border border-pink-200 dark:border-pink-800';
  var TH = 'py-2 px-2 border border-slate-600';
  var TD = 'py-1.5 px-2 border border-slate-300 dark:border-slate-700';
  var TDN = TD + ' text-right font-mono';
  var CARD = 'bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800';
  var HB = 'flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/15 hover:bg-white/25 active:scale-95 transition-all border border-white/25 cursor-pointer text-white';

  /* ---------- হিসাব ---------- */
  var company = function (id) { return D.companies.filter(function (c) { return c.id === id; })[0]; };
  var order = function (a, b) { return String(a.purchase_date).localeCompare(String(b.purchase_date)) || String(a.created_at).localeCompare(String(b.created_at)); };
  /** এক কোম্পানির সব এন্ট্রি তারিখের ক্রমে, প্রতিটার পরে চলতি ব্যালেন্স (bal) ও ক্রমিক (sl) সহ */
  function ledger(cid) {
    var bal = 0;
    return D.entries.filter(function (e) { return e.company_id === cid; }).sort(order).map(function (e, i) {
      bal = r2(bal + n(e.amount) - n(e.return_amount) - n(e.payment));
      return { e: e, sl: i + 1, bal: bal };
    });
  }
  var balanceOf = function (cid) { var l = ledger(cid); return l.length ? l[l.length - 1].bal : 0; };
  var dueOf = function (bal) { return bal > 0 ? bal : 0; };
  var advOf = function (bal) { return bal < 0 ? -bal : 0; };
  function sum(list) {
    var T = { qty: 0, amount: 0, payment: 0, ret: 0, retQty: 0, count: list.length };
    list.forEach(function (e) { T.qty += n(e.qty); T.amount += n(e.amount); T.payment += n(e.payment); T.ret += n(e.return_amount); T.retQty += n(e.return_qty); });
    return T;
  }
  function balances() {
    var due = 0, adv = 0, cos = 0;
    D.companies.forEach(function (c) { var b = balanceOf(c.id); due += dueOf(b); adv += advOf(b); if (b > 0) cos++; });
    return { due: due, adv: adv, dueCos: cos };
  }
  var monthPre = function () { return S.year + '-' + pad(S.month); };
  var inPeriod = function (e) { return S.gper !== 'month' || String(e.purchase_date).indexOf(monthPre()) === 0; };
  var moName = function () { return (SCS.lang === 'bn' ? MB : MN)[S.month - 1] + ' ' + S.year; };
  var periodLabel = function () { return S.gper === 'month' ? moName() : L('Lifetime', 'লাইফটাইম'); };

  /* ---------- ডাটা ---------- */
  function fetchAll(table, col) {
    var out = [];
    var page = function (i) {
      return SCS.q(sb.from(table).select('*').order(col).order('id').range(i * 1000, i * 1000 + 999)).then(function (r) {
        out = out.concat(r || []);
        return (r || []).length === 1000 && i < 99 ? page(i + 1) : out;
      });
    };
    return page(0);
  }
  var loadError = '';
  function load() {
    return Promise.all([fetchAll(TC, 'name'), fetchAll(TE, 'purchase_date')]).then(function (r) {
      D.companies = r[0]; D.entries = r[1]; D.ready = true; loadError = '';
    });
  }
  function refresh() {
    return load().then(render, function (e) { loadError = SCS.err(e); render(); });
  }
  var fail = function (e) { var m = SCS.err(e); SCS.toast('⚠️ ' + m); };

  /* ---------- মডাল ---------- */
  function modal(title, body, wide) {
    $('modal').innerHTML = '<div class="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-xs"><div class="w-full ' + (wide ? 'max-w-2xl' : 'max-w-md') + ' max-h-[92vh] overflow-y-auto rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-900 dark:text-slate-100">' +
      '<div class="flex items-center justify-between mb-4"><h3 class="text-base font-black">' + title + '</h3><button type="button" data-a="mclose" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-500">' + ic('x', 'w-4 h-4') + '</button></div>' + body + '</div></div>';
    var f = $('modal').querySelector('[autofocus]'); if (f) setTimeout(function () { f.focus(); }, 40);
  }
  var closeModal = function () { $('modal').innerHTML = ''; };
  var fld = function (label, inner, cls) { return '<div class="' + (cls || '') + '"><label class="' + LBL + '">' + label + '</label>' + inner + '</div>'; };
  var inp = function (name, val, type, extra) { return '<input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" class="' + INP + '" data-scs-lib="no" autocomplete="off" ' + (extra || '') + '>'; };
  var num = function (name, val, extra) { return inp(name, n(val) ? val : '', 'number', 'min="0" step="any" inputmode="decimal" placeholder="0" ' + (extra || '')); };
  var formButtons = function (again) {
    return '<div class="flex justify-end flex-wrap gap-2 mt-4"><button type="button" data-a="mclose" class="' + BTN_S + '">' + L('Cancel', 'বাতিল') + '</button>' +
      (again ? '<button type="submit" value="again" class="' + BTN_S + '">' + ic('plus') + '<span>' + L('Save & add another', 'সেভ করে আরেকটা') + '</span></button>' : '') +
      '<button type="submit" value="save" class="' + BTN_P + '">' + ic('check') + '<span>' + L('Save', 'সেভ করুন') + '</span></button></div>';
  };

  /* ---------- কোম্পানি ফর্ম ---------- */
  function companyForm(c) {
    c = c || {};
    modal(c.id ? L('Edit company', 'কোম্পানি সংশোধন') : L('Add company', 'কোম্পানি যোগ করুন'),
      '<form id="coform" data-id="' + esc(c.id || '') + '" class="grid grid-cols-2 gap-3">' +
      fld(L('Company name *', 'কোম্পানির নাম *'), inp('name', c.name, 'text', 'required autofocus maxlength="150"'), 'col-span-2') +
      fld(L('Address', 'ঠিকানা'), inp('address', c.address), 'col-span-2') +
      fld(L('Contact person', 'কন্টাক্ট পারসন'), inp('contact_person', c.contact_person)) +
      fld(L('Mobile', 'মোবাইল'), inp('mobile', c.mobile, 'tel')) +
      fld(L('Note', 'নোট'), inp('note', c.note), 'col-span-2') +
      '<div class="col-span-2">' + formButtons() + '</div></form>');
  }

  /* ---------- ক্রয় / পেমেন্ট ফর্ম ---------- */
  function entryForm(e, payOnly) {
    var cid = e ? e.company_id : S.cid, c = company(cid); if (!c) return;
    e = e || { purchase_date: today() };
    if (e.id) payOnly = !String(e.product_name || '').trim() && !n(e.amount);
    var seen = {}, rates = {};
    D.entries.filter(function (x) { return x.product_name; }).sort(order).forEach(function (x) { if (x.company_id === cid) { seen[x.product_name] = 1; rates[x.product_name] = x.rate; } });
    var title = (e.id ? L('Edit', 'সংশোধন') : payOnly ? L('Add payment', 'পেমেন্ট যোগ') : L('Add purchase', 'ক্রয় এন্ট্রি')) + ' — ' + esc(c.name);
    var pay = fld(L('PAYMENT (৳)', 'পেমেন্ট (৳)'), num('payment', e.payment, payOnly ? 'autofocus' : '')) +
      fld(L('PAYMENT DATE', 'পেমেন্টের তারিখ'), inp('payment_date', e.payment_date || (payOnly ? e.purchase_date : ''), 'date')) +
      fld(L('PAYMENT DETAILS', 'পেমেন্টের বিবরণ'), inp('payment_details', e.payment_details, 'text', 'placeholder="' + L('Bank, cheque no, cash…', 'ব্যাংক, চেক নং, নগদ…') + '"'), 'col-span-2');
    var body;
    if (payOnly) {
      body = pay + fld(L('REMARK', 'মন্তব্য'), inp('remark', e.remark), 'col-span-2');
    } else {
      body = fld(L('PURCHASE DATE *', 'ক্রয়ের তারিখ *'), inp('purchase_date', e.purchase_date, 'date', 'required')) +
        fld(L('PRODUCT NAME *', 'প্রোডাক্টের নাম *'), inp('product_name', e.product_name, 'text', 'required autofocus list="pp-prods"')) +
        '<datalist id="pp-prods">' + Object.keys(seen).sort().map(function (p) { return '<option value="' + esc(p) + '" data-rate="' + n(rates[p]) + '">'; }).join('') + '</datalist>' +
        fld(L('QTY', 'পরিমাণ'), num('qty', e.qty)) +
        fld(L('RATE (৳)', 'দর (৳)'), num('rate', e.rate)) +
        fld(L('AMOUNT (৳)', 'টাকা (৳)'), num('amount', e.amount), 'col-span-2') +
        '<div class="col-span-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-700">' + L('Payment', 'পেমেন্ট') + '</div>' + pay +
        '<div class="col-span-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-700">' + L('Return product', 'প্রোডাক্ট ফেরত') + '</div>' +
        fld(L('RETURN QTY', 'ফেরত পরিমাণ'), num('return_qty', e.return_qty)) +
        fld(L('RETURN AMOUNT (৳)', 'ফেরতের টাকা (৳)'), num('return_amount', e.return_amount)) +
        fld(L('REMARK', 'মন্তব্য'), inp('remark', e.remark), 'col-span-2');
    }
    modal(title, '<form id="enform" data-id="' + esc(e.id || '') + '" data-cid="' + esc(cid) + '" data-pay="' + (payOnly ? 1 : '') + '" class="grid grid-cols-2 gap-3">' + body +
      '<div id="pp-prev" class="col-span-2 text-xs font-bold rounded-xl px-3 py-2 bg-slate-100 dark:bg-slate-800"></div><div class="col-span-2">' + formButtons(!e.id) + '</div></form>', true);
    preview();
  }
  /** সেভ করলে এই কোম্পানির ব্যালেন্স কত হবে — লেখার সাথে সাথে */
  function preview() {
    var f = $('enform'), box = $('pp-prev'); if (!f || !box) return;
    var old = D.entries.filter(function (x) { return x.id === f.getAttribute('data-id'); })[0];
    var val = function (k) { return f.elements[k] ? n(f.elements[k].value) : 0; };
    var bal = r2(balanceOf(f.getAttribute('data-cid')) - (old ? n(old.amount) - n(old.return_amount) - n(old.payment) : 0) + val('amount') - val('return_amount') - val('payment'));
    box.innerHTML = L('After saving', 'সেভ করার পরে') + ': ' + (bal < 0 ? '<span class="text-emerald-600">' + L('Advanced payment', 'অগ্রিম') + ' ' + money(-bal) + '</span>' : '<span class="text-rose-600">' + L('Due', 'বাকি') + ' ' + money(bal) + '</span>');
  }
  function autoCalc(el) {
    var f = el.form, nm = el.name; if (!f || f.id !== 'enform') return;
    var E = f.elements;
    if (nm === 'product_name' && E.rate && !E.rate.value) {
      var o = [].filter.call(document.querySelectorAll('#pp-prods option'), function (x) { return x.value === el.value; })[0];
      if (o && n(o.getAttribute('data-rate'))) { E.rate.value = o.getAttribute('data-rate'); nm = 'rate'; }
    }
    if ((nm === 'qty' || nm === 'rate') && E.qty && E.rate && E.qty.value && E.rate.value) E.amount.value = r2(n(E.qty.value) * n(E.rate.value));
    if (nm === 'amount' && E.qty && n(E.qty.value) && E.amount.value) E.rate.value = Math.round(n(E.amount.value) / n(E.qty.value) * 10000) / 10000;
    if (nm === 'return_qty' && E.rate && n(E.rate.value)) E.return_amount.value = E.return_qty.value ? r2(n(E.return_qty.value) * n(E.rate.value)) : '';
    preview();
  }

  /* ---------- সেভ ---------- */
  var saving = false;
  function submitForm(form, again) {
    if (saving) return;
    var E = form.elements, id = form.getAttribute('data-id'), row = {}, job;
    var str = function (k) { return E[k] ? String(E[k].value).trim() : ''; };
    if (form.id === 'coform') {
      ['name', 'address', 'contact_person', 'mobile', 'note'].forEach(function (k) { row[k] = str(k); });
      if (!row.name) return SCS.toast(L('Enter the company name.', 'কোম্পানির নাম দিন।'));
      var dup = D.companies.some(function (c) { return c.id !== id && c.name.trim().toLowerCase() === row.name.toLowerCase(); });
      if (dup) return SCS.toast(L('A company with this name already exists.', 'এই নামে কোম্পানি আগে থেকেই আছে।'));
      job = id ? SCS.q(sb.from(TC).update(row).eq('id', id)) : SCS.q(sb.from(TC).insert(row));
    } else {
      var payOnly = !!form.getAttribute('data-pay');
      row.company_id = form.getAttribute('data-cid');
      row.payment = r2(str('payment')); row.payment_details = str('payment_details'); row.remark = str('remark');
      row.payment_date = str('payment_date') || null;
      if (payOnly) {
        if (!row.payment) return SCS.toast(L('Enter the payment amount.', 'পেমেন্টের টাকা দিন।'));
        row.payment_date = row.payment_date || today();
        row.purchase_date = row.payment_date;
        row.product_name = ''; row.qty = 0; row.rate = 0; row.amount = 0; row.return_qty = 0; row.return_amount = 0;
      } else {
        row.purchase_date = str('purchase_date'); row.product_name = str('product_name');
        ['qty', 'rate', 'amount', 'return_qty', 'return_amount'].forEach(function (k) { row[k] = n(str(k)); });
        if (!row.purchase_date || !row.product_name) return SCS.toast(L('Enter the date and product name.', 'তারিখ ও প্রোডাক্টের নাম দিন।'));
        if (row.payment && !row.payment_date) row.payment_date = row.purchase_date;
      }
      job = id ? SCS.q(sb.from(TE).update(row).eq('id', id)) : SCS.q(sb.from(TE).insert(row));
    }
    saving = true;
    var isEntry = form.id === 'enform', pay = !!form.getAttribute('data-pay');
    job.then(function () {
      SCS.toast(L('Saved', 'সেভ হয়েছে'));
      closeModal();
      return refresh().then(function () { if (again && isEntry) entryForm(null, pay); });
    }).catch(fail).then(function () { saving = false; });
  }

  /* ---------- ডিলিট (শুধু অ্যাপ Admin) ---------- */
  function remove(table, id, title, text, after) {
    if (SCS.role !== 'admin') return SCS.toast(L('Only the app Admin can delete.', 'শুধু অ্যাপের Admin ডিলিট করতে পারেন।'));
    SCS.askAdminPin().then(function (ok) {
      if (!ok) return;
      return SCS.confirmBox(title, text, L('Yes, delete', 'হ্যাঁ, ডিলিট করুন'), true).then(function (yes) {
        if (!yes) return;
        return SCS.q(sb.from(table).delete().eq('id', id)).then(function () { SCS.toast(L('Deleted', 'ডিলিট হয়েছে')); if (after) after(); return refresh(); });
      });
    }).catch(fail);
  }

  /* ---------- হেডার ও মেনু ---------- */
  function header() {
    return '<header class="no-print sticky top-0 z-40 w-full bg-pink-600 text-white shadow-md"><div class="w-full px-2 sm:px-3 lg:px-4 h-10 flex items-center justify-between gap-2"><div class="flex items-center gap-2">' +
      '<div class="bg-white text-slate-900 px-2 py-0.5 rounded-lg shadow-xs flex items-center gap-1.5 border border-pink-200 cursor-pointer" data-a="nav" data-v="dash"><img data-scs-logo alt="SCS Logo" class="pj-tlogo" src="' + esc(SCS.logo) + '"><span class="font-extrabold text-xs sm:text-sm tracking-tight whitespace-nowrap text-slate-900 font-sans">SCS Product Purchase</span></div>' +
      '<div class="hidden md:flex items-baseline gap-2 text-[10px]"><span class="font-bold text-white">Swarup Construction Solution</span><span class="italic text-pink-200">"Honesty is our Business Capital"</span></div></div>' +
      '<div class="flex items-center gap-1">' +
      '<button type="button" data-a="lang" class="' + HB + '">' + ic('globe') + '<span class="font-bold">' + (SCS.lang === 'bn' ? 'EN' : 'বাং') + '</span></button>' +
      '<button type="button" data-a="theme" title="Dark Mode" class="p-1 rounded-lg bg-white/15 hover:bg-white/25 active:scale-95 transition-all border border-white/25 cursor-pointer text-white">' + ic(S.theme === 'dark' ? 'sun' : 'moon') + '</button>' +
      '<button type="button" data-a="logout" title="Logout" class="p-1 rounded-lg bg-rose-700/80 hover:bg-rose-800 active:scale-95 transition-all border border-rose-500/40 cursor-pointer text-white">' + ic('out') + '</button></div></div></header>';
  }
  function nav() {
    var v = S.view, mopts = '', yopts = '', y;
    (SCS.lang === 'bn' ? MB : MN).forEach(function (m, i) { mopts += '<option value="' + (i + 1) + '"' + (S.month === i + 1 ? ' selected' : '') + ' class="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">' + m + '</option>'; });
    for (y = 2022; y <= 2035; y++) yopts += '<option value="' + y + '"' + (S.year === y ? ' selected' : '') + ' class="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">' + y + '</option>';
    var ed = '<button type="button" data-a="editmode" title="Edit Mode" class="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer active:scale-95 transition-all border ' + (S.edit ? 'bg-amber-500 text-white border-amber-600 shadow-xs' : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-amber-50') + '">' + ic(S.edit ? 'edit' : 'lock', 'w-3 h-3') + '<span><span class="hidden sm:inline">' + L('Edit Mode', 'এডিট মোড') + ': </span>' + (S.edit ? 'ON' : 'OFF') + '</span></button>';
    var sub = '';
    if (v === 'purchase') {
      var vm = [['card', 'dash', 'Card'], ['list', 'box', 'List']].map(function (x) { return '<button type="button" data-a="vm" data-v="' + x[0] + '" title="' + x[2] + '" class="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ' + (S.vm === x[0] ? 'bg-pink-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800') + '">' + ic(x[1], 'w-3 h-3') + '<span class="hidden sm:inline">' + x[2] + '</span></button>'; }).join('');
      sub = '<div class="w-full border-t border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70"><div class="w-full px-2 sm:px-3 lg:px-4 py-1 flex items-center flex-wrap gap-x-3 gap-y-1"><div class="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">' + vm + '</div><div class="relative flex items-center ml-auto"><span class="absolute left-1.5 text-slate-400 pointer-events-none">' + ic('search', 'w-3 h-3') + '</span><input data-f="q" data-scs-lib="no" value="' + esc(S.q) + '" placeholder="' + L('Search…', 'সার্চ…') + '" class="pj-search pl-5 pr-1.5 py-0.5 border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-[11px]"></div></div></div>';
    }
    return '<nav class="no-print w-full bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors shadow-xs"><div class="w-full px-2 sm:px-3 lg:px-4"><div class="flex flex-row flex-wrap items-center justify-between gap-1.5 py-1"><div class="flex items-center flex-wrap gap-1.5">' +
      '<button type="button" data-a="nav" data-v="dash" class="' + (v === 'dash' ? NAV_ON : NAV_OFF) + '">' + ic('dash') + '<span>' + L('Dashboard', 'ড্যাশবোর্ড') + '</span></button>' +
      '<button type="button" data-a="nav" data-v="purchase" class="' + (v === 'purchase' || v === 'company' ? NAV_ON : NAV_OFF) + '">' + ic('cart') + '<span>' + L('Purchase', 'পারচেস') + '</span></button></div>' +
      '<div class="flex items-center gap-1.5">' + ed + '<div class="flex items-center gap-0.5 p-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">' +
      [['life', 'Lifetime', 'লাইফটাইম'], ['month', 'Monthly', 'মাসিক']].map(function (x) { return '<button type="button" data-a="gper" data-v="' + x[0] + '" class="px-1.5 py-0.5 rounded-md text-[11px] font-bold cursor-pointer active:scale-95 ' + (S.gper === x[0] ? 'bg-pink-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700') + '">' + L(x[1], x[2]) + '</button>'; }).join('') +
      '</div><div class="' + (S.gper === 'life' ? 'pj-dim ' : '') + 'flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded-lg shadow-xs"><button type="button" data-a="mprev" class="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300">' + ic('cl') + '</button>' +
      '<select data-f="month" class="bg-transparent text-[11px] font-bold text-slate-800 dark:text-slate-100 cursor-pointer">' + mopts + '</select><select data-f="year" class="bg-transparent text-[11px] font-bold text-pink-600 dark:text-pink-400 cursor-pointer border-l border-slate-200 dark:border-slate-700 pl-1">' + yopts + '</select>' +
      '<button type="button" data-a="mnext" class="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300">' + ic('cr') + '</button></div></div></div></div>' + sub + '</nav>';
  }

  /* ---------- ড্যাশবোর্ড ---------- */
  function stat(label, val, sub, grad, icn, go) {
    return '<div ' + (go ? 'data-a="nav" data-v="purchase" ' : '') + 'class="group ' + (go ? 'cursor-pointer ' : '') + 'rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-md hover:shadow-xl hover:border-pink-300 dark:hover:border-pink-900/50 transition-all duration-200 flex flex-col justify-between"><div class="flex items-center justify-between mb-3"><span class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">' + label + '</span><div class="p-2.5 rounded-2xl bg-gradient-to-tr ' + grad + ' shadow-sm group-hover:scale-110 transition-transform text-white">' + ic(icn, 'w-5 h-5') + '</div></div><div><div class="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">' + val + '</div><div class="mt-1 flex items-center justify-between text-[11px] text-slate-400"><span>' + sub + '</span>' + (go ? '<span class="text-pink-600 dark:text-pink-400 font-bold group-hover:translate-x-1 transition-transform">' + L('View', 'দেখুন') + ' →</span>' : '') + '</div></div></div>';
  }
  function tile(label, val, sub, color) {
    return '<div class="p-2.5 sm:p-3.5 rounded-2xl bg-white/5 border border-white/10 transition-all"><span class="text-[10px] sm:text-xs text-slate-400 font-semibold block mb-0.5">' + label + '</span><div class="text-sm sm:text-lg md:text-xl font-black ' + color + ' font-sans">' + val + '</div><div class="text-[9px] sm:text-[11px] text-slate-400 mt-0.5">' + sub + '</div></div>';
  }
  var thRow = function (list) { return '<thead><tr class="bg-slate-800 text-white font-bold text-center border-b border-slate-700">' + list.map(function (x) { return '<th class="' + TH + ' ' + (x[1] || '') + '">' + x[0] + '</th>'; }).join('') + '</tr></thead>'; };
  var table = function (head, rows, foot, cols, cls) { return '<div class="overflow-x-auto"><table class="w-full border-collapse text-xs font-sans print-table ' + (cls || '') + '">' + head + '<tbody class="divide-y divide-slate-300 dark:divide-slate-700 font-medium">' + (rows || '<tr><td colspan="' + cols + '" class="' + TD + ' text-center text-slate-400 py-6">' + L('No data yet', 'এখনো কোনো ডাটা নেই') + '</td></tr>') + '</tbody>' + (foot ? '<tfoot><tr class="bg-slate-100 dark:bg-slate-800 font-black text-xs border-t-2 border-slate-800">' + foot + '</tr></tfoot>' : '') + '</table></div>'; };
  var panel = function (title, inner) { return '<div class="' + CARD + ' rounded-2xl p-3 shadow-xs"><div class="text-sm font-bold mb-2 flex items-center flex-wrap gap-2">' + title + '</div>' + inner + '</div>'; };
  var pTitle = function (t) { return '<span>' + t + '</span><span class="' + PILL + '">' + esc(periodLabel()) + '</span>'; };

  /** কোম্পানি-ভিত্তিক সারাংশ টেবিল (ড্যাশবোর্ড ও Purchase এর List ভিউ) */
  function companyTable(list) {
    var T = { qty: 0, amount: 0, payment: 0, ret: 0, due: 0, adv: 0 };
    var rows = list.map(function (c, i) {
      var s = sum(D.entries.filter(function (e) { return e.company_id === c.id && inPeriod(e); })), b = balanceOf(c.id);
      T.qty += s.qty; T.amount += s.amount; T.payment += s.payment; T.ret += s.ret; T.due += dueOf(b); T.adv += advOf(b);
      return '<tr data-a="openco" data-id="' + c.id + '" class="cursor-pointer hover:bg-pink-50 dark:hover:bg-slate-800"><td class="' + TD + ' text-center">' + (i + 1) + '</td><td class="' + TD + ' font-bold">' + esc(c.name) + '</td><td class="' + TDN + '">' + fmt(s.qty) + '</td><td class="' + TDN + '">' + fmt(s.amount) + '</td><td class="' + TDN + ' text-emerald-700 dark:text-emerald-400">' + fmt(s.payment) + '</td><td class="' + TDN + '">' + fmt(s.ret) + '</td><td class="' + TDN + ' text-rose-600 font-bold">' + fmt(dueOf(b)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + fmt(advOf(b)) + '</td></tr>';
    }).join('');
    var foot = list.length ? '<td colspan="2" class="' + TD + ' text-center uppercase tracking-wider">Total =</td><td class="' + TDN + '">' + fmt(T.qty) + '</td><td class="' + TDN + '">' + fmt(T.amount) + '</td><td class="' + TDN + '">' + fmt(T.payment) + '</td><td class="' + TDN + '">' + fmt(T.ret) + '</td><td class="' + TDN + '">' + fmt(T.due) + '</td><td class="' + TDN + '">' + fmt(T.adv) + '</td>' : '';
    return table(thRow([['SL', 'w-10'], [L('Company', 'কোম্পানি'), 'text-left'], [L('Qty', 'পরিমাণ'), 'text-right'], [L('Amount', 'ক্রয়'), 'text-right'], [L('Payment', 'পেমেন্ট'), 'text-right'], [L('Return', 'ফেরত'), 'text-right'], [L('Due', 'বাকি'), 'text-right text-rose-300'], [L('Advance', 'অগ্রিম'), 'text-right text-purple-200']]), rows, foot, 8);
  }
  /** প্রোডাক্ট অনুযায়ী যোগফল */
  function productTable(entries) {
    var m = {};
    entries.forEach(function (e) {
      var name = String(e.product_name || '').trim(); if (!name) return;
      var k = name.toLowerCase(), x = m[k] || (m[k] = { name: name, qty: 0, retQty: 0, amount: 0, ret: 0, last: '', rate: 0 });
      x.qty += n(e.qty); x.retQty += n(e.return_qty); x.amount += n(e.amount); x.ret += n(e.return_amount);
      if (String(e.purchase_date) >= x.last) { x.last = String(e.purchase_date); x.rate = n(e.rate); }
    });
    var list = Object.keys(m).sort().map(function (k) { return m[k]; }), T = { qty: 0, retQty: 0, amount: 0, ret: 0 };
    var rows = list.map(function (x, i) {
      T.qty += x.qty; T.retQty += x.retQty; T.amount += x.amount; T.ret += x.ret;
      return '<tr><td class="' + TD + ' text-center">' + (i + 1) + '</td><td class="' + TD + ' font-bold">' + esc(x.name) + '</td><td class="' + TDN + '">' + fmt(x.qty) + '</td><td class="' + TDN + '">' + fmt(x.retQty) + '</td><td class="' + TDN + '">' + fmt(x.rate) + '</td><td class="' + TDN + '">' + fmt(x.amount - x.ret) + '</td><td class="' + TD + ' text-center">' + dmy(x.last) + '</td></tr>';
    }).join('');
    var foot = list.length ? '<td colspan="2" class="' + TD + ' text-center uppercase tracking-wider">Total =</td><td class="' + TDN + '">' + fmt(T.qty) + '</td><td class="' + TDN + '">' + fmt(T.retQty) + '</td><td class="' + TD + '"></td><td class="' + TDN + '">' + fmt(T.amount - T.ret) + '</td><td class="' + TD + '"></td>' : '';
    return table(thRow([['SL', 'w-10'], [L('Product', 'প্রোডাক্ট'), 'text-left'], [L('Qty', 'পরিমাণ'), 'text-right'], [L('Returned qty', 'ফেরত পরিমাণ'), 'text-right'], [L('Last rate', 'শেষ দর'), 'text-right'], [L('Net amount', 'নিট টাকা'), 'text-right'], [L('Last purchase', 'শেষ ক্রয়')]]), rows, foot, 7);
  }

  function dashView() {
    var day = D.entries.filter(function (e) { return e.purchase_date === S.day; });
    var dayPay = D.entries.filter(function (e) { return (e.payment_date || e.purchase_date) === S.day && n(e.payment); });
    var t = sum(day), paid = sum(dayPay).payment, all = sum(D.entries), B = balances();
    var m = sum(D.entries.filter(function (e) { return String(e.purchase_date).indexOf(monthPre()) === 0; }));
    var buys = day.filter(function (e) { return e.product_name; });
    var cosToday = Object.keys(day.reduce(function (o, e) { o[e.company_id] = 1; return o; }, {})).length;
    var prods = Object.keys(buys.reduce(function (o, e) { o[e.product_name.toLowerCase()] = 1; return o; }, {})).length;
    var cos = D.companies.slice().sort(function (a, b) { return balanceOf(b.id) - balanceOf(a.id) || a.name.localeCompare(b.name); });
    return '<div class="space-y-3"><div class="no-print flex flex-row items-center justify-between gap-2 pb-1 border-b border-slate-200 dark:border-slate-800"><div><h1 class="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2"><span>' + L('Dashboard Summary', 'ড্যাশবোর্ড সামারি') + '</span><span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300">' + moName() + '</span></h1></div><div class="flex items-center gap-2"><button type="button" data-a="printdash" class="' + BTN_S + '">' + ic('print') + '<span>Print</span></button><button type="button" data-a="nav" data-v="purchase" class="' + BTN_P + '"><span>' + L('View Purchase', 'পারচেস দেখুন') + '</span>' + ic('arrow') + '</button></div></div>' +
      '<div class="rounded-3xl p-3 md:p-4 bg-slate-900 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white shadow-xl border border-slate-700/60"><div class="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2 border-b border-slate-700/70"><div class="flex items-center gap-2.5"><div class="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></div><div><h2 class="text-base sm:text-lg font-black tracking-tight flex items-center gap-2"><span>' + L("Today's Live Purchase", 'আজকের লাইভ পারচেস') + '</span><span class="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">LIVE</span></h2><p class="text-xs text-slate-400">' + L("Real-time view of the day's purchases, payments and returns", 'দিনের ক্রয়, পেমেন্ট ও ফেরতের রিয়েল-টাইম হিসাব') + '</p></div></div>' +
      '<div class="flex items-center gap-2 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-2xl">' + ic('cal', 'w-3.5 h-3.5 text-pink-400') + '<span class="text-xs text-slate-400 font-semibold">' + L('Date:', 'তারিখ:') + '</span><input type="date" data-f="day" value="' + S.day + '" class="bg-transparent text-xs font-bold text-white focus:outline-hidden cursor-pointer" style="color-scheme:dark"></div></div>' +
      '<div class="grid grid-cols-3 gap-2 sm:gap-2.5 mt-2.5">' +
      tile(L("Today's Purchase", 'আজকের ক্রয়'), money(t.amount), buys.length + ' ' + L('Entries', 'এন্ট্রি'), 'text-blue-400') +
      tile(L("Today's Quantity", 'আজকের পরিমাণ'), fmt(t.qty), prods + ' ' + L('Products', 'প্রোডাক্ট'), 'text-sky-400') +
      tile(L("Today's Payment", 'আজকের পেমেন্ট'), money(paid), dayPay.length + ' ' + L('payments', 'টি পেমেন্ট'), 'text-emerald-400') +
      tile(L("Today's Return", 'আজকের ফেরত'), money(t.ret), L('Qty ', 'পরিমাণ ') + fmt(t.retQty), 'text-amber-400') +
      tile(L("Today's Companies", 'আজকের কোম্পানি'), String(cosToday), L('Had an entry', 'যাদের এন্ট্রি আছে'), 'text-violet-400') +
      tile(L('Current Total Due', 'এখন মোট বাকি'), money(B.due), B.dueCos + ' ' + L('companies', 'টি কোম্পানি'), 'text-rose-400') + '</div></div>' +
      '<div><div class="text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">' + L('All Companies — Lifetime', 'সকল কোম্পানি — সর্বমোট') + '</div><div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">' +
      stat(L('Companies', 'কোম্পানি'), String(D.companies.length), all.count + ' ' + L('Entries', 'এন্ট্রি'), 'from-blue-600 to-cyan-600', 'build', true) +
      stat(L('Total Purchase', 'মোট ক্রয়'), money(all.amount), L('Qty ', 'পরিমাণ ') + fmt(all.qty), 'from-violet-600 to-purple-600', 'cart', true) +
      stat(L('Total Payment', 'মোট পেমেন্ট'), money(all.payment), L('Paid so far', 'এ পর্যন্ত দেওয়া'), 'from-emerald-600 to-teal-600', 'wallet', true) +
      stat(L('Total Return', 'মোট ফেরত'), money(all.ret), L('Qty ', 'পরিমাণ ') + fmt(all.retQty), 'from-orange-600 to-amber-600', 'back', true) +
      stat(L('Total Due', 'মোট বাকি'), money(B.due), B.dueCos ? B.dueCos + ' ' + L('companies have due', 'টি কোম্পানির বাকি') : L('No due 🎉', 'কোনো বাকি নেই 🎉'), 'from-rose-600 to-pink-600', 'alert', true) +
      stat(L('Advanced Payment', 'অগ্রিম পেমেন্ট'), money(B.adv), L('Paid in advance', 'আগাম দেওয়া আছে'), 'from-blue-600 to-indigo-600', 'trend', true) + '</div></div>' +
      '<div><div class="text-xs font-extrabold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-2">' + moName() + ' — ' + L('Monthly', 'মাসিক') + '</div><div class="grid grid-cols-2 lg:grid-cols-4 gap-4">' +
      stat(L('Monthly Purchase', 'মাসিক ক্রয়'), money(m.amount), m.count + ' ' + L('Entries', 'এন্ট্রি'), 'from-violet-600 to-purple-600', 'cart') +
      stat(L('Monthly Quantity', 'মাসিক পরিমাণ'), fmt(m.qty), L('Units purchased', 'কেনা পরিমাণ'), 'from-sky-600 to-blue-600', 'box') +
      stat(L('Monthly Payment', 'মাসিক পেমেন্ট'), money(m.payment), L('Paid this month', 'এই মাসে দেওয়া'), 'from-emerald-600 to-teal-600', 'check') +
      stat(L('Monthly Return', 'মাসিক ফেরত'), money(m.ret), L('Qty ', 'পরিমাণ ') + fmt(m.retQty), 'from-orange-600 to-amber-600', 'back') + '</div></div>' +
      panel(pTitle(L('Company-wise Dashboard', 'কোম্পানি-ভিত্তিক ড্যাশবোর্ড')), companyTable(cos)) +
      panel(pTitle(L('Product-wise Purchase', 'প্রোডাক্ট-ভিত্তিক ক্রয়')), productTable(D.entries.filter(inPeriod))) + '</div>';
  }

  /* ---------- Purchase: কোম্পানির তালিকা ---------- */
  function companyList() {
    var q = S.q.trim().toLowerCase();
    var list = D.companies.filter(function (c) {
      if (!q) return true;
      if ([c.name, c.address, c.contact_person, c.mobile].join(' ').toLowerCase().indexOf(q) >= 0) return true;
      return D.entries.some(function (e) { return e.company_id === c.id && String(e.product_name).toLowerCase().indexOf(q) >= 0; });
    });
    var az = function (a, b) { return a.name.localeCompare(b.name); };
    list.sort(S.sort === 'za' ? function (a, b) { return az(b, a); } : S.sort === 'due' ? function (a, b) { return balanceOf(b.id) - balanceOf(a.id) || az(a, b); } : az);
    return list;
  }
  function companyCard(c) {
    var es = D.entries.filter(function (e) { return e.company_id === c.id; }), s = sum(es.filter(inPeriod)), b = balanceOf(c.id);
    var seen = {}; es.slice().sort(order).reverse().forEach(function (e) { if (e.product_name) seen[e.product_name] = 1; });
    var names = Object.keys(seen);
    return '<div data-a="openco" data-id="' + c.id + '" class="cursor-pointer rounded-2xl p-3.5 ' + CARD + ' shadow-md hover:shadow-xl hover:border-pink-300 transition-all"><div class="flex items-start justify-between gap-2 mb-2"><div class="flex items-center gap-2.5 min-w-0"><div class="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">' + ic('build', 'w-5 h-5') + '</div><div class="min-w-0"><div class="font-black text-sm text-slate-900 dark:text-slate-100 truncate">' + esc(c.name) + '</div><div class="text-[11px] text-slate-500 truncate">' + esc([c.contact_person, c.mobile].filter(Boolean).join(' · ') || c.address || (es.length + L(' entries', 'টি এন্ট্রি'))) + '</div></div></div>' +
      (S.edit ? '<div class="flex items-center gap-1 shrink-0"><button type="button" data-a="editco" data-id="' + c.id + '" title="' + L('Edit', 'সংশোধন') + '" class="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-pink-600 cursor-pointer">' + ic('edit') + '</button><button type="button" data-scsdel data-a="delco" data-id="' + c.id + '" title="' + L('Delete', 'ডিলিট') + '" class="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-rose-600 cursor-pointer">' + ic('trash') + '</button></div>' : '') +
      '</div><div class="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">' + [[L('Purchase', 'ক্রয়'), s.amount, 'text-blue-600'], [L('Payment', 'পেমেন্ট'), s.payment, 'text-emerald-600'], [L('Due', 'বাকি'), dueOf(b), 'text-rose-600'], [L('Advance', 'অগ্রিম'), advOf(b), 'text-purple-700']].map(function (x) { return '<div><div class="text-slate-500 font-semibold">' + x[0] + '</div><div class="text-sm font-black ' + x[2] + '">' + money(x[1]) + '</div></div>'; }).join('') + '</div><div class="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 truncate">' + (names.length ? esc(names.slice(0, 3).join(' · ')) + (names.length > 3 ? ' …' : '') : L('No purchase yet', 'এখনো কোনো ক্রয় নেই')) + '</div></div>';
  }
  function purchaseBody() {
    var list = companyList();
    if (!list.length) return '<div class="text-center text-slate-400 text-xs py-8">' + (D.companies.length ? L('Nothing matches the search.', 'সার্চে কিছু মেলেনি।') : L('No company yet. Press “Add Company”.', 'এখনো কোনো কোম্পানি নেই। “কোম্পানি যোগ করুন” চাপুন।')) + '</div>';
    if (S.vm === 'list') return '<div class="' + CARD + ' rounded-xl p-2 shadow-xs">' + companyTable(list) + '</div>';
    return '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">' + list.map(companyCard).join('') + '</div>';
  }
  function purchaseView() {
    return '<div class="space-y-2"><div class="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 ' + CARD + ' rounded-xl px-3 py-1.5 shadow-xs"><div class="flex items-center flex-wrap gap-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-sm font-bold text-slate-800 dark:text-slate-100">' + L('PURCHASE — COMPANIES', 'পারচেস — কোম্পানি') + '</h2><span class="' + PILL + '">' + D.companies.length + '</span><span class="' + PILL + '">' + esc(periodLabel()) + '</span></div><div class="flex items-center flex-wrap gap-1.5"><select data-f="sort" title="' + L('Sort', 'সাজান') + '" class="p-1.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs font-semibold cursor-pointer">' +
      [['name', 'Sort: A → Z', 'সাজান: A → Z'], ['za', 'Sort: Z → A', 'সাজান: Z → A'], ['due', 'Sort: Most due', 'সাজান: বেশি বাকি']].map(function (o) { return '<option value="' + o[0] + '"' + (S.sort === o[0] ? ' selected' : '') + '>' + L(o[1], o[2]) + '</option>'; }).join('') +
      '</select><button type="button" data-a="csvcos" class="' + BTN_S + '">' + ic('down') + '<span>CSV</span></button><button type="button" data-a="printcos" class="' + BTN_S + '">' + ic('print') + '<span>Print</span></button><button type="button" data-a="addco" class="' + BTN_P + '">' + ic('plus') + '<span>' + L('Add Company', 'কোম্পানি যোগ করুন') + '</span></button></div></div><div id="cobody">' + purchaseBody() + '</div></div>';
  }

  /* ---------- এক কোম্পানির ক্রয় হিসাব ---------- */
  var COLS = ['SL', 'PURCHASE DATE', 'PRODUCT NAME', 'QTY', 'RATE', 'AMOUNT', 'PAYMENT', 'RETURN PRODUCT', 'DUE', 'ADVANCED PAYMENT', 'PAYMENT DATE', 'PAYMENT DETAILS', 'REMARK'];
  /** দেখানোর সারি: মাসিক হলে আগের জের আলাদা; সার্চ শুধু সারি লুকায়, ব্যালেন্স বদলায় না */
  function ledgerRows(cid) {
    var all = ledger(cid), open = 0, q = S.lq.trim().toLowerCase();
    if (S.gper === 'month') all.forEach(function (x) { if (String(x.e.purchase_date).slice(0, 7) < monthPre()) open = x.bal; });
    var rows = all.filter(function (x) { return inPeriod(x.e); });
    var shown = !q ? rows : rows.filter(function (x) { var e = x.e; return [dmy(e.purchase_date), e.product_name, e.payment_details, e.remark, e.amount, e.payment].join(' ').toLowerCase().indexOf(q) >= 0; });
    var closing = rows.length ? rows[rows.length - 1].bal : S.gper === 'month' ? open : 0;
    return { rows: shown, open: open, closing: closing, T: sum(shown.map(function (x) { return x.e; })) };
  }
  function ledgerTable(cid, edit) {
    var R = ledgerRows(cid), T = R.T, cols = COLS.length + (edit ? 1 : 0);
    var head = thRow(COLS.map(function (c, i) { return [c, i === 2 || i === 11 || i === 12 ? 'text-left' : i === 8 ? 'text-rose-300' : i === 9 ? 'text-purple-200' : '']; }).concat(edit ? [[L('Action', 'অ্যাকশন')]] : []));
    var opening = S.gper === 'month' && R.open ? '<tr class="bg-amber-50 dark:bg-amber-950/20 font-bold"><td class="' + TD + '" colspan="8">' + L('Previous balance', 'আগের জের') + '</td><td class="' + TDN + ' text-rose-600">' + fmt(dueOf(R.open)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + fmt(advOf(R.open)) + '</td><td class="' + TD + '" colspan="' + (cols - 10) + '"></td></tr>' : '';
    var rows = R.rows.map(function (x) {
      var e = x.e, buy = !!(e.product_name || n(e.amount));
      return '<tr class="hover:bg-pink-50 dark:hover:bg-slate-800"><td class="' + TD + ' text-center">' + x.sl + '</td><td class="' + TD + ' text-center">' + dmy(e.purchase_date) + '</td><td class="' + TD + ' w font-bold">' + (buy ? esc(e.product_name) : '<span class="text-emerald-700 dark:text-emerald-400">' + L('Payment', 'পেমেন্ট') + '</span>') + '</td><td class="' + TDN + '">' + blank0(e.qty) + '</td><td class="' + TDN + '">' + blank0(e.rate) + '</td><td class="' + TDN + '">' + blank0(e.amount) + '</td><td class="' + TDN + ' text-emerald-700 dark:text-emerald-400">' + blank0(e.payment) + '</td><td class="' + TDN + '">' + blank0(e.return_amount) + (n(e.return_qty) ? '<span class="pp-sub">' + L('Qty ', 'পরিমাণ ') + fmt(e.return_qty) + '</span>' : '') + '</td><td class="' + TDN + ' text-rose-600 font-bold">' + fmt(dueOf(x.bal)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + blank0(advOf(x.bal)) + '</td><td class="' + TD + ' text-center">' + dmy(e.payment_date) + '</td><td class="' + TD + ' w">' + esc(e.payment_details) + '</td><td class="' + TD + ' w">' + esc(e.remark) + '</td>' +
        (edit ? '<td class="' + TD + ' text-center"><button type="button" data-a="editen" data-id="' + e.id + '" title="' + L('Edit', 'সংশোধন') + '" class="p-1 rounded-lg text-slate-500 hover:text-pink-600 cursor-pointer">' + ic('edit') + '</button><button type="button" data-scsdel data-a="delen" data-id="' + e.id + '" title="' + L('Delete', 'ডিলিট') + '" class="p-1 rounded-lg text-rose-600 cursor-pointer">' + ic('trash') + '</button></td>' : '') + '</tr>';
    }).join('');
    var foot = '<td colspan="3" class="' + TD + ' text-right uppercase tracking-wider">Grand Total =</td><td class="' + TDN + '">' + fmt(T.qty) + '</td><td class="' + TD + '"></td><td class="' + TDN + '">' + fmt(T.amount) + '</td><td class="' + TDN + '">' + fmt(T.payment) + '</td><td class="' + TDN + '">' + fmt(T.ret) + '</td><td class="' + TDN + ' text-rose-600">' + fmt(dueOf(R.closing)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + fmt(advOf(R.closing)) + '</td><td class="' + TD + '" colspan="' + (cols - 10) + '"></td>';
    return table(head, opening + rows || '', foot, cols, 'pp-led');
  }
  function companyView() {
    var c = company(S.cid);
    if (!c) { S.view = 'purchase'; return purchaseView(); }
    var es = D.entries.filter(function (e) { return e.company_id === c.id; }), s = sum(es.filter(inPeriod)), b = balanceOf(c.id);
    var mini = function (label, val, color) { return '<div class="rounded-2xl px-3 py-2 ' + CARD + ' shadow-xs"><div class="text-[11px] font-bold uppercase text-slate-500">' + label + '</div><div class="text-base sm:text-lg font-black ' + color + '">' + val + '</div></div>'; };
    return '<div class="space-y-2"><div class="no-print flex items-center flex-wrap gap-2 px-3 py-2 rounded-xl border-2 border-amber-300 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800"><button type="button" data-a="nav" data-v="purchase" class="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer">' + ic('cl') + L('All companies', 'সব কোম্পানি') + '</button><span class="text-slate-400">/</span><span class="flex items-center gap-1.5 text-sm font-black">' + ic('build', 'w-4 h-4 text-amber-600') + esc(c.name) + '</span><span class="text-[11px] text-slate-500">' + esc([c.address, c.contact_person, c.mobile].filter(Boolean).join(' · ')) + '</span>' +
      '<div class="flex items-center flex-wrap gap-1.5 ml-auto">' + (S.edit ? '<button type="button" data-a="editco" data-id="' + c.id + '" class="' + BTN_S + '">' + ic('edit') + '<span>' + L('Edit company', 'কোম্পানি সংশোধন') + '</span></button>' : '') +
      '<button type="button" data-a="csvled" class="' + BTN_S + '">' + ic('down') + '<span>CSV</span></button><button type="button" data-a="printled" class="' + BTN_S + '">' + ic('print') + '<span>Print</span></button><button type="button" data-a="addpay" class="' + BTN_S + '">' + ic('wallet') + '<span>' + L('Add Payment', 'পেমেন্ট যোগ') + '</span></button><button type="button" data-a="adden" class="' + BTN_P + '">' + ic('plus') + '<span>' + L('Add Purchase', 'ক্রয় এন্ট্রি') + '</span></button></div></div>' +
      '<div class="grid grid-cols-2 md:grid-cols-5 gap-2">' + mini(L('Purchase', 'ক্রয়'), money(s.amount), 'text-blue-600') + mini(L('Payment', 'পেমেন্ট'), money(s.payment), 'text-emerald-600') + mini(L('Return', 'ফেরত'), money(s.ret), 'text-orange-600') + mini(L('Due now', 'এখন বাকি'), money(dueOf(b)), 'text-rose-600') + mini(L('Advanced payment', 'অগ্রিম'), money(advOf(b)), 'text-purple-700') + '</div>' +
      '<div class="' + CARD + ' rounded-xl p-2 shadow-xs"><div class="flex items-center flex-wrap gap-2 mb-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-sm font-bold">' + L('PURCHASE DETAILS', 'ক্রয়ের বিবরণ') + '</h2><span class="' + PILL + '">' + esc(periodLabel()) + '</span><input data-f="lq" data-scs-lib="no" value="' + esc(S.lq) + '" placeholder="' + L('Search…', 'সার্চ…') + '" class="no-print ml-auto px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-[11px]"></div><div id="ledbody">' + ledgerTable(c.id, S.edit) + '</div>' +
      (S.edit ? '' : '<p class="no-print text-[11px] text-slate-400 mt-1.5">' + L('Turn on “Edit Mode” above to change or delete a row.', 'কোনো সারি বদলাতে বা মুছতে উপরের “Edit Mode” চালু করুন।') + '</p>') + '</div>' +
      panel(pTitle(L('Product-wise summary', 'প্রোডাক্ট-ভিত্তিক সারাংশ')), productTable(es.filter(inPeriod))) + '</div>';
  }

  /* ---------- প্রিন্ট ও CSV ---------- */
  function printOut(title, sub, html) {
    var pa = $('print-area');
    pa.innerHTML = '<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + esc(title) + '</b></p><p>' + esc(sub) + '</p></div>' + html;
    document.body.classList.add('pp-printing');
    var done = function () { window.removeEventListener('afterprint', done); document.body.classList.remove('pp-printing'); pa.innerHTML = ''; };
    window.addEventListener('afterprint', done);
    setTimeout(function () { if (SCS.print) SCS.print(window); else window.print(); }, 60);
  }
  function download(name, lines) {
    var cell = function (x) { var s = String(x == null ? '' : x); if (typeof x !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.map(function (r) { return r.map(cell).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = name.replace(/[\\/:*?"<>|]+/g, ' ') + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function csvLedger() {
    var c = company(S.cid), R = ledgerRows(S.cid);
    var lines = [COLS.slice(0, 7).concat(['RETURN QTY', 'RETURN AMOUNT'], COLS.slice(8))];
    if (S.gper === 'month' && R.open) lines.push(['', '', 'Previous balance', '', '', '', '', '', '', dueOf(R.open), advOf(R.open), '', '', '']);
    R.rows.forEach(function (x) { var e = x.e; lines.push([x.sl, dmy(e.purchase_date), e.product_name || 'Payment', n(e.qty), n(e.rate), n(e.amount), n(e.payment), n(e.return_qty), n(e.return_amount), dueOf(x.bal), advOf(x.bal), dmy(e.payment_date), e.payment_details, e.remark]); });
    lines.push(['', '', 'GRAND TOTAL', R.T.qty, '', R.T.amount, R.T.payment, R.T.retQty, R.T.ret, dueOf(R.closing), advOf(R.closing), '', '', '']);
    download('SCS-Purchase ' + c.name + ' ' + periodLabel(), lines);
  }
  function csvCompanies() {
    var lines = [['SL', 'Company', 'Qty', 'Amount', 'Payment', 'Return', 'Due', 'Advanced Payment']];
    companyList().forEach(function (c, i) { var s = sum(D.entries.filter(function (e) { return e.company_id === c.id && inPeriod(e); })), b = balanceOf(c.id); lines.push([i + 1, c.name, s.qty, s.amount, s.payment, s.ret, dueOf(b), advOf(b)]); });
    download('SCS-Purchase companies ' + periodLabel(), lines);
  }

  /* ---------- আঁকা ---------- */
  function render() {
    document.documentElement.classList.toggle('dark', S.theme === 'dark');
    if (!$('hdr')) $('root').innerHTML = '<div class="min-h-screen flex flex-col bg-slate-100/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100"><div id="hdr" class="no-print">' + header() + '</div><div id="nav" class="no-print"></div><main class="flex-1 w-full px-2 sm:px-3 lg:px-4 py-3 overflow-x-hidden" id="body"></main></div>';
    var a = document.activeElement, f = a && a.getAttribute && a.getAttribute('data-f'), pos = f ? a.selectionStart : null;
    $('nav').innerHTML = nav();
    var body = $('body');
    if (!D.ready) {
      body.innerHTML = '<div class="text-center text-slate-400 text-sm py-10">' + (loadError ? '⚠️ ' + esc(loadError) + '<div class="mt-3 flex justify-center"><button type="button" data-a="retry" class="' + BTN_P + '">' + L('Try again', 'আবার চেষ্টা করুন') + '</button></div>' : L('Loading…', 'লোড হচ্ছে…')) + '</div>';
      return;
    }
    body.innerHTML = S.view === 'purchase' ? purchaseView() : S.view === 'company' ? companyView() : dashView();
    /* অন্য কারো পরিবর্তনে নতুন করে আঁকলেও সার্চ ঘরে লেখা চলতে থাকে */
    if (f === 'q' || f === 'lq') { var el = document.querySelector('[data-f="' + f + '"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } }
  }
  function go(view, cid) { S.view = view; S.cid = cid || ''; S.lq = ''; render(); window.scrollTo(0, 0); }

  /* ---------- ইভেন্ট ---------- */
  function stepMonth(step) { var d = new Date(Date.UTC(S.year, S.month - 1 + step, 1)); S.year = d.getUTCFullYear(); S.month = d.getUTCMonth() + 1; S.gper = 'month'; render(); }
  function click(ev) {
    var b = ev.target.closest && ev.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
    if (a === 'nav') return go(v);
    if (a === 'openco') return go('company', id);
    if (a === 'mclose') return closeModal();
    if (a === 'lang') { SCS.setLang(SCS.lang === 'bn' ? 'en' : 'bn'); return location.reload(); }
    if (a === 'theme') { S.theme = S.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('scs_purchase_theme', S.theme); $('hdr').innerHTML = header(); return render(); }
    if (a === 'logout') return SCS.signOut();
    if (a === 'retry') return refresh();
    if (a === 'editmode') { S.edit = !S.edit; return render(); }
    if (a === 'gper') { S.gper = v; return render(); }
    if (a === 'mprev') return stepMonth(-1);
    if (a === 'mnext') return stepMonth(1);
    if (a === 'vm') { S.vm = v; try { localStorage.setItem('scs_purchase_vm', v); } catch (e) {} return render(); }
    if (a === 'addco') return companyForm();
    if (a === 'editco') return companyForm(company(id));
    if (a === 'delco') {
      var c = company(id); if (!c) return;
      var count = D.entries.filter(function (e) { return e.company_id === id; }).length;
      if (count) return alert(L('This company has ' + count + ' entries. Delete those entries first, then the company.', 'এই কোম্পানিতে ' + count + 'টি এন্ট্রি আছে। আগে এন্ট্রিগুলো ডিলিট করুন, তারপর কোম্পানি।'));
      return remove(TC, id, L('Delete this company?', 'কোম্পানিটা ডিলিট করবেন?'), c.name, function () { if (S.cid === id) { S.view = 'purchase'; S.cid = ''; } });
    }
    if (a === 'adden') return entryForm(null, false);
    if (a === 'addpay') return entryForm(null, true);
    var en = D.entries.filter(function (e) { return e.id === id; })[0];
    if (a === 'editen') return en && entryForm(en);
    if (a === 'delen') return en && remove(TE, id, L('Delete this entry?', 'এন্ট্রিটা ডিলিট করবেন?'), dmy(en.purchase_date) + ' · ' + (en.product_name || L('Payment', 'পেমেন্ট')) + ' · ' + money(n(en.amount) || n(en.payment)));
    if (a === 'csvled') return csvLedger();
    if (a === 'csvcos') return csvCompanies();
    if (a === 'printled') { var co = company(S.cid); return printOut(L('Product Purchase Details', 'প্রোডাক্ট ক্রয়ের বিবরণ') + ' — ' + co.name, periodLabel(), ledgerTable(S.cid, false)); }
    if (a === 'printcos') return printOut(L('Product Purchase — Company Summary', 'প্রোডাক্ট ক্রয় — কোম্পানি সামারি'), periodLabel(), companyTable(companyList()));
    if (a === 'printdash') return printOut(L('Product Purchase — Dashboard', 'প্রোডাক্ট ক্রয় — ড্যাশবোর্ড'), periodLabel(), companyTable(D.companies) + '<br>' + productTable(D.entries.filter(inPeriod)));
  }
  function input(ev) {
    var el = ev.target, f = el.getAttribute && el.getAttribute('data-f');
    if (f === 'q') { S.q = el.value; var cb = $('cobody'); if (cb) cb.innerHTML = purchaseBody(); return; }
    if (f === 'lq') { S.lq = el.value; var lb = $('ledbody'); if (lb) lb.innerHTML = ledgerTable(S.cid, S.edit); return; }
    if (el.form && el.form.id === 'enform') autoCalc(el);
  }
  function change(ev) {
    var el = ev.target, f = el.getAttribute && el.getAttribute('data-f'); if (!f || f === 'q' || f === 'lq') return;
    if (f === 'month') { S.month = +el.value; S.gper = 'month'; }
    else if (f === 'year') { S.year = +el.value; S.gper = 'month'; }
    else if (f === 'day') S.day = el.value || today();
    else if (f === 'sort') S.sort = el.value;
    el.blur(); render();
  }

  /* ---------- রিফ্রেশে আগের জায়গা (scs-core.js এখান থেকে পড়ে) ---------- */
  window.SCSPP = {
    place: function () { return D.ready ? { view: S.view, cid: S.cid, gper: S.gper, year: S.year, month: S.month, edit: S.edit } : null; },
    ready: function () { return D.ready; },
    restore: function (p) { S.gper = p.gper || 'life'; S.year = p.year || S.year; S.month = p.month || S.month; S.edit = !!p.edit; S.view = p.view; S.cid = p.cid || ''; render(); }
  };

  /* ---------- চালু ---------- */
  function start(me) {
    ME = me; sb = SCS.sb;
    if (EMBED) { S.view = 'purchase'; S.edit = true; }
    document.addEventListener('click', click);
    document.addEventListener('input', input);
    document.addEventListener('change', change);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('modal').innerHTML) closeModal(); });
    document.addEventListener('submit', function (e) {
      if (e.target.id !== 'coform' && e.target.id !== 'enform') return;
      e.preventDefault();
      submitForm(e.target, !!(e.submitter && e.submitter.value === 'again'));
    });
    render(); refresh();
  }
  SCS.bootApp(APP, [], { navWatch: false, live: [TC, TE], onLive: function () { if (ME) refresh(); } });
  SCS.ready.then(start, function () {});
  document.addEventListener('visibilitychange', function () { if (ME && !document.hidden) refresh(); });
})();

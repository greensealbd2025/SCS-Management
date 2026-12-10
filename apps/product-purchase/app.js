/* =====================================================================
 *  SCS Product Purchase — কোন কোম্পানি থেকে কী প্রোডাক্ট কেনা হলো, কত দেওয়া হলো, কত বাকি / অগ্রিম
 *  (Apps Script থেকে বানানো না; সরাসরি Supabase এর purchase_companies, purchase_entries টেবিলে চলে)
 *  চেহারা SCS Projects অ্যাপের মতো (ui.css সেখানকার স্টাইল)।
 *  - Dashboard (গ্রাফ সহ) · Purchase (কোম্পানি → সেই কোম্পানির ক্রয় হিসাব) · All Entries
 *  - হিসাব: ব্যালেন্স = আগের ব্যালেন্স + Amount − Return − Payment (তারিখের ক্রমে)
 *           ব্যালেন্স ধনাত্মক হলে DUE, ঋণাত্মক হলে ADVANCED PAYMENT
 *  - যোগ ও সংশোধন: অ্যাপের যেকোনো ইউজার; ডিলিট: শুধু অ্যাপ Admin (সারি, মার্ক করা অনেকগুলো, বা পুরো কোম্পানি)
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
  /* সব জায়গায় তারিখ: দিন · মাসের পুরো নাম · বছর */
  var dmy = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? +m[3] + ' ' + MN[+m[2] - 1] + ' ' + m[1] : ''; };
  var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MB = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];

  /* ---------- সংখ্যা ---------- */
  var n = function (v) { var x = Number(v); return isFinite(x) ? x : 0; };
  var r2 = function (v) { return Math.round(n(v) * 100) / 100; };
  var fmt = function (v) { return n(v).toLocaleString('en-IN', { maximumFractionDigits: 2 }); };
  var money = function (v) { return '৳ ' + fmt(v); };
  var blank0 = function (v) { return n(v) ? fmt(v) : ''; };

  var S = {
    view: 'dash', cid: '', gper: 'life', dper: 'month', year: +today().slice(0, 4), month: +today().slice(5, 7),
    day: today(), tday: today(), q: '', vm: 'card', sort: 'name', lq: '',
    hq: '', hco: '', hprod: '', htype: 'all', hmax: 200, marks: {},
    hh: null, histOpen: false, back: false, lastDay: '',
    theme: localStorage.getItem('scs_purchase_theme') || 'light'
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
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    box: '<path d="M21 8 12 3 3 8v8l9 5 9-5Z"/><path d="m3 8 9 5 9-5M12 13v8"/>',
    more: '<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l4 2"/>'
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
    var T = { qty: 0, vat: 0, amount: 0, payment: 0, ret: 0, retQty: 0, count: list.length };
    list.forEach(function (e) { T.qty += n(e.qty); T.vat += n(e.vat); T.amount += n(e.amount); T.payment += n(e.payment); T.ret += n(e.return_amount); T.retQty += n(e.return_qty); });
    return T;
  }
  function balances() {
    var due = 0, adv = 0, cos = 0;
    D.companies.forEach(function (c) { var b = balanceOf(c.id); due += dueOf(b); adv += advOf(b); if (b > 0) cos++; });
    return { due: due, adv: adv, dueCos: cos };
  }
  var monthPre = function () { return S.year + '-' + pad(S.month); };
  /* ড্যাশবোর্ডের ফিল্টার আলাদা (ডিফল্ট: এই মাস), বাকি পাতার ফিল্টার উপরের মেনুতে */
  var per = function () { return S.view === 'dash' ? S.dper : S.gper; };
  var perPre = function () { var p = per(); return p === 'day' ? S.day : p === 'month' ? monthPre() : p === 'year' ? String(S.year) : ''; };
  var perStart = function () { var p = per(); return p === 'day' ? S.day : p === 'month' ? monthPre() + '-01' : p === 'year' ? S.year + '-01-01' : ''; };
  var inPeriod = function (e) { return String(e.purchase_date).indexOf(perPre()) === 0; };
  var mNames = function () { return SCS.lang === 'bn' ? MB : MN; };
  var moName = function () { return mNames()[S.month - 1] + ' ' + S.year; };
  var periodLabel = function () { var p = per(); return p === 'day' ? dmy(S.day) : p === 'month' ? moName() : p === 'year' ? L('Year ', 'বছর ') + S.year : L('Lifetime', 'লাইফটাইম'); };

  /* ---------- সার্চ: যেকোনো লেখা — কোম্পানি, প্রোডাক্ট, তারিখ, টাকা, পরিমাণ, বিবরণ, মন্তব্য ---------- */
  var words = function (q) { return String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean); };
  var hit = function (hay, q) { return words(q).every(function (w) { return hay.indexOf(w) >= 0; }); };
  var both = function (v) { return n(v) ? n(v) + ' ' + fmt(v) : ''; };
  var dates = function (d) { if (!d) return ''; var s = String(d), y = s.slice(0, 4), mm = s.slice(5, 7), dd = s.slice(8, 10), m = +mm - 1; return d + ' ' + dmy(d) + ' ' + [dd, mm, y].join('.') + ' ' + [dd, mm, y].join('/') + ' ' + [dd, mm, y].join('-') + ' ' + dd + '-' + String(MN[m]).slice(0, 3) + '-' + y + ' ' + MN[m] + ' ' + MB[m]; };
  /* ---------- এন্ট্রির ধরন: এক রেকর্ডে ক্রয়, পেমেন্ট, ফেরত — যেকোনোটা বা একাধিক থাকতে পারে ---------- */
  var hasRet = function (e) { return !!(n(e.return_amount) || n(e.return_qty)); };
  var hasPay = function (e) { return !!n(e.payment); };
  var hasBuy = function (e) { return !!(n(e.amount) || n(e.qty)) || (!!String(e.product_name || '').trim() && !hasRet(e) && !hasPay(e)); };
  var kindOf = function (e) { return hasBuy(e) ? 'purchase' : hasRet(e) ? 'return' : 'payment'; };
  var KIND = { purchase: ['Purchase', 'ক্রয়', 'bg-blue-100 text-blue-700 border-blue-200'], payment: ['Payment', 'পেমেন্ট', 'bg-emerald-100 text-emerald-700 border-emerald-200'], 'return': ['Return', 'ফেরত', 'bg-orange-100 text-orange-700 border-orange-200'] };
  /** টেবিলে প্রোডাক্টের ঘর: ক্রয় = নাম, শুধু ফেরত = নাম (ফেরত), শুধু পেমেন্ট = "পেমেন্ট" */
  var nameCell = function (buy, ret) {
    if (buy) return esc(buy.product_name);
    if (ret) return esc(ret.product_name) + ' <span class="text-orange-600 dark:text-orange-400">(' + L('Return', 'ফেরত') + ')</span>';
    return '<span class="text-emerald-700 dark:text-emerald-400">' + L('Payment', 'পেমেন্ট') + '</span>';
  };

  /* ---------- কথায় টাকা (In words) — কোটি / লাখ হিসেবে ---------- */
  var W1 = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  var W10 = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  var w99 = function (v) { return v < 20 ? W1[v] : W10[Math.floor(v / 10)] + (v % 10 ? ' ' + W1[v % 10] : ''); };
  function wInt(v) {
    var out = [], cr = Math.floor(v / 1e7); v %= 1e7;
    if (cr) out.push(wInt(cr) + ' Crore');
    var lk = Math.floor(v / 1e5); v %= 1e5; if (lk) out.push(w99(lk) + ' Lakh');
    var th = Math.floor(v / 1e3); v %= 1e3; if (th) out.push(w99(th) + ' Thousand');
    var hu = Math.floor(v / 100); v %= 100; if (hu) out.push(W1[hu] + ' Hundred');
    if (v) out.push(w99(v));
    return out.join(' ');
  }
  function inWords(v) {
    var p = Math.round(Math.abs(n(v)) * 100), tk = Math.floor(p / 100), ps = p % 100;
    return (n(v) < 0 && p ? 'Minus ' : '') + 'Taka ' + (tk ? wInt(tk) : 'Zero') + (ps ? ' and ' + w99(ps) + ' Paisa' : '') + ' Only';
  }
  /** টেবিলের নিচে: [[শিরোনাম, টাকা], …] — প্রথমটা সবসময়, বাকিগুলো টাকা থাকলে */
  function wordsBox(list) {
    return '<div class="pp-words">' + list.filter(function (x, i) { return !i || n(x[1]); }).map(function (x) {
      return '<div><b>' + L('In words', 'কথায়') + ' (' + x[0] + ' ' + money(x[1]) + '):</b> ' + inWords(x[1]) + '</div>';
    }).join('') + '</div>';
  }
  var coText = function (c) { return c ? [c.name, c.address, c.contact_person, c.mobile, c.note].join(' ').toLowerCase() : ''; };
  var enText = function (e) {
    var kind = (hasBuy(e) ? 'purchase ক্রয় ' : '') + (hasPay(e) ? 'payment পেমেন্ট ' : '') + (hasRet(e) ? 'return ফেরত' : '');
    return [coText(company(e.company_id)), e.product_name, dates(e.purchase_date), dates(e.payment_date), both(e.qty), both(e.rate), both(e.amount), both(e.payment), both(e.return_qty), both(e.return_amount), e.payment_details, e.remark, kind].join(' ').toLowerCase();
  };
  /** আগে কেনা সব প্রোডাক্টের নাম — এই কোম্পানিরগুলো আগে; সাথে শেষ দর */
  /** আগে লেখা পেমেন্ট মেথড / বিবরণ — এই কোম্পানির আগে, তারপর বাকিগুলো; নতুনগুলো আগে */
  function payMethods(cid) {
    var seen = {}, mine = [], other = [];
    D.entries.slice().sort(order).reverse().forEach(function (e) {
      var v = String(e.payment_details || '').trim(), k = v.toLowerCase(); if (!v || seen[k]) return; seen[k] = 1;
      (e.company_id === cid ? mine : other).push(v);
    });
    return mine.concat(other);
  }
  function payDetUI(cid) {
    var list = payMethods(cid);
    return '<datalist id="pp-paydet">' + list.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('') + '</datalist>' +
      (list.length ? '<div class="col-span-2 pp-chips">' + list.slice(0, 10).map(function (v) { return '<button type="button" data-a="paydet" data-v="' + esc(v) + '" class="pp-chip">' + esc(v) + '</button>'; }).join('') + '</div>' : '');
  }
  function products(cid) {
    var m = {};
    D.entries.slice().sort(order).forEach(function (e) {
      var name = String(e.product_name || '').trim(); if (!name) return;
      var k = name.toLowerCase(), x = m[k] || (m[k] = { name: name, rate: 0, mine: false });
      if (e.company_id === cid) { x.mine = true; x.rate = n(e.rate) || x.rate; x.name = name; }
      else if (!x.mine) x.rate = n(e.rate) || x.rate;
    });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(function (a, b) { return (b.mine - a.mine) || a.name.localeCompare(b.name); });
  }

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
    return load().then(function () { render(); if (S.histOpen && S.hh && S.hh.tab === 'list') histModal(); }, function (e) { loadError = SCS.err(e); render(); });
  }
  var fail = function (e) { var m = SCS.err(e); SCS.toast('⚠️ ' + m); };

  /* ---------- মডাল ---------- */
  function modal(title, body, wide) {
    /* wide === 'full': প্রায় পুরো স্ক্রিন (এন্ট্রি হিস্ট্রি) — টেবিল ভিতরে স্ক্রল, হেডার আটকে */
    $('modal').innerHTML = '<div class="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-xs"><div' + (wide === 'full' ? ' style="max-width:min(1700px,98vw)"' : wide === 'xl' ? ' style="max-width:min(1280px,97vw)"' : '') + ' class="w-full ' + (wide === 'full' ? 'pp-full' : wide === 'xl' ? 'pp-xl' : wide ? 'max-w-2xl' : 'max-w-md') + ' max-h-[92vh] overflow-y-auto rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl text-slate-900 dark:text-slate-100">' +
      '<div class="flex items-center justify-between mb-4"><h3 class="text-base font-black">' + title + '</h3><button type="button" data-a="mclose" class="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer text-slate-500">' + ic('x', 'w-4 h-4') + '</button></div>' + body + '</div></div>';
    var f = $('modal').querySelector('[autofocus]'); if (f) setTimeout(function () { f.focus(); }, 40);
  }
  var closeModal = function () { $('modal').innerHTML = ''; S.histOpen = false; };
  /** হিস্ট্রি থেকে খোলা ফর্ম বন্ধ হলে আবার হিস্ট্রিতে ফেরা */
  function leaveModal() { var back = S.back; S.back = false; closeModal(); if (back) histModal(); }
  var fld = function (label, inner, cls) { return '<div class="' + (cls || '') + '"><label class="' + LBL + '">' + label + '</label>' + inner + '</div>'; };
  var inp = function (name, val, type, extra) { return '<input name="' + name + '" type="' + (type || 'text') + '" value="' + esc(val == null ? '' : val) + '" class="' + INP + '" data-scs-lib="no" autocomplete="off" ' + (extra || '') + '>'; };
  /* তারিখ: একটাই ঘর — চাপলে ক্যালেন্ডার, টাইপও করা যায়; পাশে "আজ" / "গতকাল" */
  var dateIn = function (name, val, extra) { return inp(name, val, 'date', 'data-nodp onclick="try{this.showPicker()}catch(e){}" ' + (extra || '')); };
  var dbox = function (name, val, extra) { return '<div class="pp-dbox">' + dateIn(name, val, extra) + '<button type="button" data-a="pdset" data-v="' + name + '|0" class="pp-dq">' + L('Today', 'আজ') + '</button><button type="button" data-a="pdset" data-v="' + name + '|-1" class="pp-dq">' + L('Yesterday', 'গতকাল') + '</button></div>'; };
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

  /* ---------- অ্যাড এন্ট্রি: কোন কাজের এন্ট্রি? (SCS Projects এর মতো) ---------- */
  function entChooser() {
    var c = company(S.cid); if (!c) return;
    var T = [['buy', 'Product Purchase', 'প্রোডাক্ট ক্রয়', 'cart', 'bg-blue-600'], ['pay', 'Payment', 'পেমেন্ট', 'wallet', 'bg-emerald-600'], ['ret', 'Return Product', 'প্রোডাক্ট ফেরত', 'back', 'bg-orange-600']];
    modal(L('Add Entry — choose purpose', 'অ্যাড এন্ট্রি — কোন কাজের এন্ট্রি?'), '<p class="text-[11px] text-slate-500 -mt-2 mb-2">' + esc(c.name) + '</p><div class="grid grid-cols-1 gap-2">' + T.map(function (t) {
      return '<button type="button" data-a="ent" data-v="' + t[0] + '" class="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-pink-400 hover:bg-pink-50 dark:hover:bg-slate-800 text-left cursor-pointer active:scale-95 transition-all"><span class="w-8 h-8 rounded-lg ' + t[4] + ' text-white flex items-center justify-center shrink-0">' + ic(t[3], 'w-4 h-4') + '</span><span class="text-xs font-bold">' + L(t[1], t[2]) + '</span></button>';
    }).join('') + '</div>');
  }

  /* ---------- ক্রয় / পেমেন্ট / ফেরত ফর্ম ---------- */
  function entryForm(e, kind, opt) {
    var cid = e ? e.company_id : S.cid, c = company(cid); if (!c) return;
    e = e || { purchase_date: S.lastDay || today() };
    if (e.id) kind = hasBuy(e) || (hasPay(e) && hasRet(e)) ? 'buy' : hasRet(e) ? 'ret' : 'pay';
    var name = { buy: L('Product Purchase', 'প্রোডাক্ট ক্রয়'), pay: L('Payment', 'পেমেন্ট'), ret: L('Return Product', 'প্রোডাক্ট ফেরত') }[kind];
    var title = (e.id ? L('Edit', 'সংশোধন') : L('Add', 'যোগ')) + ': ' + name + ' — ' + esc(c.name);
    var head = function (t) { return '<div class="col-span-2 text-[11px] font-extrabold uppercase tracking-wide text-slate-500 pt-1 border-t border-slate-200 dark:border-slate-700">' + t + '</div>'; };
    /* নতুন পেমেন্টে এখনকার বাকি টাকা নিজে বসে; আংশিক দিলে মুছে নিজের অঙ্ক লিখুন */
    var due0 = dueOf(balanceOf(cid)), payVal = opt && opt.pay ? opt.pay : e.id || kind !== 'pay' ? e.payment : (due0 > 0 ? due0 : '');
    /* একসাথে অনেক প্রোডাক্ট: পেমেন্ট প্রতি সারিতে আলাদা; তারিখ ও বিবরণ সবার জন্য একটাই */
    var payMulti = '<div id="pp-due" class="col-span-2 pp-due"></div>' +
      fld(L('PAYMENT DATE', 'পেমেন্টের তারিখ'), dbox('payment_date', '')) +
      fld(L('PAYMENT DETAILS', 'পেমেন্টের বিবরণ'), inp('payment_details', '', 'text', 'list="pp-paydet" placeholder="' + L('Bank, cheque no, cash…', 'ব্যাংক, চেক নং, নগদ…') + '"')) + payDetUI(cid);
    var pay = '<div id="pp-due" class="col-span-2 pp-due"></div>' +
      fld(L('PAYMENT (৳)', 'পেমেন্ট (৳)'), num('payment', payVal, kind === 'pay' ? 'autofocus onfocus="this.select()"' : 'onfocus="this.select()"')) +
      fld(L('PAYMENT DATE', 'পেমেন্টের তারিখ'), dbox('payment_date', e.payment_date || (kind === 'pay' ? e.purchase_date : opt && opt.pay ? today() : ''))) +
      fld(L('PAYMENT DETAILS', 'পেমেন্টের বিবরণ'), inp('payment_details', e.payment_details, 'text', 'list="pp-paydet" placeholder="' + L('Bank, cheque no, cash…', 'ব্যাংক, চেক নং, নগদ…') + '"'), 'col-span-2') + payDetUI(cid);
    var prod = fld(L('PRODUCT NAME *', 'প্রোডাক্টের নাম *'), inp('product_name', e.product_name, 'text', 'required autofocus list="pp-prods"'), 'col-span-2') +
      '<datalist id="pp-prods">' + products(cid).map(function (p) { return '<option value="' + esc(p.name) + '" data-rate="' + p.rate + '">'; }).join('') + '</datalist><div id="pp-chips" class="col-span-2 pp-chips"></div>';
    var ret = fld(L('RETURN QTY', 'ফেরত পরিমাণ'), num('return_qty', e.return_qty)) + fld(L('RETURN AMOUNT (৳)', 'ফেরতের টাকা (৳)'), num('return_amount', e.return_amount));
    var remark = fld(L('REMARK', 'মন্তব্য'), inp('remark', e.remark), 'col-span-2');
    var body;
    if (kind === 'pay') body = pay + remark;
    else if (kind === 'ret') body = fld(L('RETURN DATE *', 'ফেরতের তারিখ *'), dbox('purchase_date', e.purchase_date, 'required'), 'col-span-2') + prod + ret + remark;
    else if (!e.id) {
      /* নতুন ক্রয়: এক তারিখে একসাথে অনেক প্রোডাক্ট (প্রতিটা সারি আলাদা এন্ট্রি হয়ে সেভ হয়) */
      S.prow = 0; S.pdTop = e.purchase_date;
      body = fld(L('PURCHASE DATE * — every row gets it; change a row’s own date if it is different', 'ক্রয়ের তারিখ * — সব সারিতে বসে; কোনো প্রোডাক্ট অন্য দিনের হলে সেই সারির তারিখ বদলান'), dbox('purchase_date', e.purchase_date, 'required'), 'col-span-2') +
        '<div class="col-span-2"><div class="pp-rh"><span>' + L('DATE', 'তারিখ') + '</span><span>' + L('PRODUCT NAME *', 'প্রোডাক্টের নাম *') + '</span><span>' + L('QTY', 'পরিমাণ') + '</span><span>' + L('RATE (৳)', 'দর (৳)') + '</span><span>' + L('VAT/TAX (৳)', 'ভ্যাট/ট্যাক্স (৳)') + '</span><span>' + L('AMOUNT (৳)', 'টাকা (৳)') + '</span><span>' + L('PAYMENT', 'পেমেন্ট') + '</span><span></span></div>' +
        '<div id="pp-rows">' + [0, 1, 2].map(function (i) { return prodRow(i); }).join('') + '</div>' +
        '<div class="flex flex-wrap items-center gap-2 mt-1.5"><button type="button" data-a="addrow" class="' + BTN_S + '">' + ic('plus') + '<span>' + L('Add another product', 'আরেকটা প্রোডাক্ট') + '</span></button>' +
        '<label class="flex items-center gap-1 text-[11px] font-bold text-slate-500" title="' + L('Fills VAT/Tax in every row from Qty × Rate', 'প্রতিটা সারিতে পরিমাণ × দর থেকে ভ্যাট/ট্যাক্স বসে') + '">' + L('VAT/Tax % for all', 'সবার ভ্যাট/ট্যাক্স %') + '<input name="vat_pct" type="number" min="0" step="any" inputmode="decimal" placeholder="%" class="' + INP + '" style="width:64px" data-scs-lib="no" autocomplete="off"></label>' +
        '<span id="pp-tot" class="ml-auto text-xs font-black"></span></div>' +
        '<p class="text-slate-400 mt-1" style="font-size:10.5px;line-height:1.35">' + L('Tip: copy rows from Excel / Sheets (Product · Qty · Rate · Amount) and paste into a product box — all rows fill at once. Empty rows are skipped.', 'টিপস: এক্সেল / শিট থেকে কয়েকটা সারি (প্রোডাক্ট · পরিমাণ · দর · টাকা) কপি করে প্রোডাক্টের ঘরে পেস্ট করলে সব সারি একসাথে ভরে যায়। ফাঁকা সারি বাদ পড়ে।') + '</p>' +
        '<datalist id="pp-prods">' + products(cid).map(function (p) { return '<option value="' + esc(p.name) + '" data-rate="' + p.rate + '">'; }).join('') + '</datalist><div id="pp-chips" class="pp-chips mt-1"></div></div>' +
        head(L('Payment (optional)', 'পেমেন্ট (ঐচ্ছিক)')) + payMulti +
        head(L('Return product (optional)', 'প্রোডাক্ট ফেরত (ঐচ্ছিক)')) + ret + remark;
    }
    else {
      body = fld(L('PURCHASE DATE *', 'ক্রয়ের তারিখ *'), dbox('purchase_date', e.purchase_date, 'required'), 'col-span-2') + prod +
        fld(L('QTY', 'পরিমাণ'), num('qty', e.qty)) +
        fld(L('RATE (৳)', 'দর (৳)'), num('rate', e.rate)) +
        fld(L('VAT / TAX %', 'ভ্যাট / ট্যাক্স %'), num('vat_pct', '')) +
        fld(L('VAT / TAX (৳)', 'ভ্যাট / ট্যাক্স (৳)'), num('vat', e.vat)) +
        fld(L('AMOUNT (৳) — with VAT', 'টাকা (৳) — ভ্যাট সহ'), num('amount', e.amount), 'col-span-2') +
        head(L('Payment (optional)', 'পেমেন্ট (ঐচ্ছিক)')) + pay +
        head(L('Return product (optional)', 'প্রোডাক্ট ফেরত (ঐচ্ছিক)')) + ret + remark;
    }
    modal(title, '<form id="enform" data-id="' + esc(e.id || '') + '" data-cid="' + esc(cid) + '" data-kind="' + kind + '" class="grid grid-cols-2 gap-3">' + body +
      '<div id="pp-prev" class="col-span-2 text-xs font-bold rounded-xl px-3 py-2 bg-slate-100 dark:bg-slate-800"></div><div class="col-span-2">' + formButtons(!e.id) + '</div></form>', !e.id && kind !== 'pay' && kind !== 'ret' ? 'xl' : true);
    preview();
    chips(e.product_name);
  }
  /** একাধিক প্রোডাক্টের একটা সারি */
  function prodRow(i, v) {
    v = v || {};
    var cell = function (k, val, extra) { return '<input name="' + k + '_' + i + '" data-row="' + i + '" type="' + (k === 'product_name' ? 'text' : 'number') + '" value="' + esc(val == null ? '' : val) + '" class="' + INP + '" data-scs-lib="no" autocomplete="off" ' + (k === 'product_name' ? 'list="pp-prods" placeholder="' + L('Product', 'প্রোডাক্ট') + ' ' + (i + 1) + '"' : 'min="0" step="any" inputmode="decimal" placeholder="0"') + ' ' + (extra || '') + '>'; };
    var top = $('enform') && $('enform').elements.purchase_date ? $('enform').elements.purchase_date.value : S.pdTop;
    return '<div class="pp-row" data-row="' + i + '"><input name="pdate_' + i + '" data-row="' + i + '" type="date" data-nodp value="' + esc(v.date || top || '') + '" class="' + INP + ' pp-rd" data-scs-lib="no" onclick="try{this.showPicker()}catch(e){}" title="' + L('Purchase date of this product', 'এই প্রোডাক্টের ক্রয়ের তারিখ') + '">' + cell('product_name', v.product_name, i === 0 ? 'autofocus' : '') + cell('qty', v.qty) + cell('rate', v.rate) + cell('vat', v.vat) + cell('amount', v.amount) +
      cell('payment', v.payment, 'data-payrow title="' + L('Click: this product’s full price fills in. Paying part? Type the amount.', 'চাপলে এই প্রোডাক্টের পুরো দাম বসে। আংশিক দিলে নিজের অঙ্ক লিখুন।') + '"').replace('placeholder="0"', 'placeholder="' + L('Pay', 'পেমেন্ট') + '"') +
      '<button type="button" data-a="delrow" data-v="' + i + '" title="' + L('Remove row', 'সারি বাদ') + '" class="pp-rx">' + ic('x', 'w-3.5 h-3.5') + '</button></div>';
  }
  function rowIdx(f) { return [].map.call(f.querySelectorAll('.pp-row'), function (r) { return +r.getAttribute('data-row'); }); }
  function addRows(k) {
    var box = $('pp-rows'); if (!box) return -1;
    var f = $('enform'), next = Math.max.apply(null, [-1].concat(rowIdx(f))) + 1;
    for (var j = 0; j < k; j++) box.insertAdjacentHTML('beforeend', prodRow(next + j));
    return next;
  }
  /** এক্সেল থেকে পেস্ট: প্রতি লাইনে প্রোডাক্ট, পরিমাণ, দর, টাকা (Tab দিয়ে আলাদা) */
  function pasteRows(el, text) {
    var lines = String(text || '').replace(/\r/g, '').split('\n').map(function (l) { return l.split('\t'); }).filter(function (c) { return c.join('').trim(); });
    if (lines.length < 2 && (!lines[0] || lines[0].length < 2)) return false;
    var f = el.form, start = +el.getAttribute('data-row'), idx = rowIdx(f), pos = idx.indexOf(start);
    var need = pos + lines.length - idx.length; if (need > 0) addRows(need);
    idx = rowIdx(f);
    var numOf = function (s) { var x = parseFloat(String(s || '').replace(/[^\d.\-]/g, '')); return isFinite(x) ? x : ''; };
    lines.forEach(function (c, j) {
      var r = idx[pos + j], E = f.elements;
      E['product_name_' + r].value = String(c[0] || '').trim();
      E['qty_' + r].value = numOf(c[1]); E['rate_' + r].value = numOf(c[2]); E['amount_' + r].value = numOf(c[3]);
      if (E['qty_' + r].value !== '' && E['rate_' + r].value !== '' && E['amount_' + r].value === '') E['amount_' + r].value = r2(n(E['qty_' + r].value) * n(E['rate_' + r].value));
      if (E['rate_' + r].value === '' && n(E['qty_' + r].value) && E['amount_' + r].value !== '') E['rate_' + r].value = Math.round(n(E['amount_' + r].value) / n(E['qty_' + r].value) * 10000) / 10000;
    });
    preview(); return true;
  }
  /** সেভ করলে এই কোম্পানির ব্যালেন্স কত হবে — লেখার সাথে সাথে */
  function preview() {
    var f = $('enform'), box = $('pp-prev'); if (!f || !box) return;
    var old = D.entries.filter(function (x) { return x.id === f.getAttribute('data-id'); })[0];
    var val = function (k) { return f.elements[k] ? n(f.elements[k].value) : 0; };
    if ($('pp-rows')) {
      var tot = 0, cnt = 0, ptot = 0; rowIdx(f).forEach(function (i) { var a = n(f.elements['amount_' + i].value); tot += a; ptot += n(f.elements['payment_' + i].value); if (a || String(f.elements['product_name_' + i].value).trim()) cnt++; });
      var tb = $('pp-tot'); if (tb) tb.textContent = cnt + ' ' + L('product(s)', 'টি প্রোডাক্ট') + ' · ' + L('Total', 'মোট') + ' ' + money(r2(tot)) + (ptot ? ' · ' + L('Paying', 'পেমেন্ট') + ' ' + money(r2(ptot)) : '');
      val = function (k) { return k === 'amount' ? r2(tot) : k === 'payment' ? r2(ptot) : f.elements[k] ? n(f.elements[k].value) : 0; };
      /* বাকির বক্স: এই ক্রয়ের সব প্রোডাক্ট একসাথে পরিশোধ, নাহলে প্রতিটা সারির পেমেন্ট ঘরে চাপুন */
      var dbm = $('pp-due');
      if (dbm) {
        var left = r2(tot - ptot), prev = dueOf(balanceOf(f.getAttribute('data-cid')));
        dbm.innerHTML = '<span>' + L('This purchase', 'এই ক্রয়') + ': <b>' + money(r2(tot)) + '</b> · ' + L('Paying', 'পেমেন্ট') + ': <b class="text-emerald-700">' + money(r2(ptot)) + '</b> · ' + L('Unpaid', 'বাকি থাকবে') + ': <b class="text-rose-600">' + money(Math.max(left, 0)) + '</b></span>' +
          (tot && left <= 0 ? '<span class="pp-due-ok">✓ ' + L('All paid', 'সব পরিশোধ') + '</span>' : tot ? '<button type="button" data-a="payall" class="pp-due-btn">' + L('Pay all products ', 'সব প্রোডাক্টের পুরো টাকা ') + money(r2(tot)) + '</button>' : '') +
          '<span class="pp-due-tip">' + L('Click a product’s PAYMENT box to fill its full price; for part payment type the amount. Earlier due ', 'কোনো প্রোডাক্টের পেমেন্ট ঘরে চাপলে তার পুরো দাম বসে; আংশিক দিলে নিজের অঙ্ক লিখুন। আগের বাকি ') + money(prev) + L(' — pay it with a “Payment” entry.', ' — সেটা “পেমেন্ট” এন্ট্রি দিয়ে দিন।') + '</span>';
      }
      var owe2 = r2(balanceOf(f.getAttribute('data-cid')) + tot - val('return_amount') - ptot);
      box.innerHTML = L('After saving', 'সেভ করার পরে') + ': ' + (owe2 < 0 ? '<span class="text-emerald-600">' + L('Advanced payment', 'অগ্রিম') + ' ' + money(-owe2) + '</span>' : '<span class="text-rose-600">' + L('Total due', 'মোট বাকি') + ' ' + money(owe2) + '</span>');
      return;
    }
    var owe = r2(balanceOf(f.getAttribute('data-cid')) - (old ? n(old.amount) - n(old.return_amount) - n(old.payment) : 0) + val('amount') - val('return_amount'));
    var bal = r2(owe - val('payment'));
    var db = $('pp-due');
    if (db) db.innerHTML = owe > 0 ? '<span>' + ($('pp-rows') || f.elements.amount ? L('Due incl. this purchase', 'এই ক্রয়সহ মোট বাকি') : L('Current due', 'এখন বাকি')) + ': <b class="text-rose-600">' + money(owe) + '</b></span>' +
      (val('payment') === owe ? '<span class="pp-due-ok">✓ ' + L('Full amount', 'পুরো টাকা') + '</span>' : '<button type="button" data-a="payfull" data-v="' + owe + '" class="pp-due-btn">' + L('Pay full ', 'পুরোটা দিন ') + money(owe) + '</button>') +
      '<span class="pp-due-tip">' + L('Partial? Just type the amount you are paying.', 'আংশিক দিলে শুধু যত টাকা দিচ্ছেন সেটা লিখুন।') + '</span>'
      : owe < 0 ? '<span>' + L('Advanced already', 'আগেই অগ্রিম') + ': <b class="text-purple-700">' + money(-owe) + '</b></span>' : '<span>' + L('No due now', 'এখন কোনো বাকি নেই') + '</span>';
    box.innerHTML = L('After saving', 'সেভ করার পরে') + ': ' + (bal < 0 ? '<span class="text-emerald-600">' + L('Advanced payment', 'অগ্রিম') + ' ' + money(-bal) + '</span>' : '<span class="text-rose-600">' + L('Due', 'বাকি') + ' ' + money(bal) + '</span>');
  }
  function autoCalc(el) {
    var f = el.form, nm = el.name; if (!f || f.id !== 'enform') return;
    var E = f.elements;
    if (/^payment_\d+$/.test(nm || '')) return preview();
    /* উপরের তারিখ বদলালে যেসব সারির তারিখ আলাদা করে বদলানো হয়নি সেগুলোও বদলায় */
    if (nm === 'purchase_date' && $('pp-rows')) {
      rowIdx(f).forEach(function (i) { var d = E['pdate_' + i]; if (d && (!d.value || d.value === S.pdTop)) d.value = el.value; });
      S.pdTop = el.value; return preview();
    }
    /* ভ্যাট/ট্যাক্স %: পরিমাণ × দর থেকে ভ্যাটের টাকা, তারপর টাকা = পরিমাণ × দর + ভ্যাট */
    if (nm === 'vat_pct') {
      var pc = n(el.value), sets = $('pp-rows') ? rowIdx(f).map(function (i) { return '_' + i; }) : [''];
      sets.forEach(function (s) {
        var q = E['qty' + s], rt = E['rate' + s], vt = E['vat' + s], am = E['amount' + s]; if (!vt || !am) return;
        var base = q && rt && q.value && rt.value ? n(q.value) * n(rt.value) : r2(n(am.value) - n(vt.value)); if (!base) return;
        vt.value = el.value === '' ? '' : r2(base * pc / 100); am.value = r2(base + n(vt.value));
      });
      return preview();
    }
    var rm = /^(product_name|qty|rate|vat|amount)_(\d+)$/.exec(nm || '');
    if (rm) {
      var s = '_' + rm[2], R = function (k) { return E[k + s]; }; nm = rm[1];
      if (nm === 'product_name' && !R('rate').value) {
        var o2 = [].filter.call(document.querySelectorAll('#pp-prods option'), function (x) { return x.value === el.value; })[0];
        if (o2 && n(o2.getAttribute('data-rate'))) { R('rate').value = o2.getAttribute('data-rate'); nm = 'rate'; }
      }
      if ((nm === 'qty' || nm === 'rate' || nm === 'vat') && R('qty').value && R('rate').value) R('amount').value = r2(n(R('qty').value) * n(R('rate').value) + n(R('vat').value));
      if (nm === 'amount' && n(R('qty').value) && R('amount').value) R('rate').value = Math.round((n(R('amount').value) - n(R('vat').value)) / n(R('qty').value) * 10000) / 10000;
      return preview();
    }
    if (nm === 'product_name' && E.rate && !E.rate.value) {
      var o = [].filter.call(document.querySelectorAll('#pp-prods option'), function (x) { return x.value === el.value; })[0];
      if (o && n(o.getAttribute('data-rate'))) { E.rate.value = o.getAttribute('data-rate'); nm = 'rate'; }
    }
    var vt0 = E.vat ? n(E.vat.value) : 0;
    if ((nm === 'qty' || nm === 'rate' || nm === 'vat') && E.qty && E.rate && E.qty.value && E.rate.value) E.amount.value = r2(n(E.qty.value) * n(E.rate.value) + vt0);
    if (nm === 'amount' && E.qty && n(E.qty.value) && E.amount.value) E.rate.value = Math.round((n(E.amount.value) - vt0) / n(E.qty.value) * 10000) / 10000;
    if (nm === 'return_qty' || (nm === 'product_name' && !E.rate && E.return_qty && E.return_qty.value)) {
      var rate = E.rate ? n(E.rate.value) : n(((products(f.getAttribute('data-cid')).filter(function (p) { return p.name.toLowerCase() === String(E.product_name.value).trim().toLowerCase(); })[0]) || {}).rate);
      if (rate) E.return_amount.value = E.return_qty.value ? r2(n(E.return_qty.value) * rate) : '';
    }
    preview();
  }

  /* ---------- সেভ ---------- */
  var saving = false;
  function submitForm(form, again) {
    if (saving) return;
    var E = form.elements, id = form.getAttribute('data-id'), row = {}, job, savedN = 0;
    var str = function (k) { return E[k] ? String(E[k].value).trim() : ''; };
    if (form.id === 'coform') {
      ['name', 'address', 'contact_person', 'mobile', 'note'].forEach(function (k) { row[k] = str(k); });
      if (!row.name) return SCS.toast(L('Enter the company name.', 'কোম্পানির নাম দিন।'));
      var dup = D.companies.some(function (c) { return c.id !== id && c.name.trim().toLowerCase() === row.name.toLowerCase(); });
      if (dup) return SCS.toast(L('A company with this name already exists.', 'এই নামে কোম্পানি আগে থেকেই আছে।'));
      job = id ? SCS.q(sb.from(TC).update(row).eq('id', id)) : SCS.q(sb.from(TC).insert(row));
    } else {
      var kind = form.getAttribute('data-kind');
      row.company_id = form.getAttribute('data-cid');
      row.payment = r2(str('payment')); row.payment_details = str('payment_details'); row.remark = str('remark');
      row.payment_date = str('payment_date') || null;
      if (kind === 'pay') {
        if (!row.payment) return SCS.toast(L('Enter the payment amount.', 'পেমেন্টের টাকা দিন।'));
        row.payment_date = row.payment_date || today();
        row.purchase_date = row.payment_date;
        row.product_name = ''; row.qty = 0; row.rate = 0; row.amount = 0; row.return_qty = 0; row.return_amount = 0;
      } else if (kind === 'ret') {
        row.purchase_date = str('purchase_date'); row.product_name = str('product_name');
        row.return_qty = n(str('return_qty')); row.return_amount = n(str('return_amount'));
        row.qty = 0; row.rate = 0; row.amount = 0; row.payment = 0; row.payment_details = ''; row.payment_date = null;
        if (!row.purchase_date || !row.product_name) return SCS.toast(L('Enter the date and product name.', 'তারিখ ও প্রোডাক্টের নাম দিন।'));
        if (!row.return_qty && !row.return_amount) return SCS.toast(L('Enter the return quantity or amount.', 'ফেরতের পরিমাণ বা টাকা দিন।'));
      } else if ($('pp-rows') && !id) {
        row.purchase_date = str('purchase_date');
        if (!row.purchase_date) return SCS.toast(L('Enter the purchase date.', 'ক্রয়ের তারিখ দিন।'));
        var list = [], bad = '';
        rowIdx(form).forEach(function (i) {
          var nm2 = str('product_name_' + i), q = n(str('qty_' + i)), rt = n(str('rate_' + i)), vt = r2(n(str('vat_' + i))), am = n(str('amount_' + i)), pm = r2(n(str('payment_' + i)));
          if (!nm2 && !q && !rt && !am && !pm && !vt) return;
          if (!nm2) { bad = bad || L('Row ' + (list.length + 1) + ': enter the product name.', (list.length + 1) + ' নম্বর সারিতে প্রোডাক্টের নাম দিন।'); return; }
          /* প্রতিটা প্রোডাক্টের পেমেন্ট তার নিজের এন্ট্রিতে; তারিখ ও বিবরণ সবার এক */
          var pdt = str('pdate_' + i) || row.purchase_date;
          list.push({ company_id: row.company_id, purchase_date: pdt, product_name: nm2, qty: q, rate: rt || (q && am ? Math.round((am - vt) / q * 10000) / 10000 : 0), vat: vt, amount: am || r2(q * rt + vt), payment: pm, payment_details: pm ? row.payment_details : '', payment_date: pm ? (row.payment_date || pdt) : null, remark: row.remark, return_qty: 0, return_amount: 0 });
        });
        if (bad) return SCS.toast(bad);
        if (!list.length) return SCS.toast(L('Enter at least one product.', 'অন্তত একটা প্রোডাক্ট দিন।'));
        /* ফেরত (দিলে) প্রথম সারির সাথে */
        list[0].return_qty = n(str('return_qty')); list[0].return_amount = n(str('return_amount'));
        /* ভ্যাট 0 হলে কলামটা পাঠানো হয় না — SQL (v45) না চালালেও ভ্যাট ছাড়া ক্রয় সেভ হয় */
        list.forEach(function (x) { if (!x.vat) delete x.vat; });
        row = list[0]; savedN = list.length;
        job = SCS.q(sb.from(TE).insert(list));
      } else {
        row.purchase_date = str('purchase_date'); row.product_name = str('product_name');
        ['qty', 'rate', 'vat', 'amount', 'return_qty', 'return_amount'].forEach(function (k) { row[k] = n(str(k)); });
        var old0 = D.entries.filter(function (x) { return x.id === id; })[0];
        if (!row.vat && !(old0 && n(old0.vat))) delete row.vat;
        if (!row.purchase_date || !row.product_name) return SCS.toast(L('Enter the date and product name.', 'তারিখ ও প্রোডাক্টের নাম দিন।'));
        if (row.payment && !row.payment_date) row.payment_date = row.purchase_date;
      }
      if (!job) job = id ? SCS.q(sb.from(TE).update(row).eq('id', id)) : SCS.q(sb.from(TE).insert(row));
    }
    saving = true;
    var isEntry = form.id === 'enform', type = form.getAttribute('data-kind');
    if (isEntry) S.lastDay = row.purchase_date;
    job.then(function () {
      SCS.toast(L('Saved', 'সেভ হয়েছে') + (savedN > 1 ? ' — ' + savedN + ' ' + L('products', 'টি প্রোডাক্ট') : ''));
      var back = S.back; S.back = false;
      closeModal();
      return refresh().then(function () { if (again && isEntry) entryForm(null, type); else if (back) histModal(); });
    }).catch(fail).then(function () { saving = false; });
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
  /** Day · Month · Year · Lifetime — দুই জায়গায় (মেনু আর ড্যাশবোর্ড) একই টুকরো */
  function periodPicker(act, cur, list) {
    var mopts = '', yopts = '', y;
    mNames().forEach(function (m, i) { mopts += '<option value="' + (i + 1) + '"' + (S.month === i + 1 ? ' selected' : '') + ' class="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">' + m + '</option>'; });
    for (y = 2022; y <= 2035; y++) yopts += '<option value="' + y + '"' + (S.year === y ? ' selected' : '') + ' class="bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100">' + y + '</option>';
    var seg = '<div class="flex items-center gap-0.5 p-0.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs">' + list.map(function (x) {
      return '<button type="button" data-a="' + act + '" data-v="' + x[0] + '" class="px-1.5 py-0.5 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer active:scale-95 ' + (cur === x[0] ? 'bg-pink-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700') + '">' + x[1] + '</button>';
    }).join('') + '</div>';
    if (cur === 'life') return seg;
    var arrow = function (step, icn) { return '<button type="button" data-a="pstep" data-v="' + step + '" data-k="' + cur + '" class="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded text-slate-600 dark:text-slate-300">' + ic(icn) + '</button>'; };
    var sel = 'bg-transparent text-[11px] font-bold text-slate-800 dark:text-slate-100 cursor-pointer';
    var inner = cur === 'day' ? '<input type="date" data-f="pday" value="' + S.day + '" class="' + sel + '">'
      : (cur === 'month' ? '<select data-f="month" class="' + sel + '">' + mopts + '</select>' : '') + '<select data-f="year" class="bg-transparent text-[11px] font-bold text-pink-600 dark:text-pink-400 cursor-pointer">' + yopts + '</select>';
    return seg + '<div class="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 rounded-lg shadow-xs">' + arrow(-1, 'cl') + inner + arrow(1, 'cr') + '</div>';
  }
  function nav() {
    var v = S.view, sub = '';
    var btn = function (key, on, icn, label) { return '<button type="button" data-a="nav" data-v="' + key + '" class="' + (on ? NAV_ON : NAV_OFF) + '">' + ic(icn) + '<span>' + label + '</span></button>'; };
    if (v === 'purchase') {
      var vm = [['card', 'dash', 'Card'], ['list', 'box', 'List']].map(function (x) { return '<button type="button" data-a="vm" data-v="' + x[0] + '" title="' + x[2] + '" class="flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ' + (S.vm === x[0] ? 'bg-pink-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800') + '">' + ic(x[1], 'w-3 h-3') + '<span class="hidden sm:inline">' + x[2] + '</span></button>'; }).join('');
      sub = '<div class="w-full border-t border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/70"><div class="w-full px-2 sm:px-3 lg:px-4 py-1 flex items-center flex-wrap gap-x-3 gap-y-1"><div class="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">' + vm + '</div><div class="relative flex items-center ml-auto flex-1 justify-end"><input type="search" data-f="q" data-scs-lib="no" value="' + esc(S.q) + '" placeholder="' + L('Search anything: company, product, date, amount…', 'যেকোনো কিছু সার্চ: কোম্পানি, প্রোডাক্ট, তারিখ, টাকা…') + '" class="pp-search px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-[11px]"></div></div></div>';
    }
    return '<nav class="no-print w-full bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors shadow-xs"><div class="w-full px-2 sm:px-3 lg:px-4"><div class="flex flex-row flex-wrap items-center justify-between gap-1.5 py-1"><div class="flex items-center flex-wrap gap-1.5">' +
      btn('dash', v === 'dash', 'dash', L('Dashboard', 'ড্যাশবোর্ড')) +
      btn('purchase', v === 'purchase' || v === 'company', 'cart', L('Product Purchase', 'প্রোডাক্ট পারচেস')) +
      btn('history', v === 'history', 'list', L('Purchase Summary', 'পারচেস সামারি')) + '</div>' +
      (v === 'dash' ? '' : '<div class="flex items-center flex-wrap gap-1.5">' + periodPicker('gper', S.gper, [['day', L('Day', 'দিন')], ['month', L('Month', 'মাস')], ['year', L('Year', 'বছর')], ['life', L('Lifetime', 'লাইফটাইম')]]) + '</div>') +
      '</div></div>' + sub + '</nav>';
  }

  /* ---------- ড্যাশবোর্ড ---------- */
  function stat(label, val, sub, grad, icn, go) {
    return '<div ' + (go ? 'data-a="nav" data-v="purchase" ' : '') + 'class="group ' + (go ? 'cursor-pointer ' : '') + 'rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-md hover:shadow-xl hover:border-pink-300 dark:hover:border-pink-900/50 transition-all duration-200 flex flex-col justify-between"><div class="flex items-center justify-between mb-3"><span class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">' + label + '</span><div class="p-2.5 rounded-2xl bg-gradient-to-tr ' + grad + ' shadow-sm group-hover:scale-110 transition-transform text-white">' + ic(icn, 'w-5 h-5') + '</div></div><div><div class="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">' + val + '</div><div class="mt-1 flex items-center justify-between text-[11px] text-slate-400"><span>' + sub + '</span>' + (go ? '<span class="text-pink-600 dark:text-pink-400 font-bold group-hover:translate-x-1 transition-transform">' + L('View', 'দেখুন') + ' →</span>' : '') + '</div></div></div>';
  }
  function tile(label, val, sub, color) {
    return '<div class="p-2.5 sm:p-3.5 rounded-2xl bg-white/5 border border-white/10 transition-all"><span class="text-[10px] sm:text-xs text-slate-400 font-semibold block mb-0.5">' + label + '</span><div class="text-sm sm:text-lg md:text-xl font-black ' + color + ' font-sans">' + val + '</div><div class="text-[9px] sm:text-[11px] text-slate-400 mt-0.5">' + sub + '</div></div>';
  }
  var thRow = function (list) { return '<thead><tr class="bg-slate-800 text-white font-bold text-center border-b border-slate-700">' + list.map(function (x) { return '<th class="' + TH + ' ' + (x[1] || '') + '">' + x[0] + '</th>'; }).join('') + '</tr></thead>'; };
  var table = function (head, rows, foot, cols, cls, under) { return '<div class="overflow-x-auto"><table class="w-full border-collapse text-xs font-sans print-table ' + (cls || '') + '">' + head + '<tbody class="divide-y divide-slate-300 dark:divide-slate-700 font-medium">' + (rows || '<tr><td colspan="' + cols + '" class="' + TD + ' text-center text-slate-400 py-6">' + L('No data yet', 'এখনো কোনো ডাটা নেই') + '</td></tr>') + '</tbody>' + (foot ? '<tfoot><tr class="bg-slate-100 dark:bg-slate-800 font-black text-xs border-t-2 border-slate-800">' + foot + '</tr></tfoot>' : '') + '</table></div>' + (under || ''); };
  var panel = function (title, inner) { return '<div class="' + CARD + ' rounded-2xl p-3 shadow-xs"><div class="text-sm font-bold mb-2 flex items-center flex-wrap gap-2">' + title + '</div>' + inner + '</div>'; };
  var pTitle = function (t) { return '<span>' + t + '</span><span class="' + PILL + '">' + esc(periodLabel()) + '</span>'; };

  /** কোম্পানি-ভিত্তিক সারাংশ টেবিল (ড্যাশবোর্ড ও Purchase এর List ভিউ) */
  function companyTable(list, menu) {
    var T = { qty: 0, amount: 0, payment: 0, ret: 0, due: 0, adv: 0 };
    var rows = list.map(function (c, i) {
      var s = sum(D.entries.filter(function (e) { return e.company_id === c.id && inPeriod(e); })), b = balanceOf(c.id);
      T.qty += s.qty; T.amount += s.amount; T.payment += s.payment; T.ret += s.ret; T.due += dueOf(b); T.adv += advOf(b);
      return '<tr data-a="openco" data-id="' + c.id + '" class="cursor-pointer hover:bg-pink-50 dark:hover:bg-slate-800"><td class="' + TD + ' text-center">' + (i + 1) + '</td><td class="' + TD + ' font-bold">' + esc(c.name) + '</td><td class="' + TDN + '">' + fmt(s.qty) + '</td><td class="' + TDN + '">' + fmt(s.amount) + '</td><td class="' + TDN + ' text-emerald-700 dark:text-emerald-400">' + fmt(s.payment) + '</td><td class="' + TDN + '">' + fmt(s.ret) + '</td><td class="' + TDN + ' text-rose-600 font-bold">' + fmt(dueOf(b)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + fmt(advOf(b)) + '</td>' + (menu ? '<td class="' + TD + ' text-center">' + dots(c.id) + '</td>' : '') + '</tr>';
    }).join('');
    var foot = list.length ? '<td colspan="2" class="' + TD + ' text-center uppercase tracking-wider">Total =</td><td class="' + TDN + '">' + fmt(T.qty) + '</td><td class="' + TDN + '">' + fmt(T.amount) + '</td><td class="' + TDN + '">' + fmt(T.payment) + '</td><td class="' + TDN + '">' + fmt(T.ret) + '</td><td class="' + TDN + '">' + fmt(T.due) + '</td><td class="' + TDN + '">' + fmt(T.adv) + '</td>' + (menu ? '<td class="' + TD + '"></td>' : '') : '';
    return table(thRow([['SL', 'w-10'], [L('Company', 'কোম্পানি'), 'text-left'], [L('Qty', 'পরিমাণ'), 'text-right'], [L('Amount', 'ক্রয়'), 'text-right'], [L('Payment', 'পেমেন্ট'), 'text-right'], [L('Return', 'ফেরত'), 'text-right'], [L('Due', 'বাকি'), 'text-right text-rose-300'], [L('Advance', 'অগ্রিম'), 'text-right text-purple-200']].concat(menu ? [['', 'w-10']] : [])), rows, foot, menu ? 9 : 8, '', list.length ? wordsBox([[L('Total Purchase', 'মোট ক্রয়'), T.amount], [L('Total Payment', 'মোট পেমেন্ট'), T.payment], [L('Total Due', 'মোট বাকি'), T.due], [L('Advance', 'অগ্রিম'), T.adv]]) : '');
  }
  /** প্রোডাক্ট অনুযায়ী যোগফল */
  function productTable(entries) {
    var m = {};
    entries.forEach(function (e) {
      var name = String(e.product_name || '').trim(); if (!name) return;
      var k = name.toLowerCase(), x = m[k] || (m[k] = { name: name, qty: 0, retQty: 0, amount: 0, ret: 0, last: '', rate: 0 });
      x.qty += n(e.qty); x.retQty += n(e.return_qty); x.amount += n(e.amount); x.ret += n(e.return_amount);
      if (hasBuy(e) && String(e.purchase_date) >= x.last) { x.last = String(e.purchase_date); x.rate = n(e.rate) || x.rate; }
    });
    var list = Object.keys(m).sort().map(function (k) { return m[k]; }), T = { qty: 0, retQty: 0, amount: 0, ret: 0 };
    var rows = list.map(function (x, i) {
      T.qty += x.qty; T.retQty += x.retQty; T.amount += x.amount; T.ret += x.ret;
      return '<tr><td class="' + TD + ' text-center">' + (i + 1) + '</td><td class="' + TD + ' font-bold">' + esc(x.name) + '</td><td class="' + TDN + '">' + fmt(x.qty) + '</td><td class="' + TDN + '">' + fmt(x.retQty) + '</td><td class="' + TDN + '">' + fmt(x.rate) + '</td><td class="' + TDN + '">' + fmt(x.amount - x.ret) + '</td><td class="' + TD + ' text-center">' + dmy(x.last) + '</td></tr>';
    }).join('');
    var foot = list.length ? '<td colspan="2" class="' + TD + ' text-center uppercase tracking-wider">Total =</td><td class="' + TDN + '">' + fmt(T.qty) + '</td><td class="' + TDN + '">' + fmt(T.retQty) + '</td><td class="' + TD + '"></td><td class="' + TDN + '">' + fmt(T.amount - T.ret) + '</td><td class="' + TD + '"></td>' : '';
    return table(thRow([['SL', 'w-10'], [L('Product', 'প্রোডাক্ট'), 'text-left'], [L('Qty', 'পরিমাণ'), 'text-right'], [L('Returned qty', 'ফেরত পরিমাণ'), 'text-right'], [L('Last rate', 'শেষ দর'), 'text-right'], [L('Net amount', 'নিট টাকা'), 'text-right'], [L('Last purchase', 'শেষ ক্রয়')]]), rows, foot, 7, '', list.length ? wordsBox([[L('Net amount', 'নিট টাকা'), T.amount - T.ret]]) : '');
  }

  /* ---------- গ্রাফ ---------- */
  var short = function (v) { var a = Math.abs(n(v)), f = function (x) { return (Math.round(x * 10) / 10).toString(); }; return a >= 1e7 ? f(v / 1e7) + 'Cr' : a >= 1e5 ? f(v / 1e5) + 'L' : a >= 1e3 ? f(v / 1e3) + 'K' : f(v); };
  var niceMax = function (v) { if (v <= 0) return 1; var p = Math.pow(10, Math.floor(Math.log(v) / Math.LN10)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 2.5 ? 2.5 : m <= 5 ? 5 : 10) * p; };
  /** ক্রয় বনাম পেমেন্ট: মাস → দিন ধরে, বছর → মাস ধরে, লাইফটাইম → বছর ধরে */
  function trendData() {
    var p = per(), list = [], i;
    var bucket = function (key, label, tipLabel) { var s = sum(D.entries.filter(function (e) { return String(e.purchase_date).indexOf(key) === 0; })); list.push({ label: label, tip: tipLabel, a: s.amount, b: s.payment }); };
    if (p === 'month') { var days = new Date(S.year, S.month, 0).getDate(); for (i = 1; i <= days; i++) bucket(monthPre() + '-' + pad(i), String(i), dmy(monthPre() + '-' + pad(i))); }
    else if (p === 'year') { for (i = 1; i <= 12; i++) bucket(S.year + '-' + pad(i), mNames()[i - 1].slice(0, SCS.lang === 'bn' ? 5 : 3), mNames()[i - 1] + ' ' + S.year); }
    else {
      var ys = Object.keys(D.entries.reduce(function (o, e) { o[String(e.purchase_date).slice(0, 4)] = 1; return o; }, {})).sort();
      if (!ys.length) ys = [String(S.year)];
      ys.forEach(function (y) { bucket(y, y, y); });
    }
    return list;
  }
  function trendChart() {
    var data = trendData(), top = niceMax(Math.max.apply(null, data.map(function (d) { return Math.max(d.a, d.b); }).concat([0])));
    var has = data.some(function (d) { return d.a || d.b; });
    var legend = '<div class="flex items-center gap-3 text-[11px] font-semibold text-slate-600 dark:text-slate-300"><span class="flex items-center gap-1"><i class="pp-key s1"></i>' + L('Purchase', 'ক্রয়') + '</span><span class="flex items-center gap-1"><i class="pp-key s2"></i>' + L('Payment', 'পেমেন্ট') + '</span></div>';
    if (!has) return legend + '<div class="text-center text-xs text-slate-400 py-10">' + L('No purchase or payment in this period.', 'এই সময়ে কোনো ক্রয় বা পেমেন্ট নেই।') + '</div>';
    var grid = [1, 0.5, 0].map(function (f) { return '<div class="pp-gl" style="bottom:' + (f * 100) + '%"><span>' + short(top * f) + '</span></div>'; }).join('');
    var h = function (v) { return v > 0 ? Math.max(1, v / top * 100) : 0; };
    var every = data.length > 16 ? 3 : 1;
    var cols = data.map(function (d, i) { return '<div class="pp-col" data-tip="' + esc(d.tip + '|' + L('Purchase', 'ক্রয়') + ' ' + money(d.a) + '|' + L('Payment', 'পেমেন্ট') + ' ' + money(d.b)) + '"><div class="pp-bars"><i class="s1" style="height:' + h(d.a) + '%"></i><i class="s2" style="height:' + h(d.b) + '%"></i></div><span class="pp-x">' + (i % every === 0 ? esc(d.label) : '') + '</span></div>'; }).join('');
    return legend + '<div class="pp-chart"><div class="pp-plot">' + grid + '</div><div class="pp-cols">' + cols + '</div></div>';
  }
  /** লম্বা বার: বেশি বাকি / বেশি কেনা */
  function barList(list, empty) {
    list = list.filter(function (x) { return x.v > 0; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 6);
    if (!list.length) return '<div class="text-center text-xs text-slate-400 py-8">' + empty + '</div>';
    var top = list[0].v;
    return '<div class="space-y-2">' + list.map(function (x) {
      return '<div ' + (x.act || '') + ' class="' + (x.act ? 'cursor-pointer ' : '') + 'pp-hb" data-tip="' + esc(x.name + '|' + money(x.v)) + '"><div class="flex items-center justify-between gap-2 text-[11px] mb-0.5"><span class="font-bold truncate">' + esc(x.name) + '</span><span class="font-mono whitespace-nowrap">' + money(x.v) + '</span></div><div class="pp-track"><i style="width:' + Math.max(1.5, x.v / top * 100) + '%"></i></div></div>';
    }).join('') + '</div>';
  }

  function dashView() {
    var day = D.entries.filter(function (e) { return e.purchase_date === S.tday; });
    var dayPay = D.entries.filter(function (e) { return (e.payment_date || e.purchase_date) === S.tday && n(e.payment); });
    var t = sum(day), paid = sum(dayPay).payment, B = balances();
    var list = D.entries.filter(inPeriod), s = sum(list);
    var buys = day.filter(function (e) { return e.product_name; });
    var cosToday = Object.keys(day.reduce(function (o, e) { o[e.company_id] = 1; return o; }, {})).length;
    var prods = Object.keys(buys.reduce(function (o, e) { o[e.product_name.toLowerCase()] = 1; return o; }, {})).length;
    var cos = D.companies.slice().sort(function (a, b) { return balanceOf(b.id) - balanceOf(a.id) || a.name.localeCompare(b.name); });
    var byProd = {};
    list.forEach(function (e) { var k = String(e.product_name || '').trim(); if (!k) return; var x = byProd[k.toLowerCase()] || (byProd[k.toLowerCase()] = { name: k, v: 0 }); x.v += n(e.amount) - n(e.return_amount); });
    var recent = D.entries.slice().sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); }).slice(0, 8);
    var head = '<div class="no-print flex flex-row items-center justify-between flex-wrap gap-2 pb-1 border-b border-slate-200 dark:border-slate-800"><h1 class="text-base sm:text-lg font-black text-slate-800 dark:text-slate-100 flex items-center gap-2"><span>' + L('Dashboard Summary', 'ড্যাশবোর্ড সামারি') + '</span></h1><div class="flex items-center gap-2"><button type="button" data-a="printdash" class="' + BTN_S + '">' + ic('print') + '<span>Print</span></button><button type="button" data-a="nav" data-v="purchase" class="' + BTN_P + '"><span>' + L('View Purchase', 'পারচেস দেখুন') + '</span>' + ic('arrow') + '</button></div></div>';
    var todayBox = '<div class="rounded-3xl p-3 md:p-4 bg-slate-900 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white shadow-xl border border-slate-700/60"><div class="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2 border-b border-slate-700/70"><div class="flex items-center gap-2.5"><div class="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></div><div><h2 class="text-base sm:text-lg font-black tracking-tight flex items-center gap-2"><span>' + (S.tday === today() ? L('Today', 'আজ') : dmy(S.tday)) + '</span><span class="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">LIVE</span></h2><p class="text-xs text-slate-400">' + L("The day's purchases, payments and returns", 'দিনের ক্রয়, পেমেন্ট ও ফেরত') + '</p></div></div>' +
      '<div class="flex items-center gap-2 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-2xl">' + ic('cal', 'w-3.5 h-3.5 text-pink-400') + '<span class="text-xs text-slate-400 font-semibold">' + L('Date:', 'তারিখ:') + '</span><input type="date" data-f="tday" value="' + S.tday + '" class="bg-transparent text-xs font-bold text-white focus:outline-hidden cursor-pointer" style="color-scheme:dark"></div></div>' +
      '<div class="grid grid-cols-3 gap-2 sm:gap-2.5 mt-2.5">' +
      tile(L('Purchase', 'ক্রয়'), money(t.amount), buys.length + ' ' + L('Entries', 'এন্ট্রি'), 'text-blue-400') +
      tile(L('Quantity', 'পরিমাণ'), fmt(t.qty), prods + ' ' + L('Products', 'প্রোডাক্ট'), 'text-sky-400') +
      tile(L('Payment', 'পেমেন্ট'), money(paid), dayPay.length + ' ' + L('payments', 'টি পেমেন্ট'), 'text-emerald-400') +
      tile(L('Return', 'ফেরত'), money(t.ret), L('Qty ', 'পরিমাণ ') + fmt(t.retQty), 'text-amber-400') +
      tile(L('Companies', 'কোম্পানি'), String(cosToday), L('Had an entry', 'যাদের এন্ট্রি আছে'), 'text-violet-400') +
      tile(L('Total due now', 'এখন মোট বাকি'), money(B.due), B.dueCos + ' ' + L('companies', 'টি কোম্পানি'), 'text-rose-400') + '</div></div>';
    var filterBar = '<div class="no-print ' + CARD + ' rounded-xl px-3 py-1.5 shadow-xs flex items-center flex-wrap gap-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-sm font-bold mr-auto">' + L('REPORT', 'রিপোর্ট') + ' — ' + esc(periodLabel()) + '</h2>' + periodPicker('dper', S.dper, [['month', L('Month', 'মাস')], ['year', L('Year', 'বছর')], ['life', L('Lifetime', 'লাইফটাইম')]]) + '</div>';
    var cards = '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">' +
      stat(L('Purchase', 'ক্রয়'), money(s.amount), L('Qty ', 'পরিমাণ ') + fmt(s.qty), 'from-violet-600 to-purple-600', 'cart', true) +
      stat(L('Payment', 'পেমেন্ট'), money(s.payment), s.count + ' ' + L('Entries', 'এন্ট্রি'), 'from-emerald-600 to-teal-600', 'wallet', true) +
      stat(L('Return', 'ফেরত'), money(s.ret), L('Qty ', 'পরিমাণ ') + fmt(s.retQty), 'from-orange-600 to-amber-600', 'back', true) +
      stat(L('Total Due', 'মোট বাকি'), money(B.due), B.dueCos ? B.dueCos + ' ' + L('companies have due', 'টি কোম্পানির বাকি') : L('No due 🎉', 'কোনো বাকি নেই 🎉'), 'from-rose-600 to-pink-600', 'alert', true) +
      stat(L('Advanced Payment', 'অগ্রিম পেমেন্ট'), money(B.adv), L('Paid in advance (now)', 'এখন আগাম দেওয়া'), 'from-blue-600 to-indigo-600', 'trend', true) +
      stat(L('Companies', 'কোম্পানি'), String(D.companies.length), products('').length + ' ' + L('products', 'টি প্রোডাক্ট'), 'from-blue-600 to-cyan-600', 'build', true) + '</div>';
    var charts = panel('<span>' + L('Purchase vs Payment', 'ক্রয় বনাম পেমেন্ট') + '</span><span class="' + PILL + '">' + esc(periodLabel()) + '</span>', trendChart()) +
      '<div class="grid grid-cols-1 lg:grid-cols-2 gap-3">' +
      panel('<span>' + L('Most due (now)', 'বেশি বাকি (এখন)') + '</span>', barList(D.companies.map(function (c) { return { name: c.name, v: dueOf(balanceOf(c.id)), act: 'data-a="openco" data-id="' + c.id + '"' }; }), L('No due 🎉', 'কোনো বাকি নেই 🎉'))) +
      panel(pTitle(L('Most purchased products', 'বেশি কেনা প্রোডাক্ট')), barList(Object.keys(byProd).map(function (k) { return { name: byProd[k].name, v: byProd[k].v, act: 'data-a="goprod" data-v="' + esc(byProd[k].name) + '"' }; }), L('No purchase in this period.', 'এই সময়ে কোনো ক্রয় নেই।'))) + '</div>';
    return '<div class="space-y-3">' + head + todayBox + filterBar + cards + charts +
      panel(pTitle(L('Company-wise report', 'কোম্পানি-ভিত্তিক রিপোর্ট')), companyTable(cos)) +
      panel(pTitle(L('Product-wise report', 'প্রোডাক্ট-ভিত্তিক রিপোর্ট')), productTable(list)) +
      panel('<span>' + L('Latest entries', 'সর্বশেষ এন্ট্রি') + '</span><button type="button" data-a="nav" data-v="history" class="ml-auto text-[11px] font-bold text-pink-600 cursor-pointer">' + L('See all', 'সব দেখুন') + ' →</button>', entryTable(recent, false)) + '</div>';
  }

  /* ---------- Purchase: কোম্পানির তালিকা ---------- */
  function companyList() {
    var q = S.q;
    var list = D.companies.filter(function (c) {
      if (!words(q).length) return true;
      return hit(coText(c), q) || D.entries.some(function (e) { return e.company_id === c.id && hit(enText(e), q); });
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
      dots(c.id) +
      '</div><div class="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">' + [[L('Purchase', 'ক্রয়'), s.amount, 'text-blue-600'], [L('Payment', 'পেমেন্ট'), s.payment, 'text-emerald-600'], [L('Due', 'বাকি'), dueOf(b), 'text-rose-600'], [L('Advance', 'অগ্রিম'), advOf(b), 'text-purple-700']].map(function (x) { return '<div><div class="text-slate-500 font-semibold">' + x[0] + '</div><div class="text-sm font-black ' + x[2] + '">' + money(x[1]) + '</div></div>'; }).join('') + '</div><div class="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 truncate">' + (names.length ? esc(names.slice(0, 3).join(' · ')) + (names.length > 3 ? ' …' : '') : L('No purchase yet', 'এখনো কোনো ক্রয় নেই')) + '</div></div>';
  }
  function purchaseBody() {
    var list = companyList(), searching = !!words(S.q).length;
    var cos = !list.length ? '<div class="text-center text-slate-400 text-xs py-8">' + (D.companies.length ? L('Nothing matches the search.', 'সার্চে কিছু মেলেনি।') : L('No company yet. Press “Add Company”.', 'এখনো কোনো কোম্পানি নেই। “কোম্পানি যোগ করুন” চাপুন।')) + '</div>'
      : S.vm === 'list' ? '<div class="' + CARD + ' rounded-xl p-2 shadow-xs">' + companyTable(list, true) + '</div>'
        : '<div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">' + list.map(companyCard).join('') + '</div>';
    if (!searching) return cos;
    var found = D.entries.filter(function (e) { return inPeriod(e) && hit(enText(e), S.q); }).sort(order).reverse();
    return cos + (found.length ? '<div class="mt-3">' + panel('<span>' + L('Matching entries', 'সার্চে পাওয়া এন্ট্রি') + '</span><span class="' + PILL + '">' + found.length + '</span>', entryTable(found.slice(0, 100), false)) + '</div>' : '');
  }
  function purchaseView() {
    return '<div class="space-y-2"><div class="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 ' + CARD + ' rounded-xl px-3 py-1.5 shadow-xs"><div class="flex items-center flex-wrap gap-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-sm font-bold text-slate-800 dark:text-slate-100">' + L('PURCHASE — COMPANIES', 'পারচেস — কোম্পানি') + '</h2><span class="' + PILL + '">' + D.companies.length + '</span><span class="' + PILL + '">' + esc(periodLabel()) + '</span></div><div class="flex items-center flex-wrap gap-1.5"><select data-f="sort" title="' + L('Sort', 'সাজান') + '" class="p-1.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs font-semibold cursor-pointer">' +
      [['name', 'Sort: A → Z', 'সাজান: A → Z'], ['za', 'Sort: Z → A', 'সাজান: Z → A'], ['due', 'Sort: Most due', 'সাজান: বেশি বাকি']].map(function (o) { return '<option value="' + o[0] + '"' + (S.sort === o[0] ? ' selected' : '') + '>' + L(o[1], o[2]) + '</option>'; }).join('') +
      '</select><button type="button" data-a="csvcos" class="' + BTN_S + '">' + ic('down') + '<span>CSV</span></button><button type="button" data-a="printcos" class="' + BTN_S + '">' + ic('print') + '<span>Print</span></button><button type="button" data-a="addco" class="' + BTN_P + '">' + ic('plus') + '<span>' + L('Add Company', 'কোম্পানি যোগ করুন') + '</span></button></div></div><div id="cobody">' + purchaseBody() + '</div></div>';
  }
  /** কার্ডের কোণে / লিস্টের শেষে তিন ডট — শুধু ওই কোম্পানির ম্যানেজ */
  var dots = function (id) { return '<button type="button" data-a="comenu" data-id="' + id + '" title="' + L('Manage', 'ম্যানেজ') + '" aria-label="Manage" class="pp-dots shrink-0">' + ic('more', 'w-4 h-4') + '</button>'; };
  function companyMenu(id) {
    var c = company(id); if (!c) return;
    var k = D.entries.filter(function (e) { return e.company_id === id; }).length;
    var row = function (act, icn, label, cls) { return '<button type="button" ' + (act === 'delco' ? 'data-scsdel ' : '') + 'data-a="' + act + '" data-id="' + id + '" class="w-full flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-pink-400 hover:bg-pink-50 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer ' + (cls || '') + '">' + ic(icn, 'w-4 h-4') + '<span>' + label + '</span></button>'; };
    modal(L('Manage', 'ম্যানেজ') + ' — ' + esc(c.name), '<p class="text-[11px] text-slate-500 -mt-2 mb-2">' + k + ' ' + L('entries', 'টি এন্ট্রি') + '</p><div class="space-y-2">' + row('editco', 'edit', L('Edit company', 'কোম্পানি সংশোধন')) + row('delco', 'trash', L('Delete company', 'কোম্পানি ডিলিট'), 'text-rose-600') + '</div>');
  }
  /* ---------- এক কোম্পানির ক্রয় হিসাব ---------- */
  var COLS = ['SL', 'PURCHASE DATE', 'PRODUCT NAME', 'QTY', 'RATE', 'VAT / TAX', 'AMOUNT', 'DATE TOTAL', 'PAYMENT', 'RETURN PRODUCT', 'DUE', 'ADVANCED PAYMENT', 'PAYMENT DATE', 'PAYMENT DETAILS', 'REMARK'];
  /** একই তারিখের এন্ট্রি এক সারিতে; একই ঘর দু'বার লাগলে (বা অন্য প্রোডাক্টের ফেরত) একই তারিখের পরের সারিতে */
  function mergedLedger(cid) {
    var byDate = {}, out = [];
    var key = function (e) { return String(e.product_name || '').trim().toLowerCase(); };
    ledger(cid).forEach(function (x) {
      var e = x.e, d = String(e.purchase_date), b = hasBuy(e), p = hasPay(e), r = hasRet(e), list = byDate[d] || (byDate[d] = []);
      var row = list.filter(function (c) {
        if ((b && c.buy) || (p && c.pay) || (r && c.ret)) return false;
        if (r && c.buy && key(c.buy) !== key(e)) return false;
        return !(b && c.ret && key(c.ret) !== key(e));
      })[0];
      if (!row) { row = { d: d, recs: [] }; list.push(row); out.push(row); }
      if (b) row.buy = e; if (p) row.pay = e; if (r) row.ret = e;
      row.recs.push(e);
    });
    out.sort(function (a, b) { return a.d.localeCompare(b.d); });
    /* একই তারিখের কয়েক সারিতে একটাই পেমেন্ট হলে সেটা ওই তারিখের শেষ সারিতে হিসাব হয় (পেমেন্টের ঘর মার্জ হয়ে দেখায়) */
    var cnt = {}, pc = {}, last = {};
    /* "পুরো দিনের" পেমেন্ট ধরা হয় শুধু যখন সেটা নিজের প্রোডাক্টের দামের চেয়ে বেশি (বা আলাদা পেমেন্ট এন্ট্রি); প্রোডাক্টের নিজের পেমেন্ট সেই সারিতেই থাকে */
    var dayPay = function (row) { var p = row.pay; return p && n(p.payment) > r2(n(p.amount) - n(p.return_amount)); };
    out.forEach(function (row) { cnt[row.d] = (cnt[row.d] || 0) + 1; if (row.pay) pc[row.d] = (pc[row.d] || 0) + 1; if (dayPay(row)) pc['~' + row.d] = 1; last[row.d] = row; });
    /* সেই দিনের পেমেন্ট উপর থেকে ক্রমে সারিগুলোর বাকি শোধ করে: পুরো টাকা দিলে প্রতিটা সারিতেই বাকি 0, আংশিক দিলে যেখানে টাকা ফুরায় সেখান থেকে বাকি; বেশি দিলে শেষ সারিতে অগ্রিম */
    var gpay = {};
    out.forEach(function (row) { if (cnt[row.d] > 1 && pc[row.d] === 1 && pc['~' + row.d]) row.recs.forEach(function (e) { gpay[row.d] = r2((gpay[row.d] || 0) + n(e.payment)); }); });
    var bal = 0, gross = 0;
    out.forEach(function (row, i) {
      var defer = cnt[row.d] > 1 && pc[row.d] === 1 && !!pc['~' + row.d];
      if (defer) {
        row.recs.forEach(function (e) { gross = r2(gross + n(e.amount) - n(e.return_amount)); });
        var P = gpay[row.d] || 0;
        bal = last[row.d] === row ? r2(gross - P) : r2(gross - Math.min(P, Math.max(gross, 0)));
        if (last[row.d] === row) gross = bal;
      } else {
        row.recs.forEach(function (e) { bal = r2(bal + n(e.amount) - n(e.return_amount) - n(e.payment)); });
        gross = bal;
      }
      row.sl = i + 1; row.bal = bal; row.mergePay = defer;
    });
    return out;
  }
  /** দেখানোর সারি: দিন / মাস / বছর বাছলে আগের জের আলাদা; সার্চ শুধু সারি লুকায়, ব্যালেন্স বদলায় না */
  function ledgerRows(cid) {
    var all = mergedLedger(cid), open = 0, start = perStart();
    if (start) all.forEach(function (x) { if (x.d < start) open = x.bal; });
    var rows = all.filter(function (x) { return inPeriod(x.recs[0]); });
    var shown = !words(S.lq).length ? rows : rows.filter(function (x) { return x.recs.some(function (e) { return hit(enText(e), S.lq); }); });
    var closing = rows.length ? rows[rows.length - 1].bal : start ? open : 0;
    var recs = shown.reduce(function (a, x) { return a.concat(x.recs); }, []);
    return { rows: shown, open: open, closing: closing, T: sum(recs) };
  }
  var remarkOf = function (row) { return row.recs.map(function (e) { return String(e.remark || '').trim(); }).filter(function (v, i, a) { return v && a.indexOf(v) === i; }).join(' · '); };
  function ledgerTable(cid) {
    var R = ledgerRows(cid), T = R.T, cols = COLS.length;
    var head = thRow(COLS.map(function (c, i) { return [c, i === 2 || i === 13 || i === 14 ? 'text-left' : i === 10 ? 'text-rose-300' : i === 11 ? 'text-purple-200' : '']; }));
    var opening = R.open ? '<tr class="bg-amber-50 dark:bg-amber-950/20 font-bold"><td class="' + TD + '" colspan="10">' + L('Previous balance', 'আগের জের') + '</td><td class="' + TDN + ' text-rose-600">' + fmt(dueOf(R.open)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + fmt(advOf(R.open)) + '</td><td class="' + TD + '" colspan="' + (cols - 12) + '"></td></tr>' : '';
    var count = {}, seen = {}, pays = {}, pseen = {};
    var dtot = {};
    R.rows.forEach(function (x) { count[x.d] = (count[x.d] || 0) + 1; if (x.pay) pays[x.d] = (pays[x.d] || 0) + 1; if (x.buy) dtot[x.d] = r2((dtot[x.d] || 0) + n(x.buy.amount)); });
    var rows = R.rows.map(function (x) {
      var b = x.buy || {}, p = x.pay || {}, r = x.ret || {};
      var date = seen[x.d] ? '' : '<td rowspan="' + count[x.d] + '" class="' + TD + ' text-center font-bold">' + dmy(x.d) + '</td>'; seen[x.d] = 1;
      /* একই তারিখে একটাই পেমেন্ট হলে পেমেন্টের তারিখ ও বিবরণ পুরো তারিখের সারিগুলো জুড়ে এক ঘরে (মার্জ) */
      var balCells = '<td class="' + TDN + ' text-rose-600 font-bold">' + fmt(dueOf(x.bal)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + blank0(advOf(x.bal)) + '</td>';
      var payCells, payAmt, first = !pseen[x.d];
      if (x.mergePay && count[x.d] > 1 && pays[x.d] === 1) {
        var gp = R.rows.filter(function (y) { return y.d === x.d && y.pay; })[0].pay, rs = '<td rowspan="' + count[x.d] + '" class="' + TD;
        payAmt = first ? '<td rowspan="' + count[x.d] + '" class="' + TDN + ' text-emerald-700 dark:text-emerald-400 align-middle">' + blank0(gp.payment) + '</td>' : '';
        payCells = first ? rs + ' text-center">' + dmy(gp.payment_date) + '</td>' + rs + ' w">' + esc(gp.payment_details) + '</td>' : ''; pseen[x.d] = 1;
      } else {
        /* বাকি থাকা প্রোডাক্টের সারিতে "পেমেন্ট" বাটন — চাপলে ওই প্রোডাক্টের দাম বসানো পেমেন্ট ফর্ম */
        var payBtn = x.buy && !x.pay && dueOf(x.bal) > 0 ? '<button type="button" data-a="payrow" data-id="' + esc(x.buy.id) + '" class="no-print pp-paybtn" title="' + L('Pay this product', 'এই প্রোডাক্টের পেমেন্ট') + '">' + L('Pay', 'পেমেন্ট') + '</button>' : '';
        payAmt = '<td class="' + TDN + ' text-emerald-700 dark:text-emerald-400">' + (blank0(p.payment) || payBtn) + '</td>';
        payCells = '<td class="' + TD + ' text-center">' + dmy(p.payment_date) + '</td><td class="' + TD + ' w">' + esc(p.payment_details) + '</td>';
      }
      return '<tr class="hover:bg-pink-50 dark:hover:bg-slate-800"><td class="' + TD + ' text-center whitespace-nowrap">' + eyeBtn(x.recs) + x.sl + '</td>' + date + '<td class="' + TD + ' w font-bold">' + nameCell(x.buy, x.ret) + '</td><td class="' + TDN + '">' + blank0(b.qty) + '</td><td class="' + TDN + '">' + blank0(b.rate) + '</td><td class="' + TDN + '">' + blank0(b.vat) + '</td><td class="' + TDN + '">' + blank0(b.amount) + '</td>' + (date ? '<td rowspan="' + count[x.d] + '" class="' + TDN + ' font-black text-blue-700 dark:text-blue-400 align-middle">' + blank0(dtot[x.d]) + '</td>' : '') + payAmt + '<td class="' + TDN + '">' + blank0(r.return_amount) + (n(r.return_qty) ? '<span class="pp-sub">' + L('Qty ', 'পরিমাণ ') + fmt(r.return_qty) + '</span>' : '') + '</td>' + balCells + payCells + '<td class="' + TD + ' w">' + esc(remarkOf(x)) + '</td></tr>';
    }).join('');
    var foot = '<td colspan="3" class="' + TD + ' text-right uppercase tracking-wider">Grand Total =</td><td class="' + TDN + '">' + fmt(T.qty) + '</td><td class="' + TD + '"></td><td class="' + TDN + '">' + fmt(T.vat) + '</td><td class="' + TDN + '">' + fmt(T.amount) + '</td><td class="' + TDN + ' text-blue-700 dark:text-blue-400">' + fmt(T.amount) + '</td><td class="' + TDN + '">' + fmt(T.payment) + '</td><td class="' + TDN + '">' + fmt(T.ret) + '</td><td class="' + TDN + ' text-rose-600">' + fmt(dueOf(R.closing)) + '</td><td class="' + TDN + ' text-purple-700 dark:text-purple-400">' + fmt(advOf(R.closing)) + '</td><td class="' + TD + '" colspan="' + (cols - 12) + '"></td>';
    var under = wordsBox([[L('Total Purchase', 'মোট ক্রয়'), T.amount], [L('Total Payment', 'মোট পেমেন্ট'), T.payment], [L('Total Return', 'মোট ফেরত'), T.ret], [L('Due', 'বাকি'), dueOf(R.closing)], [L('Advanced Payment', 'অগ্রিম'), advOf(R.closing)]]);
    return table(head, opening + rows || '', foot, cols, 'pp-led', under);
  }

  /* ---------- এন্ট্রি হিস্ট্রি (শুধু এই কোম্পানির): এডিট, ডিলিট, মার্ক করে ডিলিট, অ্যাক্টিভিটি লগ ---------- */
  var hhDays = function () { var h = S.hh; return h.per === 'day' ? h.day : h.per === 'month' ? h.month : ''; };
  function hhList() {
    var h = S.hh, pre = hhDays();
    var list = D.entries.filter(function (e) {
      if (e.company_id !== S.cid || String(e.purchase_date).indexOf(pre) !== 0) return false;
      return h.type === 'all' || (h.type === 'purchase' && hasBuy(e)) || (h.type === 'payment' && hasPay(e)) || (h.type === 'return' && hasRet(e));
    }).sort(order);
    return h.sort === 'old' ? list : list.reverse();
  }
  /* ---------- চোখ: যেকোনো সারির পুরো এন্ট্রি দেখা ও সেখান থেকে সরাসরি এডিট ---------- */
  function eyeBtn(recs) {
    var ids = (recs || []).map(function (e) { return e && e.id; }).filter(Boolean);
    return ids.length ? '<button type="button" data-a="viewen" data-v="' + esc(ids.join(',')) + '" title="' + L('View / edit this entry', 'এন্ট্রিটা দেখুন / এডিট') + '" aria-label="View" class="no-print pp-eye">' + ic('eye', 'w-3 h-3') + '</button>' : '';
  }
  function viewEntries(ids) {
    var list = D.entries.filter(function (e) { return ids.indexOf(String(e.id)) >= 0; }).sort(order); if (!list.length) return;
    var c = company(list[0].company_id) || {};
    var line = function (k, v, cls) { return v === '' || v == null ? '' : '<div class="pp-vk">' + k + '</div><div class="pp-vv ' + (cls || '') + '">' + v + '</div>'; };
    var nz = function (v) { return n(v) ? fmt(v) : ''; };
    var body = list.map(function (e) {
      var tags = [hasBuy(e) ? 'purchase' : '', hasPay(e) ? 'payment' : '', hasRet(e) ? 'return' : ''].filter(Boolean).map(function (t) { return '<span class="text-[10px] px-1.5 py-0.5 rounded-full font-bold border ' + KIND[t][2] + '">' + L(KIND[t][0], KIND[t][1]) + '</span>'; }).join(' ');
      return '<div class="pp-view"><div class="flex items-center gap-2 mb-2">' + tags + '<button type="button" data-a="editen" data-id="' + esc(e.id) + '" class="ml-auto ' + BTN_P + '">' + ic('edit') + '<span>' + L('Edit', 'এডিট') + '</span></button></div><div class="pp-vg">' +
        line(L('Company', 'কোম্পানি'), esc(c.name || '')) + line(L('Purchase date', 'ক্রয়ের তারিখ'), dmy(e.purchase_date)) + line(L('Product', 'প্রোডাক্ট'), esc(e.product_name || ''), 'font-bold') +
        line(L('Qty', 'পরিমাণ'), nz(e.qty)) + line(L('Rate', 'দর'), nz(e.rate)) + line(L('VAT / Tax', 'ভ্যাট / ট্যাক্স'), nz(e.vat)) + line(L('Amount', 'টাকা'), nz(e.amount), 'font-bold') +
        line(L('Payment', 'পেমেন্ট'), nz(e.payment), 'font-bold text-emerald-700') + line(L('Payment date', 'পেমেন্টের তারিখ'), n(e.payment) || e.payment_date ? dmy(e.payment_date) : '') + line(L('Payment method / details', 'পেমেন্ট মেথড / বিবরণ'), esc(e.payment_details || '')) +
        line(L('Return qty', 'ফেরত পরিমাণ'), nz(e.return_qty)) + line(L('Return amount', 'ফেরতের টাকা'), nz(e.return_amount), 'text-orange-600') + line(L('Remark', 'মন্তব্য'), esc(e.remark || '')) + '</div></div>';
    }).join('');
    S.histOpen = false;
    modal(L('Entry', 'এন্ট্রি') + (list.length > 1 ? ' (' + list.length + ')' : ''), body, true);
  }
  function openHist() {
    var es = D.entries.filter(function (e) { return e.company_id === S.cid; }).sort(order);
    var day = S.lastDay && es.some(function (e) { return e.purchase_date === S.lastDay; }) ? S.lastDay : es.length ? es[es.length - 1].purchase_date : today();
    S.hh = { per: 'day', day: day, month: day.slice(0, 7), type: 'all', sort: 'new', tab: 'list' }; S.marks = {};
    histModal();
  }
  var recLine = function (e) {
    var a = [];
    if (e.product_name) a.push('<b>' + esc(e.product_name) + '</b>');
    if (n(e.qty)) a.push(fmt(e.qty) + ' × ' + fmt(e.rate));
    if (n(e.return_qty)) a.push(L('Return qty ', 'ফেরত পরিমাণ ') + fmt(e.return_qty));
    if (e.payment_details) a.push(esc(e.payment_details));
    if (e.remark) a.push(esc(e.remark));
    return a.join(' · ');
  };
  var recMoney = function (e) {
    var a = [];
    if (n(e.amount)) a.push(fmt(e.amount));
    if (n(e.payment)) a.push('<span class="text-emerald-700 dark:text-emerald-400">' + L('Paid ', 'দেওয়া ') + fmt(e.payment) + '</span>');
    if (n(e.return_amount)) a.push('<span class="text-orange-600">' + L('Return ', 'ফেরত ') + fmt(e.return_amount) + '</span>');
    return a.join('<br>');
  };
  function histModal() {
    var c = company(S.cid), h = S.hh; if (!c || !h) return;
    var keep = S.histOpen && $('modal').firstChild ? $('modal').firstChild.firstChild.scrollTop : 0;
    var seg = function (a, cur, list) { return '<div class="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">' + list.map(function (x) { return '<button type="button" data-a="' + a + '" data-v="' + x[0] + '" class="px-2 py-0.5 rounded-md text-[11px] font-bold cursor-pointer ' + (cur === x[0] ? 'bg-pink-600 text-white' : 'text-slate-600 dark:text-slate-300') + '">' + x[1] + '</button>'; }).join('') + '</div>'; };
    var top = '<div class="flex items-center flex-wrap gap-2 mb-2">' + seg('hhtab', h.tab, [['list', L('Entries', 'এন্ট্রি')], ['log', L('Activity Log', 'অ্যাক্টিভিটি লগ')]]) +
      '<div class="ml-auto flex items-center gap-1.5"><button type="button" data-a="csvled" class="' + BTN_S + '">' + ic('down') + '<span>CSV</span></button><button type="button" data-a="printled" class="' + BTN_S + '">' + ic('print') + '<span>Print</span></button></div></div>';
    var body;
    if (h.tab === 'log') body = '<div id="pp-log" class="text-xs text-slate-400 py-4">' + L('Loading…', 'লোড হচ্ছে…') + '</div>';
    else {
      var stepB = function (v, icn) { return '<button type="button" data-a="hhstep" data-v="' + v + '" class="p-1 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">' + ic(icn) + '</button>'; };
      var box = 'p-1 border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-xs';
      var pick = h.per === 'life' ? '' : '<div class="flex items-center gap-1">' + stepB(-1, 'cl') + (h.per === 'day' ? '<input type="date" data-f="hhday" value="' + h.day + '" class="' + box + '">' : '<input type="month" data-f="hhmonth" value="' + h.month + '" class="' + box + '">') + stepB(1, 'cr') + '</div>';
      var types = [['all', L('All types', 'সব ধরন')], ['purchase', L('Purchase', 'ক্রয়')], ['payment', L('Payment', 'পেমেন্ট')], ['return', L('Return', 'ফেরত')]].map(function (x) { return '<option value="' + x[0] + '"' + (h.type === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('');
      var list = hhList(), k = marked(list).length, allOn = list.length && list.every(function (e) { return S.marks[e.id]; });
      var rows = list.map(function (e, i) {
        var tags = [hasBuy(e) ? 'purchase' : '', hasPay(e) ? 'payment' : '', hasRet(e) ? 'return' : ''].filter(Boolean).map(function (t) { return '<span class="text-[10px] px-1.5 py-0.5 rounded-full font-bold border ' + KIND[t][2] + '">' + L(KIND[t][0], KIND[t][1]) + '</span>'; }).join(' ');
        return '<tr class="' + (S.marks[e.id] ? 'bg-rose-50 dark:bg-rose-950/30' : '') + '"><td class="' + TD + ' text-center"><input type="checkbox" data-f="hhmark" data-id="' + e.id + '"' + (S.marks[e.id] ? ' checked' : '') + ' class="w-4 h-4 cursor-pointer accent-rose-600"></td><td class="' + TD + ' text-center whitespace-nowrap">' + eyeBtn([e]) + (i + 1) + '</td><td class="' + TD + ' whitespace-nowrap">' + dmy(e.purchase_date) + '</td><td class="' + TD + ' text-center">' + tags + '</td>' +
          /* সব ঘর আলাদা কলামে: প্রোডাক্ট থেকে মন্তব্য পর্যন্ত */
          '<td class="' + TD + ' font-bold whitespace-nowrap">' + esc(e.product_name || '') + '</td><td class="' + TDN + '">' + blank0(e.qty) + '</td><td class="' + TDN + '">' + blank0(e.rate) + '</td><td class="' + TDN + '">' + blank0(e.vat) + '</td><td class="' + TDN + ' font-bold">' + blank0(e.amount) + '</td>' +
          '<td class="' + TDN + ' font-bold text-emerald-700 dark:text-emerald-400">' + blank0(e.payment) + '</td><td class="' + TD + ' whitespace-nowrap">' + (n(e.payment) || e.payment_date ? dmy(e.payment_date) : '') + '</td><td class="' + TD + '">' + esc(e.payment_details || '') + '</td>' +
          '<td class="' + TDN + '">' + blank0(e.return_qty) + '</td><td class="' + TDN + ' text-orange-600">' + blank0(e.return_amount) + '</td><td class="' + TD + '">' + esc(e.remark || '') + '</td><td class="' + TD + ' text-center whitespace-nowrap"><button type="button" data-a="editen" data-id="' + e.id + '" title="' + L('Edit', 'সংশোধন') + '" class="p-1 rounded-lg text-amber-700 hover:bg-amber-100 cursor-pointer">' + ic('edit') + '</button><button type="button" data-scsdel data-a="delen" data-id="' + e.id + '" title="' + L('Delete', 'ডিলিট') + '" class="p-1 rounded-lg text-rose-600 hover:bg-rose-100 cursor-pointer">' + ic('trash') + '</button></td></tr>';
      }).join('');
      body = '<div class="flex items-center flex-wrap gap-2 mb-2">' + seg('hhper', h.per, [['day', L('Day', 'দিন')], ['month', L('Month', 'মাস')], ['life', L('Lifetime', 'লাইফটাইম')]]) + pick + '<select data-f="hhsort" class="' + box + ' ml-auto">' + [['new', L('Newest first', 'নতুন আগে')], ['old', L('Oldest first', 'পুরনো আগে')]].map(function (x) { return '<option value="' + x[0] + '"' + ((h.sort || 'new') === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select><select data-f="hhtype" class="' + box + '">' + types + '</select></div>' +
        '<div class="flex items-center justify-between gap-2 mb-2"><span class="text-[11px] text-slate-500">' + list.length + ' ' + L('entries', 'টি এন্ট্রি') + '</span><button type="button" data-scsdel data-a="hhdel" ' + (k ? '' : 'disabled') + ' class="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50">' + ic('trash') + '<span>' + L('Delete marked', 'মার্ক করা ডিলিট') + ' (' + k + ')</span></button></div>' +
        table(thRow([['<input type="checkbox" data-f="hhall"' + (allOn ? ' checked' : '') + ' class="w-4 h-4 cursor-pointer accent-rose-600">', 'w-8'], ['SL', 'w-8'], [L('Purchase Date', 'ক্রয়ের তারিখ'), 'text-left'], [L('Type', 'ধরন')], [L('Product', 'প্রোডাক্ট'), 'text-left'], [L('Qty', 'পরিমাণ'), 'text-right'], [L('Rate', 'দর'), 'text-right'], [L('VAT / Tax', 'ভ্যাট / ট্যাক্স'), 'text-right'], [L('Amount', 'টাকা'), 'text-right'], [L('Payment', 'পেমেন্ট'), 'text-right'], [L('Payment Date', 'পেমেন্টের তারিখ'), 'text-left'], [L('Payment Method / Details', 'পেমেন্ট মেথড / বিবরণ'), 'text-left'], [L('Return Qty', 'ফেরত পরিমাণ'), 'text-right'], [L('Return Amount', 'ফেরতের টাকা'), 'text-right'], [L('Remark', 'মন্তব্য'), 'text-left'], [L('Edit / Delete', 'এডিট / ডিলিট')]]), rows, '', 16);
    }
    modal(L('Entry History', 'এন্ট্রি হিস্ট্রি') + ' — ' + esc(c.name), '<p class="text-[10px] text-slate-500 -mt-2 mb-2">' + L('Only this company’s entries.', 'শুধু এই কোম্পানির এন্ট্রি।') + '</p>' + top + body, 'full');
    S.histOpen = true;
    if (keep) $('modal').firstChild.firstChild.scrollTop = keep;
    if (h.tab === 'log') loadLog();
  }
  function loadLog() {
    var cid = S.cid;
    SCS.q(sb.from('audit_log').select('*').eq('app_key', APP).or('new_data->>company_id.eq.' + cid + ',old_data->>company_id.eq.' + cid).order('id', { ascending: false }).limit(100)).then(function (list) {
      var box = $('pp-log'); if (!box || cid !== S.cid) return;
      var rows = (list || []).map(function (x) {
        var o = x.new_data || x.old_data || {};
        var act = x.action === 'Add' ? [L('Added', 'যোগ'), 'text-emerald-700'] : x.action === 'Delete' ? [L('Deleted', 'ডিলিট'), 'text-rose-600'] : x.action === 'Restore' ? [L('Restored', 'ফেরানো'), 'text-sky-700'] : [L('Edited', 'এডিট'), 'text-amber-700'];
        var admin = SCS.role === 'admin', btn = '';
        var rb = function (a, id, label) { return '<button type="button" data-a="' + a + '" data-id="' + id + '" class="' + BTN_S + '">' + label + '</button>'; };
        if (admin && x.action !== 'Restore') {
          if (!x.undone_at) btn = rb('lundo', x.id, x.action === 'Delete' ? '♻️ ' + L('Restore', 'ফেরত আনুন') : '↩ ' + L('Undo', 'আনডু'));
          else if (x.action === 'Delete' || x.redo_data) btn = rb('lredo', x.id, '↪ ' + L('Redo', 'রিডু'));
        }
        return '<tr><td class="' + TD + ' whitespace-nowrap">' + esc(SCS.fmt(x.at, 'd MMM yyyy, HH:mm')) + '</td><td class="' + TD + ' text-center font-bold ' + act[1] + '">' + act[0] + '</td><td class="' + TD + '">' + dmy(o.purchase_date) + ' · ' + recLine(o) + '</td><td class="' + TDN + '">' + recMoney(o) + '</td><td class="' + TD + '">' + esc(x.actor_name || x.actor_email || '') + '</td><td class="' + TD + ' text-center whitespace-nowrap">' + btn + '</td></tr>';
      }).join('');
      box.className = '';
      box.innerHTML = table(thRow([[L('When', 'কখন'), 'text-left'], [L('Action', 'কাজ')], [L('Entry', 'এন্ট্রি'), 'text-left'], [L('Amount', 'টাকা'), 'text-right'], [L('By', 'কে'), 'text-left'], [L('Restore', 'ফেরানো')]]), rows, '', 6);
    }).catch(function (e) { var box = $('pp-log'); if (box) box.textContent = '⚠️ ' + SCS.err(e); });
  }
  function hhDelete() {
    var ids = marked(hhList()).map(function (e) { return e.id; });
    if (!ids.length) return;
    guarded(L('Delete ' + ids.length + ' marked entries?', 'মার্ক করা ' + ids.length + 'টি এন্ট্রি ডিলিট করবেন?'), L('You can restore it from the Activity Log.', 'অ্যাক্টিভিটি লগ থেকে ফেরত আনা যাবে।'), function () {
      var step = function (i) { return i >= ids.length ? Promise.resolve() : SCS.q(sb.from(TE).delete().in('id', ids.slice(i, i + 100))).then(function () { return step(i + 100); }); };
      return step(0).then(function () { S.marks = {}; });
    }, true);
  }
  function companyView() {
    var c = company(S.cid);
    if (!c) { S.view = 'purchase'; return purchaseView(); }
    var es = D.entries.filter(function (e) { return e.company_id === c.id; }), s = sum(es.filter(inPeriod)), b = balanceOf(c.id);
    var mini = function (label, val, color) { return '<div class="rounded-2xl px-3 py-2 ' + CARD + ' shadow-xs"><div class="text-[11px] font-bold uppercase text-slate-500">' + label + '</div><div class="text-base sm:text-lg font-black ' + color + '">' + val + '</div></div>'; };
    return '<div class="space-y-2"><div class="no-print flex items-center flex-wrap gap-2 px-3 py-2 rounded-xl ' + CARD + ' shadow-xs"><button type="button" data-a="nav" data-v="purchase" class="flex items-center gap-1 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-pink-600 cursor-pointer">' + ic('cl') + L('All companies', 'সব কোম্পানি') + '</button><span class="text-slate-400">/</span><span class="flex items-center gap-1.5 text-sm font-black">' + ic('build', 'w-4 h-4 text-amber-600') + esc(c.name) + '</span><span class="text-[11px] text-slate-500">' + esc([c.address, c.contact_person, c.mobile].filter(Boolean).join(' · ')) + '</span>' +
      '<div class="flex items-center flex-wrap gap-1.5 ml-auto"><button type="button" data-a="addE" class="' + BTN_P + '">' + ic('plus') + '<span>' + L('Add Entry', 'অ্যাড এন্ট্রি') + '</span></button><button type="button" data-a="hist" class="' + BTN_S + '">' + ic('history') + '<span>' + L('Entry History', 'এন্ট্রি হিস্ট্রি') + '</span></button></div></div>' +
      '<div class="grid grid-cols-2 md:grid-cols-5 gap-2">' + mini(L('Purchase', 'ক্রয়'), money(s.amount), 'text-blue-600') + mini(L('Payment', 'পেমেন্ট'), money(s.payment), 'text-emerald-600') + mini(L('Return', 'ফেরত'), money(s.ret), 'text-orange-600') + mini(L('Due now', 'এখন বাকি'), money(dueOf(b)), 'text-rose-600') + mini(L('Advanced payment', 'অগ্রিম'), money(advOf(b)), 'text-purple-700') + '</div>' +
      '<div class="' + CARD + ' rounded-xl p-2 shadow-xs"><div class="flex items-center flex-wrap gap-2 mb-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-sm font-bold">' + L('PURCHASE DETAILS', 'ক্রয়ের বিবরণ') + '</h2><span class="' + PILL + '">' + esc(periodLabel()) + '</span><input data-f="lq" data-scs-lib="no" value="' + esc(S.lq) + '" placeholder="' + L('Search…', 'সার্চ…') + '" class="no-print ml-auto px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg bg-slate-50 dark:bg-slate-800 text-[11px]"></div><div id="ledbody">' + ledgerTable(c.id) + '</div></div>' +
      panel(pTitle(L('Product-wise summary', 'প্রোডাক্ট-ভিত্তিক সারাংশ')), productTable(es.filter(inPeriod))) + '</div>';
  }

  /* ---------- সব এন্ট্রি: ফিল্টার, সার্চ, মার্ক করে ডিলিট ---------- */
  function entryTable(list, marking) {
    var T = sum(list);
    var allOn = list.length && list.every(function (e) { return S.marks[e.id]; });
    var heads = (marking ? [['<input type="checkbox" data-f="markall"' + (allOn ? ' checked' : '') + ' class="w-4 h-4 cursor-pointer accent-rose-600">', 'w-8']] : []).concat([['SL', 'w-10'], [L('Date', 'তারিখ')], [L('Company', 'কোম্পানি'), 'text-left'], [L('Product', 'প্রোডাক্ট'), 'text-left'], [L('Qty', 'পরিমাণ'), 'text-right'], [L('Rate', 'দর'), 'text-right'], [L('Amount', 'টাকা'), 'text-right'], [L('Payment', 'পেমেন্ট'), 'text-right'], [L('Return', 'ফেরত'), 'text-right'], [L('Details / Remark', 'বিবরণ / মন্তব্য'), 'text-left']]);
    var rows = list.map(function (e, i) {
      var c = company(e.company_id) || {};
      return '<tr class="' + (marking && S.marks[e.id] ? 'bg-rose-50 dark:bg-rose-950/30' : 'hover:bg-pink-50 dark:hover:bg-slate-800') + '">' + (marking ? '<td class="' + TD + ' text-center"><input type="checkbox" data-f="mark" data-id="' + e.id + '"' + (S.marks[e.id] ? ' checked' : '') + ' class="w-4 h-4 cursor-pointer accent-rose-600"></td>' : '') +
        '<td class="' + TD + ' text-center whitespace-nowrap">' + eyeBtn([e]) + (i + 1) + '</td><td class="' + TD + ' text-center">' + dmy(e.purchase_date) + '</td><td class="' + TD + ' w"><button type="button" data-a="openco" data-id="' + e.company_id + '" class="font-bold text-pink-700 dark:text-pink-300 cursor-pointer text-left">' + esc(c.name) + '</button></td><td class="' + TD + ' w font-bold">' + nameCell(hasBuy(e) ? e : null, hasRet(e) ? e : null) + '</td><td class="' + TDN + '">' + blank0(e.qty) + '</td><td class="' + TDN + '">' + blank0(e.rate) + '</td><td class="' + TDN + '">' + blank0(e.amount) + '</td><td class="' + TDN + ' text-emerald-700 dark:text-emerald-400">' + blank0(e.payment) + '</td><td class="' + TDN + '">' + blank0(e.return_amount) + (n(e.return_qty) ? '<span class="pp-sub">' + L('Qty ', 'পরিমাণ ') + fmt(e.return_qty) + '</span>' : '') + '</td><td class="' + TD + ' w">' + esc([e.payment_details, e.remark].filter(Boolean).join(' · ')) + '</td></tr>';
    }).join('');
    var foot = list.length ? '<td colspan="' + (marking ? 5 : 4) + '" class="' + TD + ' text-right uppercase tracking-wider">Total =</td><td class="' + TDN + '">' + fmt(T.qty) + '</td><td class="' + TD + '"></td><td class="' + TDN + '">' + fmt(T.amount) + '</td><td class="' + TDN + '">' + fmt(T.payment) + '</td><td class="' + TDN + '">' + fmt(T.ret) + '</td><td class="' + TD + '"></td>' : '';
    return table(thRow(heads), rows, foot, heads.length, 'pp-led', list.length ? wordsBox([[L('Total Purchase', 'মোট ক্রয়'), T.amount], [L('Total Payment', 'মোট পেমেন্ট'), T.payment], [L('Total Return', 'মোট ফেরত'), T.ret]]) : '');
  }
  function historyList() {
    return D.entries.filter(function (e) {
      if (!inPeriod(e)) return false;
      if (S.hco && e.company_id !== S.hco) return false;
      if (S.hprod && String(e.product_name || '').trim().toLowerCase() !== S.hprod.toLowerCase()) return false;
      if (S.htype === 'return' && !(n(e.return_amount) || n(e.return_qty))) return false;
      if (S.htype === 'payment' && !n(e.payment)) return false;
      if (S.htype === 'purchase' && !hasBuy(e)) return false;
      return !words(S.hq).length || hit(enText(e), S.hq);
    }).sort(order).reverse();
  }
  var marked = function (list) { return list.filter(function (e) { return S.marks[e.id]; }); };
  function historyBody() {
    var list = historyList(), k = marked(list).length;
    return '<div class="flex items-center justify-between flex-wrap gap-2 mb-2"><span class="text-[11px] text-slate-500">' + list.length + ' ' + L('entries (newest first)', 'টি এন্ট্রি (নতুন আগে)') + '</span><button type="button" data-scsdel data-a="delmarked" ' + (k ? '' : 'disabled') + ' class="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50">' + ic('trash') + '<span>' + L('Delete marked', 'মার্ক করা ডিলিট') + ' (' + k + ')</span></button></div>' +
      entryTable(list.slice(0, S.hmax), true) + (list.length > S.hmax ? '<div class="text-center mt-2"><button type="button" data-a="more" class="' + BTN_S + '" style="display:inline-flex">' + L('Show more', 'আরও দেখান') + ' (' + (list.length - S.hmax) + ')</button></div>' : '');
  }
  function historyView() {
    var sel = 'p-1.5 border border-slate-200 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-xs font-semibold cursor-pointer pp-sel';
    var opt = function (v, label, cur) { return '<option value="' + esc(v) + '"' + (cur === v ? ' selected' : '') + '>' + esc(label) + '</option>'; };
    var cos = opt('', L('All companies', 'সব কোম্পানি'), S.hco) + D.companies.slice().sort(function (a, b) { return a.name.localeCompare(b.name); }).map(function (c) { return opt(c.id, c.name, S.hco); }).join('');
    var prs = opt('', L('All products', 'সব প্রোডাক্ট'), S.hprod) + products('').map(function (p) { return opt(p.name, p.name, S.hprod); }).join('');
    var types = [['all', L('All types', 'সব ধরন')], ['purchase', L('Purchase', 'ক্রয়')], ['payment', L('Payment', 'পেমেন্ট')], ['return', L('Return', 'ফেরত')]].map(function (x) { return opt(x[0], x[1], S.htype); }).join('');
    return '<div class="space-y-2"><div class="no-print ' + CARD + ' rounded-xl px-3 py-2 shadow-xs space-y-2"><div class="flex items-center flex-wrap gap-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-sm font-bold">' + L('PURCHASE SUMMARY', 'পারচেস সামারি') + '</h2><span class="' + PILL + '">' + esc(periodLabel()) + '</span><div class="ml-auto flex items-center gap-1.5"><button type="button" data-a="csvhis" class="' + BTN_S + '">' + ic('down') + '<span>CSV</span></button><button type="button" data-a="printhis" class="' + BTN_S + '">' + ic('print') + '<span>Print</span></button></div></div>' +
      '<div class="flex items-center flex-wrap gap-1.5"><select data-f="hco" class="' + sel + '">' + cos + '</select><select data-f="hprod" class="' + sel + '">' + prs + '</select><select data-f="htype" class="' + sel + '">' + types + '</select><button type="button" data-a="hclear" class="' + BTN_S + '">' + L('Clear filter', 'ফিল্টার মুছুন') + '</button></div>' +
      '<input type="search" data-f="hq" data-scs-lib="no" value="' + esc(S.hq) + '" placeholder="' + L('Search anything: company, product, date, amount, bank, remark…', 'যেকোনো কিছু সার্চ: কোম্পানি, প্রোডাক্ট, তারিখ, টাকা, ব্যাংক, মন্তব্য…') + '" class="' + INP + '"></div>' +
      '<div class="' + CARD + ' rounded-xl p-2 shadow-xs" id="hisbody">' + historyBody() + '</div></div>';
  }
  function csvHistory() {
    var lines = [['SL', 'Date', 'Company', 'Product', 'Qty', 'Rate', 'VAT / Tax', 'Amount', 'Payment', 'Return Qty', 'Return Amount', 'Payment Date', 'Payment Details', 'Remark']];
    historyList().forEach(function (e, i) { lines.push([i + 1, dmy(e.purchase_date), (company(e.company_id) || {}).name, e.product_name || 'Payment', n(e.qty), n(e.rate), n(e.vat), n(e.amount), n(e.payment), n(e.return_qty), n(e.return_amount), dmy(e.payment_date), e.payment_details, e.remark]); });
    download('SCS-Purchase entries ' + periodLabel(), lines);
  }
  function deleteMarked() {
    var ids = marked(historyList()).map(function (e) { return e.id; });
    if (!ids.length) return;
    guarded(L('Delete ' + ids.length + ' marked entries?', 'মার্ক করা ' + ids.length + 'টি এন্ট্রি ডিলিট করবেন?'), L('You can restore it from the Activity Log.', 'অ্যাক্টিভিটি লগ থেকে ফেরত আনা যাবে।'), function () {
      var step = function (i) { return i >= ids.length ? Promise.resolve() : SCS.q(sb.from(TE).delete().in('id', ids.slice(i, i + 100))).then(function () { return step(i + 100); }); };
      return step(0).then(function () { S.marks = {}; });
    });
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
    var lines = [COLS.slice(0, 9).concat(['RETURN QTY', 'RETURN AMOUNT'], COLS.slice(10))];
    if (R.open) lines.push(['', '', 'Previous balance', '', '', '', '', '', '', '', '', dueOf(R.open), advOf(R.open), '', '', '']);
    var dt = {}, dseen = {}; R.rows.forEach(function (x) { if (x.buy) dt[x.d] = r2((dt[x.d] || 0) + n(x.buy.amount)); });
    R.rows.forEach(function (x) { var b = x.buy || {}, p = x.pay || {}, r = x.ret || {}, dd = dseen[x.d] ? '' : n(dt[x.d]); dseen[x.d] = 1; lines.push([x.sl, dmy(x.d), x.buy ? b.product_name : x.ret ? r.product_name + ' (Return)' : 'Payment', n(b.qty), n(b.rate), n(b.vat), n(b.amount), dd, n(p.payment), n(r.return_qty), n(r.return_amount), dueOf(x.bal), advOf(x.bal), dmy(p.payment_date), p.payment_details || '', remarkOf(x)]); });
    lines.push(['', '', 'GRAND TOTAL', R.T.qty, '', R.T.vat, R.T.amount, R.T.amount, R.T.payment, R.T.retQty, R.T.ret, dueOf(R.closing), advOf(R.closing), '', '', '']);
    lines.push(['', '', 'In words (Total Purchase)', inWords(R.T.amount)]);
    lines.push(['', '', R.closing < 0 ? 'In words (Advanced)' : 'In words (Due)', inWords(Math.abs(R.closing))]);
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
    var a = document.activeElement, f = a && a.getAttribute && a.getAttribute('data-f'), pos = null;
    if (/^(q|lq|hq)$/.test(f || '')) pos = a.selectionStart;
    $('nav').innerHTML = nav();
    var body = $('body');
    hideTip();
    if (!D.ready) {
      body.innerHTML = '<div class="text-center text-slate-400 text-sm py-10">' + (loadError ? '⚠️ ' + esc(loadError) + '<div class="mt-3 flex justify-center"><button type="button" data-a="retry" class="' + BTN_P + '">' + L('Try again', 'আবার চেষ্টা করুন') + '</button></div>' : L('Loading…', 'লোড হচ্ছে…')) + '</div>';
      return;
    }
    body.innerHTML = S.view === 'purchase' ? purchaseView() : S.view === 'company' ? companyView() : S.view === 'history' ? historyView() : dashView();
    /* অন্য কারো পরিবর্তনে নতুন করে আঁকলেও সার্চ ঘরে লেখা চলতে থাকে */
    if (pos !== null) { var el = document.querySelector('[data-f="' + f + '"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } }
  }
  function go(view, cid) { S.view = view; S.cid = cid || ''; S.lq = ''; S.lastDay = ''; S.marks = {}; S.back = false; closeModal(); render(); window.scrollTo(0, 0); }

  /* ---------- গ্রাফে মাউস / আঙুল রাখলে সংখ্যা ---------- */
  function hideTip() { var t = $('pp-tip'); if (t) t.style.display = 'none'; }
  function tip(ev) {
    var el = ev.target.closest && ev.target.closest('[data-tip]');
    var t = $('pp-tip');
    if (!el) return hideTip();
    if (!t) { t = document.createElement('div'); t.id = 'pp-tip'; document.body.appendChild(t); }
    t.innerHTML = el.getAttribute('data-tip').split('|').map(function (x, i) { return i ? '<div>' + esc(x) + '</div>' : '<b>' + esc(x) + '</b>'; }).join('');
    t.style.display = 'block';
    t.style.left = Math.max(6, Math.min(ev.clientX + 12, window.innerWidth - t.offsetWidth - 8)) + 'px';
    t.style.top = Math.max(6, ev.clientY - t.offsetHeight - 10) + 'px';
  }

  /* ---------- ডিলিটের আগে: শুধু অ্যাপের Admin, পিন লাগে না — নিশ্চিতকরণ ---------- */
  function guarded(title, text, job, back) {
    back = back || S.histOpen;
    if (SCS.role !== 'admin') return alert(L('Only the app Admin can delete. Ask the Admin.', 'শুধু অ্যাপের Admin ডিলিট করতে পারেন। Admin কে বলুন।'));
    Promise.resolve().then(function () {
      return SCS.confirmBox(title, text, L('Yes, delete', 'হ্যাঁ, ডিলিট করুন'), true).then(function (yes) {
        if (!yes) return;
        return job().then(function () { SCS.toast(L('Deleted', 'ডিলিট হয়েছে')); closeModal(); return refresh().then(function () { if (back) histModal(); }); });
      });
    }).catch(function (e) { fail(e); refresh(); });
  }

  /* ---------- ইভেন্ট ---------- */
  function step(kind, by) {
    if (kind === 'day') { var d = new Date(S.day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + by); S.day = d.toISOString().slice(0, 10); }
    else if (kind === 'month') { var m = new Date(Date.UTC(S.year, S.month - 1 + by, 1)); S.year = m.getUTCFullYear(); S.month = m.getUTCMonth() + 1; }
    else S.year += by;
    render();
  }
  function click(ev) {
    var b = ev.target.closest && ev.target.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
    if (a === 'nav') return go(v);
    if (a === 'openco') return go('company', id);
    if (a === 'goprod') { S.gper = S.dper; S.hprod = v; S.hco = ''; S.htype = 'all'; S.hq = ''; return go('history'); }
    if (a === 'mclose') return leaveModal();
    if (a === 'lang') { SCS.setLang(SCS.lang === 'bn' ? 'en' : 'bn'); return location.reload(); }
    if (a === 'theme') { S.theme = S.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('scs_purchase_theme', S.theme); $('hdr').innerHTML = header(); return render(); }
    if (a === 'logout') return SCS.signOut();
    if (a === 'retry') return refresh();
    if (a === 'gper') { S.gper = v; S.marks = {}; return render(); }
    if (a === 'dper') { S.dper = v; return render(); }
    if (a === 'pstep') return step(b.getAttribute('data-k'), +v);
    if (a === 'vm') { S.vm = v; try { localStorage.setItem('scs_purchase_vm', v); } catch (e) {} return render(); }
    if (a === 'addco') return companyForm();
    if (a === 'editco') return companyForm(company(id));
    if (a === 'comenu') return companyMenu(id);
    if (a === 'delco') {
      var c = company(id); if (!c) return;
      var count = D.entries.filter(function (e) { return e.company_id === id; }).length;
      return guarded(L('Delete this company?', 'কোম্পানিটা ডিলিট করবেন?'), c.name + (count ? ' — ' + L('its ' + count + ' entries will be deleted too. You can restore them from the Activity Log.', 'এর ' + count + 'টি এন্ট্রিও মুছে যাবে। অ্যাক্টিভিটি লগ থেকে ফেরত আনা যাবে।') : ''), function () {
        return SCS.q(sb.from(TE).delete().eq('company_id', id)).then(function () { return SCS.q(sb.from(TC).delete().eq('id', id)); }).then(function () { if (S.cid === id) { S.view = 'purchase'; S.cid = ''; } if (S.hco === id) S.hco = ''; });
      });
    }
    if (a === 'addE') { S.back = false; return entChooser(); }
    if (a === 'ent') return entryForm(null, v);
    if (a === 'hist') { S.back = false; return openHist(); }
    if (a === 'lundo' || a === 'lredo') {
      var lid = Number(b.getAttribute('data-id')), redo = a === 'lredo';
      return SCS.confirmBox(redo ? L('Redo', 'রিডু') : L('Restore', 'ফেরানো'), redo ? L('Apply this change again?', 'এই পরিবর্তনটা আবার করবেন?') : L('Bring this back as it was?', 'আগের মতো ফিরিয়ে আনবেন?'), L('Yes', 'হ্যাঁ')).then(function (yes) {
        if (!yes) return;
        return SCS.q(sb.rpc(redo ? 'scs_audit_redo' : 'scs_audit_undo', { p_id: lid })).then(function () { SCS.toast('✅ ' + L('Done', 'হয়ে গেছে')); return refresh().then(function () { histModal(); }); }).catch(function (e) { alert(SCS.err(e)); });
      });
    }
    if (a === 'hhtab') { S.hh.tab = v; return histModal(); }
    if (a === 'hhper') { S.hh.per = v; S.marks = {}; return histModal(); }
    if (a === 'hhstep') {
      var h = S.hh; S.marks = {};
      if (h.per === 'day') { var d = new Date(h.day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + +v); h.day = d.toISOString().slice(0, 10); }
      else { var m = new Date(Date.UTC(+h.month.slice(0, 4), +h.month.slice(5, 7) - 1 + +v, 1)); h.month = m.toISOString().slice(0, 7); }
      return histModal();
    }
    if (a === 'hhdel') return hhDelete();
    if (a === 'viewen') { if (ev && ev.stopPropagation) ev.stopPropagation(); return viewEntries(String(v || '').split(',')); }
    if (a === 'paydet') { var fd = $('enform'); if (fd && fd.elements.payment_details) { fd.elements.payment_details.value = v; fd.elements.payment_details.focus(); } return; }
    if (a === 'payall') { var fa = $('enform'); if (fa) { rowIdx(fa).forEach(function (i) { var am = fa.elements['amount_' + i]; if (am && n(am.value)) fa.elements['payment_' + i].value = am.value; }); preview(); } return; }
    if (a === 'payrow') { var pe = D.entries.filter(function (x) { return x.id === id; })[0]; if (pe) entryForm(pe, null, { pay: r2(n(pe.amount) - n(pe.return_amount)) }); return; }
    if (a === 'payfull') { var fp = $('enform'); if (fp && fp.elements.payment) { fp.elements.payment.value = v; if (fp.elements.payment_date && !fp.elements.payment_date.value) fp.elements.payment_date.value = fp.elements.purchase_date ? fp.elements.purchase_date.value : today(); preview(); fp.elements.payment.focus(); } return; }
    if (a === 'pdset') {
        var pq = String(v).split('|'), fq = $('enform'), eq = fq && fq.elements[pq[0]]; if (!eq) return;
        var dq = new Date(today() + 'T12:00:00'); dq.setDate(dq.getDate() + (+pq[1] || 0));
        eq.value = dq.getFullYear() + '-' + pad(dq.getMonth() + 1) + '-' + pad(dq.getDate());
        eq.dispatchEvent(new Event('input', { bubbles: true })); eq.dispatchEvent(new Event('change', { bubbles: true })); return;
      }
    if (a === 'addrow') { var nx = addRows(1); var fe = $('enform'); if (fe && nx >= 0) { S.prow = nx; fe.elements['product_name_' + nx].focus(); } return; }
    if (a === 'delrow') {
      var fr = $('enform'), rr = fr && fr.querySelector('.pp-row[data-row="' + v + '"]'); if (!rr) return;
      if (fr.querySelectorAll('.pp-row').length > 1) rr.remove(); else rr.querySelectorAll('input').forEach(function (x) { x.value = ''; });
      return preview();
    }
    if (a === 'pickprod' && $('pp-rows')) {
      var fm = $('enform'), r0 = S.prow || 0, E0 = fm.elements;
      if (!E0['product_name_' + r0]) r0 = rowIdx(fm)[0];
      E0['product_name_' + r0].value = v;
      if (b.getAttribute('data-rate') !== '0') E0['rate_' + r0].value = b.getAttribute('data-rate');
      autoCalc(E0['rate_' + r0]); chips(v); E0['qty_' + r0].focus(); return;
    }
    if (a === 'pickprod') {
      var f = $('enform'); if (!f) return;
      f.elements.product_name.value = v;
      if (b.getAttribute('data-rate') !== '0') f.elements.rate.value = b.getAttribute('data-rate');
      autoCalc(f.elements.rate); chips(v); f.elements.qty.focus(); return;
    }
    var en = D.entries.filter(function (e) { return e.id === id; })[0];
    if (a === 'editen') { if (!en) return; S.back = S.histOpen; S.histOpen = false; return entryForm(en); }
    if (a === 'delen') return en && guarded(L('Delete this entry?', 'এন্ট্রিটা ডিলিট করবেন?'), ((company(en.company_id) || {}).name || '') + ' · ' + dmy(en.purchase_date) + ' · ' + (en.product_name || L('Payment', 'পেমেন্ট')) + ' · ' + money(n(en.amount) || n(en.payment)), function () { return SCS.q(sb.from(TE).delete().eq('id', en.id)); });
    if (a === 'delmarked') return deleteMarked();
    if (a === 'more') { S.hmax += 200; $('hisbody').innerHTML = historyBody(); return; }
    if (a === 'hclear') { S.hco = ''; S.hprod = ''; S.htype = 'all'; S.hq = ''; S.marks = {}; S.gper = 'life'; return render(); }
    if (a === 'csvled') return csvLedger();
    if (a === 'csvcos') return csvCompanies();
    if (a === 'csvhis') return csvHistory();
    if (a === 'printled') { var co = company(S.cid); return printOut(L('Product Purchase Details', 'প্রোডাক্ট ক্রয়ের বিবরণ') + ' — ' + co.name, periodLabel(), ledgerTable(S.cid)); }
    if (a === 'printhis') return printOut(L('Product Purchase — Entries', 'প্রোডাক্ট ক্রয় — এন্ট্রি'), periodLabel(), entryTable(historyList(), false));
    if (a === 'printcos') return printOut(L('Product Purchase — Company Summary', 'প্রোডাক্ট ক্রয় — কোম্পানি সামারি'), periodLabel(), companyTable(companyList()));
    if (a === 'printdash') return printOut(L('Product Purchase — Dashboard', 'প্রোডাক্ট ক্রয় — ড্যাশবোর্ড'), periodLabel(), companyTable(D.companies) + '<br>' + productTable(D.entries.filter(inPeriod)));
  }
  /** প্রোডাক্টের নামের নিচে আগে কেনা নামগুলো — চাপলেই বসে */
  function chips(typed) {
    var box = $('pp-chips'), f = $('enform'); if (!box || !f) return;
    var q = String(typed || '').trim().toLowerCase(), all = products(f.getAttribute('data-cid'));
    var exact = all.some(function (p) { return p.name.toLowerCase() === q; });
    var list = all.filter(function (p) { return !q || exact || p.name.toLowerCase().indexOf(q) >= 0; });
    box.innerHTML = !all.length ? '' : list.length ? '<span class="text-[10px] font-semibold text-slate-400">' + L('Bought before:', 'আগে কেনা:') + '</span>' + list.slice(0, 30).map(function (p) {
      return '<button type="button" data-a="pickprod" data-v="' + esc(p.name) + '" data-rate="' + p.rate + '" class="pp-chip' + (p.name.toLowerCase() === q ? ' on' : '') + (p.mine ? ' mine' : '') + '">' + esc(p.name) + '</button>';
    }).join('') : '<span class="text-[10px] font-semibold text-emerald-600">' + L('New product — it will be suggested next time.', 'নতুন প্রোডাক্ট — পরের বার সাজেশনে আসবে।') + '</span>';
  }
  var refreshList = function () { var h = $('hisbody'); if (h) h.innerHTML = historyBody(); };
  function input(ev) {
    var el = ev.target, f = el.getAttribute && el.getAttribute('data-f');
    if (f === 'q') { S.q = el.value; var cb = $('cobody'); if (cb) cb.innerHTML = purchaseBody(); return; }
    if (f === 'lq') { S.lq = el.value; var lb = $('ledbody'); if (lb) lb.innerHTML = ledgerTable(S.cid); return; }
    if (f === 'hq') { S.hq = el.value; S.marks = {}; return refreshList(); }
    if (el.form && el.form.id === 'enform') { if (el.hasAttribute('data-row')) S.prow = +el.getAttribute('data-row'); if (/^product_name/.test(el.name)) chips(el.value); autoCalc(el); }
  }
  function change(ev) {
    var el = ev.target, f = el.getAttribute && el.getAttribute('data-f'); if (!f || /^(q|lq|hq)$/.test(f)) return;
    if (f.indexOf('hh') === 0) {
      if (f === 'hhmark') S.marks[el.getAttribute('data-id')] = el.checked;
      else if (f === 'hhall') hhList().forEach(function (e) { S.marks[e.id] = el.checked; });
      else { S.marks = {}; if (f === 'hhtype') S.hh.type = el.value; else if (f === 'hhsort') S.hh.sort = el.value; else if (el.value) S.hh[f === 'hhday' ? 'day' : 'month'] = el.value; }
      return histModal();
    }
    if (f === 'mark') { S.marks[el.getAttribute('data-id')] = el.checked; return refreshList(); }
    if (f === 'markall') { historyList().slice(0, S.hmax).forEach(function (e) { S.marks[e.id] = el.checked; }); return refreshList(); }
    if (f === 'month') S.month = +el.value;
    else if (f === 'year') S.year = +el.value;
    else if (f === 'pday') S.day = el.value || today();
    else if (f === 'tday') S.tday = el.value || today();
    else if (f === 'sort') S.sort = el.value;
    else if (f === 'hco' || f === 'hprod' || f === 'htype') { S[f] = el.value; S.marks = {}; }
    el.blur(); render();
  }

  /* ---------- রিফ্রেশে আগের জায়গা (scs-core.js এখান থেকে পড়ে) ---------- */
  var KEEP = ['view', 'cid', 'gper', 'dper', 'year', 'month', 'day', 'hco', 'hprod', 'htype', 'hq'];
  window.SCSPP = {
    place: function () { if (!D.ready) return null; var p = {}; KEEP.forEach(function (k) { p[k] = S[k]; }); return p; },
    ready: function () { return D.ready; },
    restore: function (p) { KEEP.forEach(function (k) { if (p[k] !== undefined) S[k] = p[k]; }); render(); }
  };

  /* ---------- চালু ---------- */
  function start(me) {
    ME = me; sb = SCS.sb;
    if (EMBED) S.view = 'purchase';
    document.addEventListener('mousemove', tip);
    document.addEventListener('click', click);
    document.addEventListener('input', input);
    /* কোন সারিতে আছি (আগে কেনা প্রোডাক্টে চাপলে সেই সারিতে বসে) + এক্সেল থেকে অনেক সারি পেস্ট */
    document.addEventListener('focusin', function (e) { var r = e.target.getAttribute && e.target.getAttribute('data-row'); if (r != null && e.target.form && e.target.form.id === 'enform') { S.prow = +r; if (/^product_name/.test(e.target.name)) chips(e.target.value); } });
    /* প্রোডাক্টের পেমেন্ট ঘরে চাপলে (ফাঁকা থাকলে) সেই প্রোডাক্টের পুরো দাম বসে ও সিলেক্ট হয় — আংশিক দিলে টাইপ করলেই বদলে যায় */
    document.addEventListener('click', function (e) {
      var el = e.target; if (!el.hasAttribute || !el.hasAttribute('data-payrow') || el.value !== '') return;
      var a = el.form.elements['amount_' + el.getAttribute('data-row')]; if (!a || !n(a.value)) return;
      el.value = a.value; el.select(); preview();
    });
    document.addEventListener('paste', function (e) {
      var el = e.target; if (!el.form || el.form.id !== 'enform' || !/^product_name_\d+$/.test(el.name || '')) return;
      var text = (e.clipboardData || window.clipboardData).getData('text');
      if (/[\t\n]/.test(String(text).trim()) && pasteRows(el, text)) e.preventDefault();
    });
    document.addEventListener('change', change);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && $('modal').innerHTML) leaveModal(); });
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

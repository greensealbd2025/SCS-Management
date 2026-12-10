/* =====================================================================
 *  SCS Daily Visit — মার্কেটার / সেলারদের প্রতিদিনের প্রজেক্ট ভিজিট রিপোর্ট
 *  (Apps Script থেকে বানানো না; সরাসরি Supabase এর visit_entries টেবিলে চলে — build-app.ps1 লাগে না)
 *  চেহারা SCS Daily Expense অ্যাপের মতো (ui.css সেখানকার স্টাইল)।
 *  - যার যার অ্যাকাউন্ট; নাম, পদবি, ছবি নিজে থেকে বসে
 *  - সাবমিটের আগে (Draft) শুধু লেখক দেখেন — এই নিয়ম ডাটাবেসেই (RLS)
 *  - Dashboard · Add Visit · All Visit Reports · Cost Summary · Admin (এই অ্যাপের অ্যাডমিন অনুমতি থাকলে)
 *  - সাবমিট করা ভিজিট ডিলিট / ফেরত: Super Admin সব জায়গায়; অ্যাপের Admin শুধু Admin অংশে
 *  - সাধারণ ইউজার সাবমিট করা (বা ফেরত আসা) রিপোর্ট ডিলিট করতে পারে না
 *  - v71: যার যার অটো সিরিয়াল; অ্যাডমিন "Mark as read / Accept" করলে সবাই ✓ দেখে
 * ===================================================================== */
(function () {
  'use strict';
  var APP = 'daily-report', TB = 'visit_entries';
  var T = function (en, bn) { return SCS.t(en, bn); };
  var h = function (s) { return SCS.esc(s == null ? '' : String(s)); };
  var $ = function (id) { return document.getElementById(id); };
  /* Admin Console এর ভেতরে খোলা (শুধু অ্যাডমিন অংশ) */
  var EMBED = /[?&]scs_embed=admin\b/.test(location.search) && window.top !== window;
  var ME, sb, PEOPLE = {};

  /* ---------- তারিখ (ঢাকার সময়) ---------- */
  var TZ = (window.SCS_CONFIG || {}).TIMEZONE || 'Asia/Dhaka';
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  function nowHM() { return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); }
  function shiftDay(day, n) { var d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function loc() { return SCS.lang === 'bn' ? 'bn-BD' : 'en-GB'; }
  function niceDay(day) { if (!day) return ''; return new Date(day + 'T12:00:00Z').toLocaleDateString(loc(), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
  function monthName(m, short) { return new Date(Date.UTC(2020, m - 1, 15)).toLocaleDateString(loc(), { month: short ? 'short' : 'long', timeZone: 'UTC' }); }
  function yearText(y) { return SCS.lang === 'bn' ? String(y).replace(/\d/g, function (d) { return '০১২৩৪৫৬৭৮৯'[d]; }) : String(y); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function time12(hm) { var m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); if (!m) return hm || ''; var x = +m[1]; return ((x % 12) || 12) + ':' + m[2] + ' ' + (x < 12 ? 'AM' : 'PM'); }

  var Y0 = +today().slice(0, 4), M0 = +today().slice(5, 7);
  function newFilter() { return { mode: 'month', date: today(), from: today().slice(0, 8) + '01', to: today(), y: Y0, m: M0, mon: 0, who: '', q: '', sort: 'new', view: 'cards', max: 100 }; }
  var S = {
    tab: 'dash', cl: { type: 'Industry', q: '', open: '' }, addTab: 'edit', day: today(), mine: [], drafts: [], sub: null, edit: null, busy: false,
    dash: { mode: 'month', y: Y0, m: M0, date: today() },
    all: newFilter(), adm: newFilter(), admOpen: false, cost: { mode: 'month', y: Y0, m: M0, open: '' },
    dark: localStorage.getItem('scs_visit_dark') === '1'
  };

  /* ---------- আইকন ---------- */
  var IC = {
    dash: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    add: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6M9 15h6M12 18v-6"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-8 9-4.5-1.500-8-4-8-9V5l8-3 8 3Z"/><path d="m9 12 2 2 4-4"/>',
    left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', arrow: '<path d="M5 12h14M12 5l7 7-7 7"/>',
    cal: '<path d="M8 2v4M16 2v4M3 10h18"/><rect x="3" y="4" width="18" height="18" rx="2"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.500 14.500 0 0 0 0 20 14.500 14.500 0 0 0 0-20M2 12h20"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
    down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    pencil: '<path d="M17 3a2.800 2.800 0 1 1 4 4L7.500 20.500 2 22l1.500-5.500Z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    check: '<path d="M20 6 9 17l-5-5"/>', back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.500a5.500 5.500 0 0 1 0 11H11"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M22 21v-2a4 4 0 0 0-3-3.900M16 3.100a4 4 0 0 1 0 7.800"/><circle cx="9" cy="7" r="4"/>',
    build: '<path d="M3 21h18M5 21V5l8-3v19M19 21V10l-6-3M8 8h2M8 12h2M8 16h2"/>',
    pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    chart: '<path d="M3 3v18h18M8 17V9M13 17V5M18 17v-3"/>', file: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v5h6M9 13h6M9 17h6"/>',
    lock: '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>',
    folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-8L10 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z"/>'
  };
  function ic(n, cls) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="' + (cls || 'w-3.5 h-3.5') + '" aria-hidden="true">' + IC[n] + '</svg>'; }

  /* ---------- ডাটা ---------- */
  function q(p) { return SCS.q(p); }
  function fetchAll(make) {
    var out = [];
    function page(i) { return q(make().range(i * 1000, i * 1000 + 999)).then(function (r) { out = out.concat(r || []); return (r || []).length === 1000 && i < 99 ? page(i + 1) : out; }); }
    return page(0);
  }
  function load() {
    var day = S.day;
    return Promise.all([
      fetchAll(function () { return sb.from(TB).select('*').eq('status', 'Submitted').order('visit_date', { ascending: false }).order('id'); }),
      q(sb.from(TB).select('*').eq('user_id', ME.id).eq('status', 'Draft')),
      q(sb.from(TB).select('*').eq('user_id', ME.id).eq('visit_date', day)),
      q(sb.rpc('visit_people')).catch(function () { return null; })
    ]).then(function (r) {
      S.sub = (r[0] || []).filter(function (v) { return v.status === 'Submitted'; });
      S.drafts = (r[1] || []).sort(function (a, b) { return b.visit_date.localeCompare(a.visit_date) || a.serial - b.serial; });
      if (day === S.day) S.mine = (r[2] || []).sort(function (a, b) { return a.serial - b.serial || String(a.visit_time).localeCompare(String(b.visit_time)); });
      if (r[3]) { PEOPLE = {}; r[3].forEach(function (p) { PEOPLE[p.user_id] = p; }); }
    });
  }
  function fail(e) { SCS.toast('⚠️ ' + SCS.err(e)); }
  function busy(on) { var b = $('scs-busy'); if (b) b.style.display = on ? 'block' : 'none'; }
  function refresh() {
    busy(true);
    return load().then(function () { paint(); }).catch(function (e) {
      fail(e);
      if (!S.sub && $('body')) $('body').innerHTML = empty('⚠️ ' + h(SCS.err(e)) + '<br><br>' + btnPink('retry', T('Try again', 'আবার চেষ্টা করুন')));
    }).then(function () { busy(false); });
  }

  /* ---------- মানুষ / ছবি ---------- */
  function person(v) {
    var p = PEOPLE[v.user_id] || {}, mine = v.user_id === ME.id;
    return {
      name: p.full_name || (mine ? ME.name : '') || v.visitor_name || '—',
      desig: p.designation || (mine ? ME.profile.designation : '') || v.visitor_designation || '',
      emp: p.employee_id || (mine ? ME.profile.employee_id : '') || v.visitor_emp_id || '',
      photo: p.photo_url || (mine ? ME.photo : '') || ''
    };
  }
  function avatar(p, sm) {
    return p.photo ? '<img class="av' + (sm ? ' sm' : '') + '" src="' + h(p.photo) + '" alt="" loading="lazy" />' : '<span class="av' + (sm ? ' sm' : '') + '">' + h(String(p.name || '?').trim().charAt(0).toUpperCase()) + '</span>';
  }

  /* ---------- হিসাব ---------- */
  var norm = function (s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); };
  function distinct(rows, key) { var s = {}; rows.forEach(function (v) { var k = norm(key(v)); if (k) s[k] = 1; }); return Object.keys(s).length; }
  var K = { proj: function (v) { return projName(v); }, who: function (v) { return v.user_id; }, day: function (v) { return v.visit_date; } };
  /* ঠিকানা একটাই ঘর; পুরনো রিপোর্টের আলাদা "ভিজিটিং এরিয়া" থাকলে সেটাও এর সাথে দেখায় */
  function addrText(v) {
    var a = String(v.address || '').trim(), b = String(v.visit_area || '').trim();
    if (!b || norm(a).indexOf(norm(b)) >= 0) return a;
    return a ? a + ', ' + b : b;
  }
  /* v85: যেভাবে লেখা হয় সেভাবেই — ঘর ১ = প্রজেক্টের নাম ও ঠিকানা (project_name এ পুরো লেখা), ঘর ২ = কন্টাক্টের পদবি, নাম, মোবাইল (contact_name এ পুরো লেখা)।
     পুরনো রিপোর্টের আলাদা ঘরগুলো দেখানোর সময় জোড়া লাগে। */
  function projBlock(v) { return [String(v.project_name || '').trim(), addrText(v)].filter(Boolean).join('\n'); }
  function projName(v) { return String(v.project_name || '').trim().split('\n')[0].trim(); }
  function phoneDigits(s) { return String(s || '').replace(/[০-৯]/g, function (c) { return '০১২৩৪৫৬৭৮৯'.indexOf(c); }).replace(/\D/g, ''); }
  var PH_RE = /\+?[\d০-৯][\d০-৯ \-().]{5,}[\d০-৯]/g;
  function phonesIn(s) { return (String(s || '').match(PH_RE) || []).filter(function (x) { return phoneDigits(x).length >= 7; }).map(function (x) { return x.trim(); }); }
  function conBlock(v) {
    var t = String(v.contact_name || '').trim(), d = String(v.contact_designation || '').trim(), m = String(v.contact_mobile || '').trim(), td = phoneDigits(t);
    var mobIn = !m || phonesIn(m).every(function (x) { var k = phoneDigits(x).slice(-10); return k && td.indexOf(k) >= 0; });
    return [d, t, mobIn ? '' : m].filter(Boolean).join('\n');
  }
  /** লেখা যেমন আছে তেমন (লাইন ভাঙাসহ); ভেতরের প্রতিটা মোবাইল নম্বর আলাদা চাপা যায় → কল */
  function blockHtml(text, tel) {
    var s = h(text);
    if (tel) s = s.replace(PH_RE, function (x) { if (phoneDigits(x).length < 7) return x; var d = x.replace(/[^\d০-৯+]/g, '').replace(/[০-৯]/g, function (c) { return '০১২৩৪৫৬৭৮৯'.indexOf(c); }); return '<a class="dv-tel" href="tel:' + d + '">📞 ' + x.trim() + '</a>'; });
    return '<div class="dv-blk">' + s + '</div>';
  }
  function group(rows, key) { var m = new Map(); rows.forEach(function (v) { var k = key(v); if (!m.has(k)) m.set(k, []); m.get(k).push(v); }); return Array.from(m.values()).sort(function (a, b) { return b.length - a.length; }); }
  function inRange(rows, from, to) { return rows.filter(function (v) { return v.visit_date >= from && v.visit_date <= to; }); }

  /* ---------- সাধারণ টুকরো (Daily Expense এর মতো) ---------- */
  function seg(act, list, cur) {
    return '<div class="inline-flex shrink-0 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 flex-wrap">' + list.map(function (x) {
      return '<button type="button" data-act="' + act + '" data-k="' + x[0] + '" class="flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-bold whitespace-nowrap cursor-pointer ' + (cur === x[0] ? 'bg-white dark:bg-slate-900 text-pink-600 shadow-xs' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200') + '">' + x[1] + '</button>';
    }).join('') + '</div>';
  }
  function shifter(act, label) {
    var b = function (n, i) { return '<button type="button" data-act="' + act + '" data-n="' + n + '" class="p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-pink-600 cursor-pointer">' + ic(i) + '</button>'; };
    return '<div class="flex items-center gap-1">' + b(-1, 'left') + '<span class="px-2 py-1 rounded-lg bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-[11px] font-bold whitespace-nowrap min-w-[90px] text-center">' + h(label) + '</span>' + b(1, 'right') + '</div>';
  }
  var SEL = 'px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold focus:outline-hidden cursor-pointer';
  function inputCls(extra) { return 'w-full p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs focus:outline-hidden focus:ring-2 focus:ring-pink-500/40 focus:border-pink-500 ' + (extra || ''); }
  function lbl(s) { return '<label class="block text-xs font-semibold mb-1 text-slate-700 dark:text-slate-200">' + s + '</label>'; }
  var BP = 'px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-sm shadow-pink-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer';
  var BO = 'flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-[11px] font-bold cursor-pointer hover:text-pink-600';
  function btnPink(act, label, icon) { return '<button type="button" data-act="' + act + '" class="' + BP + '">' + (icon ? ic(icon) : '') + '<span>' + label + '</span></button>'; }
  var BOX = 'bg-white dark:bg-slate-900 rounded-xl shadow-xs border border-slate-300 dark:border-slate-700';
  function empty(html) { return '<div class="bg-white dark:bg-slate-900 rounded-xl p-6 shadow-xs border border-dashed border-slate-300 dark:border-slate-700 text-center text-sm text-slate-400">' + html + '</div>'; }
  function boxTitle(title, extra) { return '<div class="flex items-center gap-1.5 mr-auto"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><h2 class="text-xs sm:text-sm font-bold whitespace-nowrap">' + title + '</h2>' + (extra || '') + '</div>'; }
  function chip(text, cls) { return '<span class="text-[10px] px-1.5 py-0.5 rounded-md font-bold ' + (cls || 'bg-slate-100 dark:bg-slate-800') + '">' + text + '</span>'; }
  function darkBar(title, mid, big, right) { return '<div class="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white"><span class="text-[11px] font-bold uppercase">' + title + '</span><span class="text-[11px] px-1.5 py-0.5 rounded-md bg-white/10 font-bold">' + mid + '</span><span class="ml-auto font-mono font-black text-lg">' + big + '</span><span class="text-[11px] font-bold">' + right + '</span></div>'; }

  /* ---------- হেডার ও মেনু ---------- */
  function headerHtml() {
    var hb = function (act, title, inner, cls) { return '<button type="button" data-act="' + act + '" title="' + title + '" class="' + (cls || 'p-1.5 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 active:scale-95 transition-all border border-white/25 cursor-pointer text-white') + '">' + inner + '</button>'; };
    return '<header class="no-print sticky top-0 z-40 w-full bg-pink-600 text-white shadow-md transition-colors duration-200"><div class="w-full px-2.5 sm:px-4 lg:px-6 min-h-11 py-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1 sm:gap-4">' +
      '<div class="flex items-center gap-2.5 sm:gap-3"><div class="bg-white text-slate-900 px-2 py-0.5 rounded-lg shadow-xs flex items-center gap-1.5 border border-pink-200 cursor-pointer" data-act="home"><img alt="SCS Logo" data-scs-logo class="w-6 h-6 rounded-full border border-pink-300 shrink-0 bg-white p-0.5 object-contain" src="' + h(SCS.logo) + '" /><span class="font-extrabold text-[13px] sm:text-sm tracking-tight whitespace-nowrap text-slate-900 font-sans">SCS Daily Visit</span></div>' +
      '<div class="hidden lg:flex flex-col text-xs text-pink-100"><span class="font-bold text-white tracking-wide text-xs">Swarup Construction Solution</span><span class="text-[10px] text-pink-200 italic font-medium">"Honesty is our Business Capital"</span></div></div>' +
      '<div class="flex flex-wrap items-center justify-end gap-1 sm:gap-2 ml-auto">' +
      hb('lang', SCS.lang === 'bn' ? 'Switch to English' : 'বাংলায় পরিবর্তন করুন', ic('globe') + '<span class="font-bold">' + (SCS.lang === 'bn' ? 'EN' : 'বাং') + '</span>', 'flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-xl text-xs font-semibold bg-white/15 hover:bg-white/25 active:scale-95 transition-all border border-white/25 cursor-pointer text-white') +
      hb('dark', 'Dark Mode', ic('moon')) +
      hb('logout', 'Logout', ic('out'), 'p-1.5 rounded-xl text-xs font-semibold bg-rose-700/80 hover:bg-rose-800 active:scale-95 transition-all border border-rose-500/40 cursor-pointer text-white') +
      '</div></div></header>';
  }
  function navHtml() {
    var list = [['dash', 'dash', T('Dashboard', 'ড্যাশবোর্ড')], ['add', 'add', T('Add Visit', 'ভিজিট যোগ')], ['all', 'list', T('All Visit Reports', 'সব ভিজিট রিপোর্ট')], ['cost', 'chart', T('Cost Summary', 'খরচের সামারি')], ['cl', 'users', T('Client List', 'ক্লায়েন্ট লিস্ট')]];
    if (SCS.role === 'admin') list.push(['adm', 'shield', T('Admin', 'অ্যাডমিন')]);
    var btns = list.map(function (x) {
      return '<button type="button" data-tab="' + x[0] + '" class="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-xl text-[10.5px] leading-tight sm:text-xs md:text-sm whitespace-nowrap font-semibold transition-all cursor-pointer active:scale-95 ' +
        (S.tab === x[0] ? 'bg-pink-600 text-white shadow-sm shadow-pink-600/30' : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-slate-700') + '">' + ic(x[1], 'w-4 h-4') + '<span>' + x[2] + '</span></button>';
    }).join('');
    var sb_ = 'p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors cursor-pointer';
    var ms = 'bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-hidden cursor-pointer';
    var cur = navObj();
    var month = S.tab === 'dash' || S.tab === 'all' || S.tab === 'cost' ? '<div class="flex items-center gap-1 sm:gap-2 self-end sm:self-auto"><div class="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-xl shadow-xs">' +
      '<button type="button" data-act="navmonth" data-n="-1" title="' + T('Previous Month', 'আগের মাস') + '" class="' + sb_ + '">' + ic('left') + '</button>' + ic('cal', 'w-3.5 h-3.5 text-pink-600') +
      '<select data-x="navm" class="' + ms + '">' + monthOptions(cur.m) + '</select><select data-x="navy" class="' + ms + '">' + yearOptions(cur.y) + '</select>' +
      '<button type="button" data-act="navmonth" data-n="1" title="' + T('Next Month', 'পরের মাস') + '" class="' + sb_ + '">' + ic('right') + '</button></div></div>' : '';
    var sub = '';
    if (S.tab === 'add') {
      var sc = function (k, icon, text, n) {
        return '<button type="button" data-act="addtab" data-k="' + k + '" class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer active:scale-95 ' + (S.addTab === k ? 'bg-pink-600 text-white shadow-xs font-bold' : 'text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 hover:bg-pink-50 hover:text-pink-600 dark:hover:bg-slate-700 border border-slate-200/60 dark:border-slate-700') + '">' + ic(icon) + '<span>' + text + '</span>' + (n === undefined ? '' : '<span id="dcount" class="min-w-5 h-5 px-1 rounded-full bg-amber-500 text-white text-[10px] flex items-center justify-center">' + n + '</span>') + '</button>';
      };
      sub = '<div class="w-full border-t border-slate-300 dark:border-slate-700 bg-white/70 dark:bg-slate-900/70"><div class="w-full px-2 sm:px-4 lg:px-6 flex items-center"><div class="flex items-center gap-1.5 sm:gap-2 overflow-x-auto py-2 px-1 scrollbar-none w-full" style="scrollbar-width:none">' +
        sc('edit', 'add', T('Add Visit', 'ভিজিট যোগ')) + sc('drafts', 'folder', T('Saved Drafts', 'সেভ করা খসড়া'), S.drafts.length) + '</div></div></div>';
    }
    return '<nav class="no-print w-full bg-slate-50 dark:bg-slate-900 border-b border-slate-300 dark:border-slate-700 transition-colors shadow-xs"><div class="w-full px-3 sm:px-4 lg:px-6"><div class="flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2 py-1.5 sm:py-2">' +
      '<div class="dv-nav g' + list.length + ' grid sm:flex items-center sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">' + btns + '</div>' + month + '</div></div>' + sub + '</nav>';
  }
  function navObj() { return S.tab === 'all' ? S.all : S.tab === 'cost' ? S.cost : S.dash; }
  function monthOptions(cur) { var o = ''; for (var m = 1; m <= 12; m++) o += '<option value="' + m + '"' + (m === cur ? ' selected' : '') + ' class="bg-white text-slate-900">' + monthName(m) + '</option>'; return o; }
  function years() { var s = {}; for (var y = Y0 - 3; y <= Y0 + 1; y++) s[y] = 1; (S.sub || []).forEach(function (v) { s[+v.visit_date.slice(0, 4)] = 1; }); s[S.all.y] = s[S.adm.y] = s[S.dash.y] = s[S.cost.y] = 1; return Object.keys(s).map(Number).sort(function (a, b) { return a - b; }); }
  function yearOptions(cur) { return years().map(function (y) { return '<option value="' + y + '"' + (y === cur ? ' selected' : '') + ' class="bg-white text-slate-900">' + yearText(y) + '</option>'; }).join(''); }

  /** পাতার কাঠামো (হেডার, মেনু, ফর্ম); ডাটা এলে paint() শুধু তালিকা বদলায় — লেখার মধ্যে কিছু মোছে না */
  function render() {
    if (!$('hdr')) $('root').innerHTML = '<div class="min-h-screen flex flex-col bg-slate-100/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100"><div id="hdr" class="no-print">' + headerHtml() + '</div><div id="nav" class="no-print"></div><main class="flex-1 w-full px-2 sm:px-3 lg:px-4 py-3 overflow-x-hidden" id="body"></main></div>';
    $('nav').innerHTML = navHtml();
    var b = $('body');
    if (S.tab === 'dash') b.innerHTML = '<div class="space-y-5" id="dashbox"></div>';
    else if (S.tab === 'add') b.innerHTML = '<div class="space-y-2 w-full">' + (S.addTab === 'edit' ? addShell() : '<div id="draftbox" class="space-y-2"></div>') + '</div>';
    else if (S.tab === 'cost') b.innerHTML = '<div class="space-y-2 w-full" id="costbox"></div>';
    else if (S.tab === 'cl') b.innerHTML = '<div class="space-y-2 w-full" id="clbox"></div>';
    else b.innerHTML = '<div class="space-y-2 w-full"><div id="tools"></div><div id="list" class="space-y-2"></div></div>';
    paint();
  }
  function paint() {
    if (!S.sub) { if ($('dashbox')) $('dashbox').innerHTML = empty(T('Loading…', 'লোড হচ্ছে…')); return; }
    var dc = $('dcount'); if (dc) dc.textContent = S.drafts.length;
    if (S.tab === 'dash') paintDash();
    else if (S.tab === 'add') { if (S.addTab === 'edit') paintAdd(); else paintDrafts(); }
    else if (S.tab === 'cost') paintCost();
    else if (S.tab === 'cl') paintClients();
    else paintList();
    var a = document.activeElement;
    if (S.tab === 'dash' || S.tab === 'all' || S.tab === 'cost') { var y = document.querySelector('[data-x="navy"]'); if (y && a !== y) y.innerHTML = yearOptions(navObj().y); }
  }
  function go(tab) {
    if (tab === 'adm') {
      if (SCS.role !== 'admin') return;
      if (!S.admOpen && !(EMBED || (SCS.superDirect && SCS.superDirect()))) return askPin(function () { S.admOpen = true; go('adm'); });
      S.admOpen = true;
    }
    S.tab = tab; render(); window.scrollTo(0, 0); refresh();
  }

  /* ---------- অ্যাডমিন পিন প্যাড (Daily Expense এর মতো) ---------- */
  var PIN = null;
  function askPin(done) {
    PIN = { v: '', len: String(SCS.adminPin || '2026').length, done: done };
    var key = function (k, inner) { return '<button type="button" data-act="pinkey" data-k="' + k + '" class="h-12 rounded-xl font-bold bg-slate-100 dark:bg-slate-800 hover:bg-pink-50 dark:hover:bg-slate-700 hover:text-pink-600 text-base active:scale-95 transition-all cursor-pointer">' + inner + '</button>'; };
    $('modal-root').innerHTML = '<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70"><div class="w-full max-w-xs rounded-3xl p-6 shadow-2xl border bg-white border-slate-200 text-slate-900 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-100">' +
      '<div class="flex justify-between items-center mb-3"><div class="flex items-center gap-2"><div class="p-2 rounded-xl bg-pink-100 dark:bg-pink-950/70 text-pink-600">' + ic('lock', 'w-4 h-4') + '</div><h3 class="font-bold text-sm tracking-tight">' + T('Admin Security PIN', 'অ্যাডমিন সিকিউরিটি পিন') + '</h3></div><button type="button" data-act="pinclose" class="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">' + ic('x', 'w-4 h-4') + '</button></div>' +
      '<p class="text-xs text-slate-500 dark:text-slate-400 mb-3" id="pinmsg">' + T('Enter PIN to access Admin', 'অ্যাডমিনে ঢুকতে পিন দিন') + '</p><div id="pindots" class="flex justify-center items-center gap-3 mb-5 h-9"></div>' +
      '<div class="grid grid-cols-3 gap-2">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return key(n, n); }).join('') + key('clear', '<span class="text-xs">CLEAR</span>') + key(0, 0) + key('del', '⌫') + '</div></div></div>';
    dots();
  }
  function dots() { var o = ''; for (var i = 0; i < PIN.len; i++) o += '<div class="w-4 h-4 rounded-full transition-all duration-150 ' + (i < PIN.v.length ? 'bg-pink-600' : 'bg-slate-200 dark:bg-slate-700') + '"></div>'; $('pindots').innerHTML = o; }
  function closePin() { PIN = null; $('modal-root').innerHTML = ''; }
  function pinKey(k) {
    if (!PIN) return;
    if (k === 'clear') PIN.v = ''; else if (k === 'del') PIN.v = PIN.v.slice(0, -1); else if (PIN.v.length < PIN.len) PIN.v += k;
    dots();
    if (PIN.v.length < PIN.len) return;
    if (SCS.checkAdminPin(PIN.v)) { var f = PIN.done; closePin(); f(); }
    else { PIN.v = ''; dots(); $('pinmsg').textContent = T('Wrong PIN. Try again.', 'ভুল পিন। আবার দিন।'); }
  }

  /* ================= ড্যাশবোর্ড ================= */
  function dashRange() {
    var d = S.dash;
    if (d.mode === 'year') return { from: d.y + '-01-01', to: d.y + '-12-31', label: yearText(d.y) };
    if (d.mode === 'lifetime') return { from: '0000-00-00', to: '9999-99-99', label: T('Lifetime', 'সর্বমোট') };
    return { from: d.y + '-' + pad(d.m) + '-01', to: d.y + '-' + pad(d.m) + '-31', label: monthName(d.m) + ' ' + yearText(d.y) };
  }
  function paintDash() {
    var box = $('dashbox'); if (!box) return;
    var d = S.dash, r = dashRange(), rows = inRange(S.sub, r.from, r.to), day = inRange(S.sub, d.date, d.date);
    var myDay = day.filter(function (v) { return v.user_id === ME.id; });
    var tile = function (label, val, note, color, act) {
      return '<div data-act="' + act + '" class="p-2.5 sm:p-3.5 rounded-2xl bg-white/5 border border-white/10 hover:border-' + color + '-400/50 transition-all cursor-pointer"><span class="text-[10px] sm:text-xs text-slate-400 font-semibold block mb-0.5">' + label + '</span><div class="text-xl sm:text-2xl md:text-3xl font-black text-' + color + '-400 font-sans">' + val + '</div><div class="text-[9px] sm:text-[11px] text-slate-400 mt-0.5"><span>' + note + '</span></div></div>';
    };
    var isToday = d.date === today();
    var todayList = day.length ? '<div class="mt-3 space-y-1.5">' + sortRows(day, 'old').slice(0, 12).map(function (v) {
      var p = person(v);
      return '<div class="flex items-center gap-2 p-2 rounded-xl bg-white/5 border border-white/10">' + avatar(p, true) + '<div class="min-w-0 flex-1"><div class="text-xs font-bold truncate">' + h(projName(v)) + '</div><div class="text-[10px] text-slate-400 truncate">' + h([p.name, projBlock(v).split('\n').slice(1).join(', ')].filter(Boolean).join(' · ')) + '</div></div>' + (v.read_at ? '<span class="dv-seen">✓</span>' : '') + '<span class="text-[10px] font-mono text-slate-300 whitespace-nowrap">' + h(time12(v.visit_time)) + '</span></div>';
    }).join('') + (day.length > 12 ? '<button type="button" data-act="todayall" class="text-[11px] font-bold text-pink-400 cursor-pointer">' + T('View all', 'সব দেখুন') + ' (' + day.length + ') →</button>' : '') + '</div>' : '';
    var card = function (title, val, note, grad, icon, act) {
      return '<div data-act="' + act + '" class="group cursor-pointer rounded-3xl p-5 bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-md hover:shadow-xl hover:border-pink-300 transition-all duration-200 flex flex-col justify-between"><div class="flex items-center justify-between mb-3"><span class="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wide">' + title + '</span><div class="p-2.5 rounded-2xl bg-gradient-to-tr ' + grad + ' text-white shadow-sm group-hover:scale-110 transition-transform">' + ic(icon, 'w-5 h-5') + '</div></div>' +
        '<div><div class="text-xl md:text-2xl font-black text-slate-900 dark:text-slate-100 font-sans tracking-tight">' + val + '</div><div class="mt-1 flex items-center justify-between gap-2 text-[11px] text-slate-400"><span>' + note + '</span><span class="text-pink-600 font-bold group-hover:translate-x-1 transition-transform whitespace-nowrap">' + T('View', 'দেখুন') + ' →</span></div></div></div>';
    };
    var mine = rows.filter(function (v) { return v.user_id === ME.id; }), yr = inRange(S.sub, d.y + '-01-01', d.y + '-12-31');
    var panel = function (title, inner) { return '<div class="' + BOX + ' p-3"><div class="flex items-center gap-1.5 mb-2">' + boxTitle(title) + '</div>' + inner + '</div>'; };
    var tbl = function (head, body) { return body.length ? '<div class="dv-tw"><table class="dv-t"><thead><tr>' + head.map(function (x) { return '<th' + (x.charAt(0) === '#' ? ' class="c"' : '') + '>' + x.replace(/^#/, '') + '</th>'; }).join('') + '</tr></thead><tbody>' + body.join('') + '</tbody></table></div>' : '<p class="text-xs text-slate-400 text-center py-3">' + T('No submitted visit in this period.', 'এই সময়ে কোনো সাবমিট করা ভিজিট নেই।') + '</p>'; };
    var c = function (x) { return '<td class="c">' + x + '</td>'; };
    var period = '';
    if (d.mode === 'year') {
      var mr = []; for (var m = 1; m <= 12; m++) { var g = inRange(S.sub, d.y + '-' + pad(m) + '-01', d.y + '-' + pad(m) + '-31'); if (g.length) mr.push('<tr data-act="gomonth" data-m="' + m + '"><td><b>' + monthName(m) + '</b></td>' + c('<b>' + g.length + '</b>') + c(distinct(g, K.proj)) + c(distinct(g, K.who)) + c(distinct(g, K.day)) + '</tr>'); }
      period = panel(T('Month-wise report', 'মাস অনুযায়ী রিপোর্ট') + ' — ' + yearText(d.y), tbl([T('Month', 'মাস'), '#' + T('Visits', 'ভিজিট'), '#' + T('Projects', 'প্রজেক্ট'), '#' + T('Visitors', 'ভিজিটর'), '#' + T('Days', 'দিন')], mr));
    } else if (d.mode === 'lifetime') {
      var yg = group(S.sub, function (v) { return v.visit_date.slice(0, 4); }).sort(function (a, b) { return b[0].visit_date.localeCompare(a[0].visit_date); });
      period = panel(T('Year-wise report', 'বছর অনুযায়ী রিপোর্ট'), tbl([T('Year', 'বছর'), '#' + T('Visits', 'ভিজিট'), '#' + T('Projects', 'প্রজেক্ট'), '#' + T('Visitors', 'ভিজিটর'), '#' + T('Days', 'দিন')], yg.map(function (g) { var y = g[0].visit_date.slice(0, 4); return '<tr data-act="goyear" data-y="' + y + '"><td><b>' + yearText(y) + '</b></td>' + c('<b>' + g.length + '</b>') + c(distinct(g, K.proj)) + c(distinct(g, K.who)) + c(distinct(g, K.day)) + '</tr>'; })));
    }
    var byWho = group(rows, K.who).map(function (g) {
      var p = person(g[0]);
      return '<tr data-act="gowho" data-id="' + h(g[0].user_id) + '"><td><div class="flex items-center gap-2">' + avatar(p, true) + '<div><b>' + h(p.name) + '</b><div class="text-[10px] text-slate-400">' + h(p.desig) + '</div></div></div></td>' + c('<b>' + g.length + '</b>') + c(distinct(g, K.proj)) + c(distinct(g, K.day)) + '<td>' + h(niceDay(g.reduce(function (x, v) { return v.visit_date > x ? v.visit_date : x; }, ''))) + '</td></tr>';
    });
    var byProj = group(rows, function (v) { return norm(projName(v)); }).slice(0, 15).map(function (g) {
      var l = sortRows(g, 'new')[0];
      return '<tr data-act="goproj" data-q="' + h(projName(l)) + '"><td><b>' + h(projName(l)) + '</b><div class="text-[10px] text-slate-400">' + h(projBlock(l).split('\n').slice(1).join(', ')) + '</div></td>' + c('<b>' + g.length + '</b>') + '<td>' + h(person(l).name) + '</td><td>' + h(niceDay(l.visit_date)) + '</td></tr>';
    });
    box.innerHTML =
      '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-300 dark:border-slate-700"><div><h1 class="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 flex flex-wrap items-center gap-2"><span>' + T('Dashboard Summary', 'ড্যাশবোর্ড সারাংশ') + '</span><span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300">' + h(r.label) + '</span></h1><p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">' + T('Live summary of project visits', 'প্রজেক্ট ভিজিটের লাইভ সারাংশ') + '</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' + btnPink('newvisit', T('New Visit Entry', 'নতুন ভিজিট'), 'add') + '</div></div>' +
      /* আজকের অংশ */
      '<div class="rounded-3xl p-4 md:p-6 bg-slate-900 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white shadow-xl border border-slate-700/60"><div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-700/70"><div class="flex items-center gap-2.5"><div class="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></div><div><h2 class="text-base sm:text-lg font-black tracking-tight flex flex-wrap items-center gap-2"><span>' + (isToday ? T("Today's Live Visit Overview", 'আজকের লাইভ ভিজিট') : T('Visit Overview', 'ভিজিটের চিত্র') + ' — ' + h(niceDay(d.date))) + '</span><span class="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">LIVE</span></h2><p class="text-xs text-slate-400">' + T('Submitted visits of the day', 'ওই দিনের সাবমিট করা ভিজিট') + '</p></div></div>' +
      '<div class="flex items-center gap-2 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-2xl">' + ic('cal', 'w-4 h-4 text-pink-400') + '<span class="text-xs text-slate-400 font-semibold">' + T('Date:', 'তারিখ:') + '</span><input type="date" data-cal data-x="dashdate" value="' + d.date + '" class="bg-transparent text-xs font-bold text-white focus:outline-hidden cursor-pointer" style="color-scheme:dark" /></div></div>' +
      '<div class="grid grid-cols-3 gap-2 sm:gap-3 mt-4">' +
      tile(isToday ? T("Today's Visits", 'আজকের ভিজিট') : T('Visits', 'ভিজিট'), day.length, T('Submitted', 'সাবমিট'), 'blue', 'todayall') +
      tile(T('Projects Visited', 'প্রজেক্ট ভিজিট'), distinct(day, K.proj), T('Projects', 'প্রজেক্ট'), 'sky', 'todayall') +
      tile(T('Visitors', 'ভিজিটর'), distinct(day, K.who), T('Marketers / sellers', 'মার্কেটার / সেলার'), 'emerald', 'todayall') +
      tile(T('Read / Accepted', 'পড়া / গৃহীত'), day.filter(function (v) { return v.read_at; }).length + ' / ' + day.length, T('Checked by admin', 'অ্যাডমিন দেখেছেন'), 'amber', 'todayall') +
      tile(T('My Visits', 'আমার ভিজিট'), myDay.length, T('Submitted by me', 'আমার সাবমিট করা'), 'purple', 'todaymine') +
      tile(T('Draft (Not Submitted)', 'খসড়া (সাবমিট হয়নি)'), S.drafts.length, T('Only you can see', 'শুধু আপনি দেখেন'), 'pink', 'godrafts') +
      '</div>' + todayList + '</div>' +
      /* মাস / বছর / সর্বমোট */
      '<div class="' + BOX + ' p-2 flex flex-wrap items-center gap-2">' + boxTitle(T('Report', 'রিপোর্ট') + ' — ' + h(r.label)) +
      seg('dashmode', [['month', T('Monthly', 'মাসিক')], ['year', T('Yearly', 'বার্ষিক')], ['lifetime', T('Lifetime', 'সর্বমোট')]], d.mode) + (d.mode === 'lifetime' ? '' : shifter('dashshift', r.label)) + '</div>' +
      '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">' +
      card(T('Total Visits', 'মোট ভিজিট'), rows.length, T('Submitted visits', 'সাবমিট করা ভিজিট'), 'from-blue-600 to-cyan-600', 'chart', 'period') +
      card(T('Projects Visited', 'প্রজেক্ট ভিজিট'), distinct(rows, K.proj), T('Different projects', 'আলাদা প্রজেক্ট'), 'from-emerald-600 to-teal-600', 'build', 'period') +
      card(T('Visitors', 'ভিজিটর'), distinct(rows, K.who), T('Marketers / sellers', 'মার্কেটার / সেলার'), 'from-amber-500 to-orange-600', 'users', 'period') +
      card(T('Visit Days', 'ভিজিটের দিন'), distinct(rows, K.day), T('Days with visits', 'যে কয়দিন ভিজিট'), 'from-rose-600 to-pink-600', 'cal', 'period') +
      card(T('My Visits', 'আমার ভিজিট'), mine.length, T('Submitted by me', 'আমার সাবমিট করা'), 'from-orange-500 to-red-500', 'file', 'periodmine') +
      card(T('My Drafts', 'আমার খসড়া'), S.drafts.length, T('Saved but not submitted', 'সেভ আছে, সাবমিট হয়নি'), 'from-violet-600 to-indigo-600', 'folder', 'godrafts') +
      card(T('Yearly Visits', 'বার্ষিক ভিজিট'), yr.length, T('Year', 'বছর') + ' ' + yearText(d.y), 'from-pink-600 to-rose-600', 'chart', 'goyear') +
      card(T('Entertainment Cost', 'আপ্যায়ন খরচ'), money(sumCost(rows)), h(r.label), 'from-emerald-600 to-teal-600', 'users', 'gocost') +
      '</div>' + period +
      panel(T('Visitor-wise report', 'ভিজিটর অনুযায়ী রিপোর্ট'), tbl([T('Visitor', 'ভিজিটর'), '#' + T('Visits', 'ভিজিট'), '#' + T('Projects', 'প্রজেক্ট'), '#' + T('Days', 'দিন'), T('Last visit', 'শেষ ভিজিট')], byWho)) +
      panel(T('Most visited projects', 'বেশি ভিজিট হওয়া প্রজেক্ট'), tbl([T('Project', 'প্রজেক্ট'), '#' + T('Visits', 'ভিজিট'), T('Last visited by', 'শেষ ভিজিট করেছেন'), T('Last visit', 'শেষ ভিজিট')], byProj));
  }
  /** ড্যাশবোর্ড থেকে All Visit Reports এ, একই ফিল্টার নিয়ে */
  function openAll(o) {
    var f = S.all = Object.assign(newFilter(), { view: S.all.view }, o);
    if (!o.mode) { f.mode = S.dash.mode; f.y = S.dash.y; f.m = S.dash.m; }
    go('all');
  }

  /* ================= ভিজিট যোগ ================= */
  var FIELDS = ['pblock', 'project_type', 'cblock', 'visit_time', 'details'];   // pblock → project_name, cblock → contact_name (যেমন লেখা তেমন)
  var FORM = null;   // না-সেভ করা লেখা: ট্যাব বদলালেও থাকে
  function blank() { return { pblock: '', project_type: '', cblock: '', visit_time: nowHM(), details: '', guests: [], ent_cost: '' }; }
  /* প্রত্যেকের নিজের ধারাবাহিক সিরিয়াল (ডাটাবেস নিজেই বসায়; এখানে শুধু আগাম দেখানো) */
  function nextSerial() { return (S.sub || []).filter(function (v) { return v.user_id === ME.id; }).concat(S.drafts, S.mine).reduce(function (m, v) { return Math.max(m, Number(v.serial) || 0); }, 0) + 1; }
  function field(k, label, o) {
    o = o || {};
    var a = ' id="f_' + k + '" data-f="' + k + '" data-scs-lib="no" maxlength="' + (o.area ? 4000 : 300) + '" autocomplete="' + (o.contact ? 'tel' : 'off') + '"' + (o.contact ? ' data-scs-nocontact' : '') + (o.list ? ' list="' + o.list + '"' : '');
    if (o.contact) return '<div class="' + (o.cls || '') + '">' + lbl(label) + '<div class="flex items-center gap-1.5"><input type="tel"' + a + ' value="' + h(FORM[k]) + '" inputmode="tel" class="' + inputCls() + '" /><button type="button" data-act="pickct" class="' + BI + ' shrink-0" style="padding:8px 10px;font-size:15px;line-height:1" title="' + T('Take the number from your phone contacts', 'ফোনের কন্টাক্ট থেকে নাম্বার নিন') + '">📇</button></div></div>';
    if (o.select) return '<div class="' + (o.cls || '') + '">' + lbl(label + (o.req ? ' <span class="text-pink-600">*</span>' : '')) + '<select id="f_' + k + '" data-f="' + k + '" class="' + inputCls() + '"><option value="">' + T('— Select —', '— বাছুন —') + '</option>' + o.select.map(function (x) { return '<option value="' + x[0] + '"' + (FORM[k] === x[0] ? ' selected' : '') + '>' + T(x[0], x[1]) + '</option>'; }).join('') + '</select></div>';
    var inp = o.area ? '<textarea' + a + ' rows="4" class="' + inputCls() + '">' + h(FORM[k]) + '</textarea>' : '<input type="' + (o.type || 'text') + '"' + a + ' value="' + h(FORM[k]) + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + ' class="' + inputCls() + '" />';
    return '<div class="' + (o.cls || '') + '">' + lbl(label + (o.req ? ' <span class="text-pink-600">*</span>' : '')) + inp + '</div>';
  }
  function addShell() {
    if (!FORM) FORM = blank();
    var p = person({ user_id: ME.id });
    return '<div class="' + BOX + ' px-2.5 py-2"><div class="flex flex-wrap items-center gap-2">' + avatar(p) + '<div class="min-w-0 mr-auto"><div class="text-sm font-black">' + h(p.name) + '</div><div class="text-[11px] text-slate-500 dark:text-slate-400">' + h([p.desig, p.emp].filter(Boolean).join(' · ') || T('Visitor', 'ভিজিটর')) + '</div></div>' +
      shifter('day', niceDay(formDay())) + '<input type="date" data-x="day" data-cal value="' + formDay() + '" max="' + today() + '" class="' + SEL + '" /></div></div>' +
      '<form id="form" class="' + BOX + ' px-2.5 py-2" autocomplete="off"><div class="flex items-center gap-1.5 mb-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><span id="ftitle" class="text-[11px] font-bold text-slate-700 dark:text-slate-200"></span></div><div class="dv-form">' +
      '<div class="s2">' + lbl(T('Serial No (auto)', 'সিরিয়াল (অটো)')) + '<div id="autosl" class="dv-autosl"></div></div>' +
      field('project_type', T('Project Type', 'প্রজেক্টের ধরন'), { cls: 's6', select: PTYPES, req: true }) +
      field('visit_time', T('Visiting Time', 'ভিজিটের সময়'), { type: 'time' }) +
      blockField('pblock', T('Project Name & Address', 'প্রজেক্টের নাম ও ঠিকানা'), 'M/S Khalek Enterprise.\nDhonuhaji Road, Painadi,\nSiddhirgonj, Narayanganj.', true) +
      blockField('cblock', T('Contact Person: Name, Designation & Mobile', 'কন্টাক্ট পারসন: নাম, পদবি ও মোবাইল'), 'M.D\nMd. Helal Uddin\n01766-115566') + '<div id="phsug" class="s12"></div>' +
      field('details', T('What happened there', 'সেখানে গিয়ে কী হলো'), { cls: 's12', area: true }) +
      '</div>' + entHtml() + '<datalist id="dlProj"></datalist><datalist id="dlAddr"></datalist><div class="flex flex-wrap justify-end gap-2 mt-2"><button type="button" data-act="clear" class="' + BO + '">' + T('Clear', 'মুছে নতুন') + '</button><button type="submit" id="save" class="' + BP + '"></button></div></form>' +
      '<div id="dayline"></div><div id="list" class="space-y-2"></div>';
  }
  /** বড় লেখার ঘর: যা লিখবেন / পেস্ট করবেন ঠিক সেভাবেই সেভ ও রিপোর্টে দেখাবে (অ্যাপ নিজে ভাগ করে না) */
  function blockField(k, label, ph, req) {
    var ct = k === 'cblock';
    return '<div class="s6">' + lbl(label + (req ? ' <span class="text-pink-600">*</span>' : '')) + '<div class="flex items-start gap-1.5"><textarea id="f_' + k + '" data-f="' + k + '" data-scs-lib="no" data-scs-nocontact maxlength="1500" rows="4" autocomplete="off" placeholder="' + h(ph) + '" class="' + inputCls() + '">' + h(FORM[k]) + '</textarea>' +
      (ct ? '<button type="button" data-act="pickct" class="' + BI + ' shrink-0" style="padding:8px 10px;font-size:15px;line-height:1" title="' + T('Add a number from your phone contacts', 'ফোনের কন্টাক্ট থেকে নাম্বার যোগ করুন') + '">📇</button><input type="tel" id="f_pickbuf" data-scs-nocontact autocomplete="tel" tabindex="-1" aria-hidden="true" style="position:absolute;width:1px;height:1px;opacity:0;pointer-events:none" />' : '') + '</div></div>';
  }
  /* ---------- ফোন নাম্বার দিলে আগের রিপোর্টের প্রজেক্ট / ঠিকানা ইত্যাদি দেখানো ও বসানো ---------- */
  function phoneKey(s) { var d = String(s || '').replace(/[০-৯]/g, function (c) { return '০১২৩৪৫৬৭৮৯'.indexOf(c); }).replace(/\D/g, ''); return d.replace(/^(00)?88(?=01)/, ''); }
  /** ঘর ২ এ লেখা যেকোনো নম্বর আগের কোনো রিপোর্টে থাকলে সেই রিপোর্টের দুই ঘর দেখায় */
  function suggestFor(text) {
    var keys = phonesIn(text).map(phoneKey).filter(function (d) { return d.length >= 7; }); if (!keys.length) return [];
    var seen = {}, out = [];
    var all = (S.sub || []).concat(S.drafts || [], S.mine || []).filter(function (v) { return v.project_name && (!S.edit || v.id !== S.edit.id); }).sort(function (a, b) { return String(b.visit_date).localeCompare(String(a.visit_date)); });
    all.forEach(function (v) {
      var mine = phonesIn(conBlock(v) + ' ' + (v.contact_mobile || '')).map(phoneKey);
      var hit = keys.some(function (d) { return mine.some(function (s) { return s === d || (d.length < 11 && s.indexOf(d) === 0); }); }); if (!hit) return;
      var g = { pblock: projBlock(v), cblock: conBlock(v), project_type: v.project_type || '', day: v.visit_date };
      var key = norm(g.pblock) + '|' + norm(g.cblock); if (seen[key]) return; seen[key] = 1;
      out.push(g);
    });
    return out.slice(0, 6);
  }
  var onlyPhones = function (s) { return !String(s || '').replace(PH_RE, '').replace(/[\s,;\/]+/g, ''); };
  function useSug(g) {
    FORM.pblock = g.pblock; if (onlyPhones(FORM.cblock)) FORM.cblock = g.cblock;
    if (!FORM.project_type && g.project_type) FORM.project_type = g.project_type;
  }
  function paintSug(afterPick, typed) {
    var box = $('phsug'); if (!box) return;
    var list = afterPick ? [] : suggestFor(FORM.cblock); S.sug = list;
    // একটাই মিল, নতুন ভিজিট আর ঘর ১ ফাঁকা হলে নিজে থেকেই বসে; পরে চাইলে বদলানো যায়
    if (typed && list.length === 1 && !S.edit && !String(FORM.pblock || '').trim()) {
      useSug(list[0]); fillForm(); S.sug = [];
      box.innerHTML = '<div class="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">✓ ' + T('Filled from your earlier report of this number — you can edit.', 'এই নাম্বারের আগের রিপোর্ট থেকে বসেছে — চাইলে বদলান।') + '</div>'; return;
    }
    box.innerHTML = list.length ? '<div class="text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">' + T('Earlier reports with this number — tap to fill:', 'এই নাম্বারের আগের রিপোর্ট — চাপ দিলে ভরে যাবে:') + '</div><div class="flex flex-col gap-1">' + list.map(function (g, i) {
      return '<button type="button" data-act="sugpick" data-k="' + i + '" class="text-left px-2.5 py-1.5 rounded-xl border border-pink-200 dark:border-pink-900 bg-pink-50 dark:bg-pink-950/40 text-xs cursor-pointer"><div class="dv-blk"><b>' + h(g.pblock) + '</b></div><div class="dv-blk text-[10px] text-slate-500">' + h(g.cblock) + '\n' + h(niceDay(g.day)) + '</div></button>';
    }).join('') + '</div>' : '';
  }  /* সম্পাদনার সময় তারিখ বদলালে শুধু তারিখটাই বদলায় — লেখা মোছে না; সেভের সময় খসড়াটা নতুন তারিখে চলে যায় */
  function formDay() { return (S.edit && S.editDay) || S.day; }
  function formTitle() {
    if (!$('ftitle')) return;
    $('ftitle').textContent = S.edit ? T('Edit visit', 'ভিজিট সংশোধন') + ' — ' + niceDay(formDay()) : T('New Visit', 'নতুন ভিজিট') + ' — ' + niceDay(S.day);
    if ($('autosl')) $('autosl').textContent = S.edit ? S.edit.serial : (S.sub ? nextSerial() : '…');
    $('save').innerHTML = ic('check') + '<span>' + (S.edit ? T('Save changes', 'পরিবর্তন সেভ করুন') : T('Save visit', 'ভিজিট সেভ করুন')) + '</span>';
  }
  function fillForm() { FIELDS.forEach(function (k) { var el = $('f_' + k); if (el) el.value = FORM[k] == null ? '' : FORM[k]; }); var c = $('f_ent_cost'); if (c) c.value = FORM.ent_cost || ''; paintGuests(); formTitle(); }
  function entHtml() {
    return '<fieldset class="dv-entf"><legend>' + T('Present at the visit & entertainment cost', 'ভিজিটে উপস্থিত ব্যক্তি ও আপ্যায়ন খরচ') + '</legend><div id="guestbox">' + guestRows() + '</div>' +
      '<div class="dv-addg">' + ROLES.map(function (r) { return '<button type="button" data-act="gadd" data-k="' + r[0] + '" class="' + BO + '">+ ' + T(r[0], r[1]) + '</button>'; }).join('') + '</div>' +
      '<div class="dv-costin">' + lbl(T('Total cost (tea, pan, biri, snacks etc.) ৳', 'মোট খরচ (চা, পান, বিড়ি, নাস্তা ইত্যাদি) ৳')) + '<input type="number" id="f_ent_cost" data-f="ent_cost" data-scs-lib="no" min="0" step="any" inputmode="decimal" value="' + h(FORM.ent_cost || '') + '" placeholder="0" class="' + inputCls() + '" /></div></fieldset>';
  }
  function guestRows() {
    return (FORM.guests || []).map(function (g, i) {
      return '<div class="dv-gr"><select data-g="' + i + '" data-gf="role" class="' + SEL + '">' + ROLES.map(function (r) { return '<option value="' + r[0] + '"' + (g.role === r[0] ? ' selected' : '') + '>' + T(r[0], r[1]) + '</option>'; }).join('') + '</select>' +
        '<input type="text" data-g="' + i + '" data-gf="name" data-scs-lib="no" maxlength="120" autocomplete="off" value="' + h(g.name) + '" placeholder="' + T('Name', 'নাম') + '" class="' + inputCls() + '" />' +
        '<button type="button" data-act="gdel" data-k="' + i + '" class="' + BI + '" title="' + T('Remove', 'বাদ দিন') + '">' + ic('x') + '</button></div>';
    }).join('');
  }
  function paintGuests() { var b = $('guestbox'); if (b) b.innerHTML = guestRows(); }
  function paintAdd() {
    if (!$('list')) return;
    formTitle();
    var uniq = function (k) { var s = {}; (S.sub || []).filter(function (v) { return v.user_id === ME.id; }).concat(S.drafts, S.mine).forEach(function (v) { if (v[k]) s[v[k]] = 1; }); return Object.keys(s).sort().map(function (x) { return '<option value="' + h(x) + '">'; }).join(''); };

    var dr = S.mine.filter(function (v) { return v.status === 'Draft'; }).length;
    $('dayline').innerHTML = '<div class="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white"><span class="text-[11px] font-bold uppercase">' + T('Visits of the day', 'এই দিনের ভিজিট') + '</span><span class="text-[11px] px-1.5 py-0.5 rounded-md bg-white/10 font-bold">' + h(niceDay(S.day)) + '</span><span class="ml-auto font-mono font-black text-lg">' + S.mine.length + '</span><span class="text-[11px] font-bold">' + dr + ' ' + T('draft', 'খসড়া') + ' · ' + (S.mine.length - dr) + ' ' + T('submitted', 'সাবমিট') + '</span>' +
      (dr ? '<button type="button" data-act="submit" data-d="' + S.day + '" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">' + ic('check') + T('Submit this day’s report', 'এই দিনের রিপোর্ট সাবমিট') + '</button>' : '') + '</div>';
    $('list').innerHTML = S.mine.length ? dayGroups(S.mine).map(function (g) { return dayCard(g, ownActions); }).join('') : empty(T('No visit saved for this day. Fill in the form above and press “Save visit”.', 'এই দিনে কোনো ভিজিট সেভ করা নেই। উপরের ফর্ম পূরণ করে “ভিজিট সেভ করুন” চাপুন।'));
    paintSug();
  }
  var BI = 'p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-pink-600 hover:border-pink-400 cursor-pointer';
  function ownActions(v) {
    if (v.status !== 'Draft') return canDel() ? adminBtns(v) : '<span class="text-slate-400" title="' + T('Submitted — locked', 'সাবমিট হয়েছে — লক') + '">' + ic('lock') + '</span>';
    var edit = '<button type="button" data-act="edit" data-id="' + h(v.id) + '" class="' + BI + '" title="' + T('Edit', 'সংশোধন') + '">' + ic('pencil') + '</button>';
    if (v.returned_at && SCS.role !== 'admin') return edit;   // ফেরত আসা রিপোর্ট: শুধু সংশোধন করে আবার সাবমিট
    return edit + '<button type="button" data-scsdel data-act="del" data-id="' + h(v.id) + '" class="' + BI + '" title="' + T('Delete', 'ডিলিট') + '">' + ic('trash') + '</button>';
  }
  /* সাবমিট করা ভিজিট ডিলিট / ফেরত দিতে পারে কে */
  function canDel() { return SCS.role === 'admin' && !!(EMBED || (SCS.me && SCS.me.isSuper) || (S.tab === 'adm' && S.admOpen)); }
  function adminBtns(v) { return '<button type="button" data-act="reopen" data-id="' + h(v.id) + '" class="' + BO + '">' + ic('back') + T('Send back', 'ফেরত দিন') + '</button><button type="button" data-scsdel data-act="admdel" data-id="' + h(v.id) + '" class="' + BO + ' dv-del">' + ic('trash') + T('Delete', 'ডিলিট') + '</button>'; }
  function paintDrafts() {
    var box = $('draftbox'); if (!box) return;
    if (!S.drafts.length) { box.innerHTML = empty(T('No saved draft. Everything is submitted.', 'কোনো খসড়া নেই। সব সাবমিট হয়েছে।')); return; }
    var days = {}; S.drafts.forEach(function (v) { (days[v.visit_date] = days[v.visit_date] || []).push(v); });
    box.innerHTML = Object.keys(days).sort().reverse().map(function (d) {
      return '<div class="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white"><span class="text-[11px] font-bold">' + h(niceDay(d)) + '</span><span class="text-[11px] px-1.5 py-0.5 rounded-md bg-amber-500 font-bold">' + days[d].length + ' ' + T('draft', 'খসড়া') + '</span><button type="button" data-act="submit" data-d="' + d + '" class="ml-auto px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">' + ic('check') + T('Submit', 'সাবমিট') + '</button></div>' +
        days[d].map(function (v) { return visitCard(v, ownActions(v)); }).join('');
    }).join('');
  }
  /* ---------- v70: উপস্থিত ব্যক্তি ও আপ্যায়ন খরচ ---------- */
  var ROLES = [['Engineer', 'ইঞ্জিনিয়ার'], ['Contractor', 'কন্ট্রাক্টর'], ['Owner', 'ওনার'], ['Other', 'অন্যান্য']];
  function roleName(r) { var x = ROLES.filter(function (a) { return a[0] === r; })[0]; return x ? T(x[0], x[1]) : (r || ''); }
  function guestsOf(v) { return Array.isArray(v.guests) ? v.guests.filter(function (g) { return g && (g.name || g.role); }) : []; }
  function guestText(v) { return guestsOf(v).map(function (g) { return (g.name || '—') + (g.role ? ' (' + roleName(g.role) + ')' : ''); }).join(', '); }
  function costOf(v) { return Number(v.ent_cost) || 0; }
  function sumCost(rows) { return Math.round(rows.reduce(function (n, v) { return n + costOf(v); }, 0) * 100) / 100; }
  function money(n) { return '৳ ' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 }); }
  function weekday(day) { return day ? new Date(day + 'T12:00:00Z').toLocaleDateString(loc(), { weekday: 'long', timeZone: 'UTC' }) : ''; }
  /* একই ব্যক্তির একই দিনের ভিজিট একসাথে; দলের ক্রম = বাছাই করা সাজানোর ক্রম, দলের ভেতরে সিরিয়াল অনুযায়ী */
  function dayGroups(rows) {
    var m = new Map();
    rows.forEach(function (v) { var k = v.user_id + '|' + v.visit_date; if (!m.has(k)) m.set(k, []); m.get(k).push(v); });
    return Array.from(m.values()).map(function (g) { return g.sort(function (a, b) { return a.serial - b.serial || String(a.visit_time).localeCompare(String(b.visit_time)); }); });
  }
  /* ---------- v71: পড়া / গৃহীত চিহ্ন ---------- */
  function seenTitle(v) { return h(T('Read & accepted', 'পড়া ও গৃহীত') + (v.read_by_name ? ' — ' + v.read_by_name : '') + (v.read_at ? ', ' + new Date(v.read_at).toLocaleString(loc(), { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '')); }
  function seenState(g) {
    var sent = g.filter(function (v) { return v.status === 'Submitted'; });
    if (!sent.length) return '';
    var un = sent.filter(function (v) { return !v.read_at; });
    if (!un.length) return '<span class="dv-seen" title="' + seenTitle(sent[0]) + '">✓✓ ' + T('Accepted', 'গৃহীত') + '</span>';
    if (SCS.role === 'admin') return '<button type="button" data-act="markread" data-id="' + h(un.map(function (v) { return v.id; }).join(',')) + '" class="dv-mark no-print">✓ ' + T('Mark as read / Accept', 'পড়েছি / গ্রহণ করলাম') + '</button>';
    return '<span class="dv-wait" title="' + T('Not read yet', 'এখনো পড়া হয়নি') + '">○ ' + T('Not read', 'পড়া হয়নি') + '</span>';
  }
  function markRead(ids) {
    if (SCS.role !== 'admin' || S.busy) return;
    S.busy = true;
    q(sb.rpc('visit_mark_read', { p_ids: ids.split(',') })).then(function () {
      SCS.toast(T('Marked as read', 'পড়া হিসেবে চিহ্নিত হলো'));
      return refresh();
    }).catch(function (e) {
      if (/visit_mark_read/.test(SCS.err(e) + ' ' + ((e && e.message) || ''))) SCS.toast(T('Database update is pending. Run the new SQL (Admin Console).', 'ডাটাবেস আপডেট বাকি। নতুন SQL চালান (Admin Console)।'));
      else fail(e);
    }).then(function () { S.busy = false; });
  }
  function visitBlock(v, actions) {
    var dr = v.status === 'Draft', gs = guestsOf(v), cost = costOf(v);
    var cell = function (label, val, cls) { return '<div class="dv-c ' + (cls || '') + '"><span>' + label + '</span><b>' + (val || '<i>—</i>') + '</b></div>'; };

    return '<div class="dv-v"><div class="dv-vh"><span class="dv-no" title="' + T('Serial', 'সিরিয়াল') + '">' + h(v.serial) + '</span><div class="dv-pn"><span>' + T('Project', 'প্রজেক্ট') + '</span><b>' + h(projName(v)) + '</b></div>' + (v.project_type ? chip(ptLabel(v.project_type), 'bg-sky-100 text-sky-700') : '') +
      '<span class="dv-time">' + (v.visit_time ? h(time12(v.visit_time)) : '') + '</span>' + (dr ? (v.returned_at ? chip(T('Sent back — correct & resubmit', 'ফেরত এসেছে — ঠিক করে আবার সাবমিট করুন'), 'bg-rose-100 text-rose-700') : chip(T('Draft', 'খসড়া'), 'bg-amber-100 text-amber-700')) : '') + (v.read_at ? '<span class="dv-seen" title="' + seenTitle(v) + '">✓</span>' : '') + (actions ? '<span class="dv-acts no-print">' + actions + '</span>' : '') + '</div>' +
      '<div class="dv-g dv-g2">' + cell(T('Project Name & Address', 'প্রজেক্টের নাম ও ঠিকানা'), blockHtml(projBlock(v))) +
      cell(T('Contact Person: Name, Designation & Mobile', 'কন্টাক্ট পারসন: নাম, পদবি ও মোবাইল'), blockHtml(conBlock(v), true)) + '</div>' +
      (v.details ? '<div class="dv-note"><span>' + T('What happened', 'কী হলো') + '</span><p class="dv-pre">' + h(v.details) + '</p></div>' : '') +
      (gs.length || cost ? '<div class="dv-ent"><div><span>' + T('Present', 'উপস্থিত ছিলেন') + '</span>' + (gs.length ? gs.map(function (g) { return '<em>' + h(g.name || '—') + (g.role ? ' <small>' + h(roleName(g.role)) + '</small>' : '') + '</em>'; }).join('') : '<i>—</i>') + '</div><div class="dv-amt"><span>' + T('Entertainment cost', 'আপ্যায়ন খরচ') + '</span><b>' + money(cost) + '</b></div></div>' : '') +
      '</div>';
  }
  function dayCard(g, actionsFor) {
    var v = g[0], p = person(v), total = sumCost(g);
    return '<section class="dv-day ' + BOX + '"><header>' + avatar(p) + '<div class="dv-who"><b>' + h(p.name) + '</b><small>' + h([p.desig, p.emp].filter(Boolean).join(' · ') || T('Visitor', 'ভিজিটর')) + '</small></div>' +
      '<div class="dv-dt"><b>' + h(niceDay(v.visit_date)) + '</b><small>' + h(weekday(v.visit_date)) + '</small></div>' +
      '<span class="dv-pill">' + g.length + ' ' + T('visit(s)', 'টি ভিজিট') + '</span>' + (total ? '<span class="dv-pill cost">' + money(total) + '</span>' : '') + seenState(g) +
      '<button type="button" data-act="dayprint" data-id="' + h(v.user_id + '|' + v.visit_date) + '" class="' + BI + ' no-print" title="' + T('Print this day', 'এই দিনের রিপোর্ট প্রিন্ট') + '">' + ic('print') + '</button></header>' +
      g.map(function (x) { return visitBlock(x, actionsFor ? actionsFor(x) : ''); }).join('') + '</section>';
  }
  function visitCard(v, actions) { return '<div class="dv-day one ' + BOX + '">' + visitBlock(v, actions) + '</div>'; }
  function setDay(d) {
    if (!d || d > today()) return;
    if (S.edit) { S.editDay = d; render(); return; }   // খসড়া সম্পাদনা: লেখা থাকে, শুধু তারিখ বদলায়
    S.day = d; S.mine = []; render(); refresh();
  }
  function dirtyForm() { return FORM && (['pblock', 'cblock', 'details', 'ent_cost'].some(function (k) { return String(FORM[k] || '').trim(); }) || (FORM.guests || []).some(function (g) { return String(g.name || '').trim(); })); }
  function save() {
    if (S.busy) return;
    var row = {};
    var val = function (k) { return String(FORM[k] == null ? '' : FORM[k]).replace(/\r/g, '').replace(/[ \t]+$/gm, '').trim(); };
    /* যেমন লেখা তেমন সেভ: ঘর ১ → project_name, ঘর ২ → contact_name; মোবাইল নম্বরগুলো শুধু খোঁজার জন্য contact_mobile এ */
    row = { project_name: val('pblock'), address: '', visit_area: '', contact_name: val('cblock'), contact_designation: '', contact_mobile: phonesIn(val('cblock')).join(', '), project_type: val('project_type'), visit_time: val('visit_time'), details: val('details') };
    if (!row.project_name) { SCS.toast(T('Enter the project name & address.', 'প্রজেক্টের নাম ও ঠিকানা দিন।')); $('f_pblock').focus(); return; }
    if (!row.project_type) { SCS.toast(T('Select the project type (Industry / Private Project / Other).', 'প্রজেক্টের ধরন বাছুন (ইন্ডাস্ট্রি / প্রাইভেট প্রজেক্ট / অন্যান্য)।')); $('f_project_type').focus(); return; }
    if (S.edit && S.editDay && S.editDay !== S.edit.visit_date) row.visit_date = S.editDay;
    if (!S.edit) row.serial = nextSerial();    var guests = (FORM.guests || []).map(function (g) { return { role: g.role || 'Other', name: String(g.name || '').trim() }; }).filter(function (g) { return g.name; });
    var cost = Math.max(0, Math.round((parseFloat(FORM.ent_cost) || 0) * 100) / 100);
    if (guests.length || cost || (S.edit && (guestsOf(S.edit).length || costOf(S.edit)))) { row.guests = guests; row.ent_cost = cost; }
    S.busy = true; $('save').disabled = true;
    var job = S.edit ? q(sb.from(TB).update(row).eq('id', S.edit.id).eq('status', 'Draft'))
      : q(sb.from(TB).insert(Object.assign({ user_id: ME.id, visit_date: S.day, status: 'Draft', visitor_name: ME.name }, row)));
    job.then(function () {
      if (S.edit && row.visit_date && row.visit_date !== S.day) { S.day = row.visit_date; S.mine = []; }
      S.edit = null; S.editDay = null; FORM = blank(); render();
      SCS.toast(T('Saved. Submit at the end of the day.', 'সেভ হয়েছে। দিন শেষে সাবমিট করবেন।'));
      return refresh();
    }).catch(function (e) {
      if (/guests|ent_cost|project_type/.test(SCS.err(e) + ' ' + ((e && e.message) || ''))) SCS.toast(T('Not saved: the database update is pending. Ask the admin to run the new SQL (Admin Console).', 'সেভ হয়নি: ডাটাবেস আপডেট বাকি। অ্যাডমিনকে নতুন SQL চালাতে বলুন (Admin Console)।'));
      else fail(e);
    }).then(function () { S.busy = false; if ($('save')) $('save').disabled = false; });
  }
  function submitDay(day) {
    if (day === S.day && S.addTab === 'edit' && dirtyForm()) { SCS.toast(T('The form has unsaved writing. Save the visit or press Clear first.', 'ফর্মে সেভ না করা লেখা আছে। আগে ভিজিট সেভ করুন অথবা “মুছে নতুন” চাপুন।')); return; }
    var n = S.drafts.filter(function (v) { return v.visit_date === day; }).length;
    SCS.confirmBox(T('Submit the report?', 'রিপোর্ট সাবমিট করবেন?'), n + ' ' + T('visit(s) of ', 'টি ভিজিট, ') + niceDay(day) + T('. After submitting, everyone can see them and they cannot be changed.', '। সাবমিটের পর সবাই দেখতে পাবে, আর বদলানো যাবে না।'), T('Yes, submit', 'হ্যাঁ, সাবমিট করুন')).then(function (ok) {
      if (!ok || S.busy) return;
      S.busy = true;
      q(sb.rpc('visit_submit', { p_date: day })).then(function (count) {
        SCS.toast(T('Submitted to All Visit Reports', 'সব ভিজিট রিপোর্টে সাবমিট হয়েছে'));
        notify('daily-report.submitted', 'Daily visit report: ' + ME.name, (Number(count) || n) + ' visit(s) · ' + niceDay(day), null);
        return refresh();
      }).catch(fail).then(function () { S.busy = false; });
    });
  }
  function notify(ev, title, body, target) {
    try {
      Promise.resolve(sb.rpc('scs_app_notify', { p_app: APP, p_event: ev, p_title: title, p_body: body, p_url: '/apps/' + APP + '/', p_target: target }))
        .then(function () { if (SCS.push && SCS.push.dispatch) SCS.push.dispatch(); }, function () {});
    } catch (e) {}
  }

  /* ================= সব ভিজিট রিপোর্ট (আর অ্যাডমিন) ================= */
  var SORTS = [['new', 'Newest first', 'নতুন আগে'], ['old', 'Oldest first', 'পুরনো আগে'], ['sl', 'Serial 1 → 9', 'সিরিয়াল ১ → ৯'], ['slr', 'Serial 9 → 1', 'সিরিয়াল ৯ → ১'], ['an', 'Visitor A → Z', 'ভিজিটর A → Z'], ['za', 'Visitor Z → A', 'ভিজিটর Z → A'], ['pa', 'Project A → Z', 'প্রজেক্ট A → Z'], ['pz', 'Project Z → A', 'প্রজেক্ট Z → A']];
  function when(v) { return v.visit_date + ' ' + (v.visit_time || '00:00') + ' ' + ('00000' + v.serial).slice(-5); }
  function cmp(a, b) { return String(a).localeCompare(String(b), ['en', 'bn'], { sensitivity: 'base', numeric: true }); }
  function sortRows(rows, s) {
    var newest = function (a, b) { return cmp(when(b), when(a)); };
    var f = {
      new: newest, old: function (a, b) { return -newest(a, b); },
      sl: function (a, b) { return a.serial - b.serial || newest(a, b); }, slr: function (a, b) { return b.serial - a.serial || newest(a, b); },
      an: function (a, b) { return cmp(person(a).name, person(b).name) || newest(a, b); }, za: function (a, b) { return cmp(person(b).name, person(a).name) || newest(a, b); },
      pa: function (a, b) { return cmp(a.project_name, b.project_name) || newest(a, b); }, pz: function (a, b) { return cmp(b.project_name, a.project_name) || newest(a, b); }
    }[s] || newest;
    return rows.slice().sort(f);
  }
  function cur() { return S.tab === 'adm' ? S.adm : S.all; }
  function rangeOf(f) {
    if (f.mode === 'date') return { from: f.date, to: f.date, label: niceDay(f.date) };
    if (f.mode === 'range') return { from: f.from, to: f.to, label: niceDay(f.from) + ' — ' + niceDay(f.to) };
    if (f.mode === 'year') return f.mon ? { from: f.y + '-' + pad(f.mon) + '-01', to: f.y + '-' + pad(f.mon) + '-31', label: monthName(f.mon) + ' ' + yearText(f.y) } : { from: f.y + '-01-01', to: f.y + '-12-31', label: T('Full year', 'পুরো বছর') + ' ' + yearText(f.y) };
    if (f.mode === 'lifetime') return { from: '0000-00-00', to: '9999-99-99', label: T('Lifetime', 'সর্বমোট') };
    return { from: f.y + '-' + pad(f.m) + '-01', to: f.y + '-' + pad(f.m) + '-31', label: monthName(f.m) + ' ' + yearText(f.y) };
  }
  function filtered(f) {
    var r = rangeOf(f), s = String(f.q || '').trim().toLowerCase();
    return inRange(S.sub || [], r.from, r.to).filter(function (v) {
      if (f.who && v.user_id !== f.who) return false;
      if (!s) return true;
      return [v.serial, v.project_name, v.address, v.contact_name, v.read_at ? 'accepted গৃহীত' : '', v.contact_designation, v.contact_mobile, v.visit_area, v.details, guestText(v), person(v).name].join(' ').toLowerCase().indexOf(s) >= 0;
    });
  }
  function whoOptions(f) {
    var m = {};
    (S.sub || []).forEach(function (v) { m[v.user_id] = person(v).name; });
    if (f.who && !m[f.who]) m[f.who] = (PEOPLE[f.who] || {}).full_name || '—';
    return '<option value="">' + T('All visitors', 'সব ভিজিটর') + '</option>' + Object.keys(m).sort(function (a, b) { return cmp(m[a], m[b]); }).map(function (id) { return '<option value="' + h(id) + '"' + (f.who === id ? ' selected' : '') + '>' + h(m[id]) + '</option>'; }).join('');
  }
  function toolsHtml(f, rows) {
    var r = rangeOf(f), adm = S.tab === 'adm';
    var dateInp = function (x, v) { return '<input type="date" data-cal data-x="' + x + '" value="' + v + '" class="' + SEL + '" />'; };
    var pick = '';
    if (f.mode === 'date') pick = shifter('fshift', r.label) + dateInp('date', f.date);
    else if (f.mode === 'range') pick = dateInp('from', f.from) + '<span class="text-[11px] text-slate-400">—</span>' + dateInp('to', f.to);
    else if (f.mode === 'month') pick = shifter('fshift', r.label) + '<select data-x="m" class="' + SEL + '">' + monthOptions(f.m) + '</select><select data-x="y" class="' + SEL + '">' + yearOptions(f.y) + '</select>';
    else if (f.mode === 'year') pick = shifter('fshift', yearText(f.y)) + '<select data-x="y" class="' + SEL + '">' + yearOptions(f.y) + '</select>';
    var months = '';
    if (f.mode === 'year') {
      var yr = inRange(S.sub || [], f.y + '-01-01', f.y + '-12-31').filter(function (v) { return !f.who || v.user_id === f.who; });
      var list = [[0, T('Full year', 'পুরো বছর'), yr.length]];
      for (var m = 1; m <= 12; m++) list.push([m, monthName(m, true), yr.filter(function (v) { return +v.visit_date.slice(5, 7) === m; }).length]);
      months = '<div class="flex flex-wrap gap-1.5">' + list.map(function (x) { return '<button type="button" data-act="fmon" data-k="' + x[0] + '" class="px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer border ' + (f.mon === x[0] ? 'bg-pink-600 text-white border-pink-600' : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700') + '">' + x[1] + ' <span class="opacity-70">(' + x[2] + ')</span></button>'; }).join('') + '</div>';
    }
    return '<div class="no-print ' + BOX + ' p-2 space-y-1.5"><div class="flex flex-wrap items-center gap-1.5">' +
      boxTitle(adm ? T('ADMIN — SUBMITTED VISITS', 'অ্যাডমিন — সাবমিট করা ভিজিট') : T('ALL VISIT REPORTS', 'সব ভিজিট রিপোর্ট'), chip(rows.length) + chip(distinct(rows, K.proj) + ' ' + T('Projects', 'প্রজেক্ট'), 'bg-amber-100 text-amber-700') + chip(distinct(rows, K.who) + ' ' + T('Visitors', 'ভিজিটর'), 'bg-emerald-100 text-emerald-700')) +
      '<button type="button" data-act="print" class="flex items-center gap-1 px-2 py-1 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-bold cursor-pointer">' + ic('print') + T('Print / PDF', 'প্রিন্ট / PDF') + '</button><button type="button" data-act="csv" class="' + BO + '">' + ic('down') + T('Excel', 'এক্সেল') + '</button>' + '</div>' +
      darkBar(T('Total visits', 'মোট ভিজিট'), h(r.label), rows.length, T('Visits', 'ভিজিট')) +
      '<div class="flex flex-wrap items-center gap-1.5">' + seg('fmode', [['date', T('Date', 'তারিখ')], ['range', T('Date range', 'তারিখের সীমা')], ['month', T('Monthly', 'মাসিক')], ['year', T('Year', 'বছর')], ['lifetime', T('Lifetime', 'সর্বমোট')]], f.mode) + pick +
      (adm ? '' : seg('fview', [['cards', T('Cards', 'কার্ড')], ['table', T('Table', 'টেবিল')], ['count', T('Visit count', 'কার কয়টা ভিজিট')]], f.view)) + '</div>' + months +
      '<div class="flex flex-wrap items-center gap-1.5">' + ic('users', 'w-3.5 h-3.5 text-slate-400') + '<select data-x="who" class="' + SEL + ' dv-sel">' + whoOptions(f) + '</select><select data-x="sort" class="' + SEL + '">' + SORTS.map(function (s) { return '<option value="' + s[0] + '"' + (f.sort === s[0] ? ' selected' : '') + '>' + T(s[1], s[2]) + '</option>'; }).join('') + '</select></div>' +
      '<input type="search" data-x="q" data-scs-lib="no" value="' + h(f.q) + '" placeholder="' + T('Search project, address, person, area, serial…', 'প্রজেক্ট, ঠিকানা, ব্যক্তি, এরিয়া, সিরিয়াল খুঁজুন…') + '" class="' + inputCls() + '" /></div>';
  }
  function reportTable(rows) {
    return '<div class="dv-tw"><table class="dv-t dv-rt"><thead><tr><th class="c">' + T('Serial', 'সিরিয়াল') + '</th><th>' + T('Time', 'সময়') + '</th><th>' + T('Project Name & Address', 'প্রজেক্টের নাম ও ঠিকানা') + '</th><th>' + T('Contact Person: Name, Designation & Mobile', 'কন্টাক্ট পারসন: নাম, পদবি ও মোবাইল') + '</th><th>' + T('What happened', 'কী হলো') + '</th><th>' + T('Present', 'উপস্থিত') + '</th><th class="r">' + T('Cost', 'খরচ') + '</th></tr></thead><tbody>' +
      dayGroups(rows).map(function (g) {
        var p = person(g[0]), total = sumCost(g);
        return '<tr class="dv-grp"><td colspan="6"><div class="flex items-center gap-2">' + avatar(p, true) + '<b>' + h(p.name) + '</b><span>' + h([p.desig, p.emp].filter(Boolean).join(' · ')) + '</span><b>' + h(niceDay(g[0].visit_date) + ', ' + weekday(g[0].visit_date)) + '</b><span>' + g.length + ' ' + T('visit(s)', 'টি ভিজিট') + '</span>' + (g.every(function (v) { return v.read_at; }) ? '<span class="dv-seen">✓✓ ' + T('Accepted', 'গৃহীত') + '</span>' : '') + '</div></td><td class="r"><b>' + (total ? money(total) : '—') + '</b></td></tr>' +
          g.map(function (v, i) {
            /* v93: প্রতিটা দিনের রিপোর্টে সিরিয়াল ১, ২, ৩… ক্রমে */
            return '<tr><td class="c">' + (i + 1) + '</td><td style="white-space:nowrap">' + h(time12(v.visit_time)) + '</td><td>' + blockHtml(projBlock(v)) + '</td><td>' + blockHtml(conBlock(v), true) + '</td><td><div class="dv-pre" style="min-width:140px">' + h(v.details) + '</div></td><td>' + h(guestText(v)) + '</td><td class="r">' + (costOf(v) ? money(costOf(v)) : '') + '</td></tr>';
          }).join('');
      }).join('') + '<tr class="dv-tot"><td colspan="6">' + T('Total', 'মোট') + ' — ' + rows.length + ' ' + T('visit(s)', 'টি ভিজিট') + '</td><td class="r">' + money(sumCost(rows)) + '</td></tr></tbody></table></div>';
  }
  /* v71: কোন দিনে কার কয়টা ভিজিট */
  function countTable(rows) {
    var days = Object.keys(rows.reduce(function (m, v) { m[v.visit_date] = 1; return m; }, {})).sort();
    var ppl = group(rows, K.who);
    var name = function (g) { var p = person(g[0]); return '<b>' + h(p.name) + '</b>' + (p.desig ? ' <small>' + h(p.desig) + '</small>' : ''); };
    var of = function (list, d) { return list.filter(function (v) { return v.visit_date === d; }).length; };
    if (days.length <= 31) {
      return '<div class="dv-tw"><table class="dv-t dv-cnt"><thead><tr><th>' + T('Person', 'ব্যক্তি') + '</th>' + days.map(function (d) { return '<th class="c">' + h(new Date(d + 'T12:00:00Z').toLocaleDateString(loc(), { day: '2-digit', month: 'short', timeZone: 'UTC' })) + '</th>'; }).join('') + '<th class="c">' + T('Total', 'মোট') + '</th></tr></thead><tbody>' +
        ppl.map(function (g) { return '<tr><td>' + name(g) + '</td>' + days.map(function (d) { return '<td class="c">' + (of(g, d) || '—') + '</td>'; }).join('') + '<td class="c"><b>' + g.length + '</b></td></tr>'; }).join('') +
        '<tr class="dv-tot"><td>' + T('Total', 'মোট') + '</td>' + days.map(function (d) { return '<td class="c">' + of(rows, d) + '</td>'; }).join('') + '<td class="c">' + rows.length + '</td></tr></tbody></table></div>';
    }
    return '<div class="dv-tw"><table class="dv-t"><thead><tr><th>' + T('Date', 'তারিখ') + '</th><th>' + T('Person', 'ব্যক্তি') + '</th><th class="c">' + T('Visits', 'ভিজিট') + '</th></tr></thead><tbody>' +
      days.reverse().map(function (d) {
        var list = rows.filter(function (v) { return v.visit_date === d; });
        return '<tr class="dv-grp"><td colspan="2"><b>' + h(niceDay(d) + ', ' + weekday(d)) + '</b></td><td class="c"><b>' + list.length + '</b></td></tr>' +
          group(list, K.who).map(function (g) { return '<tr><td></td><td>' + name(g) + '</td><td class="c">' + g.length + '</td></tr>'; }).join('');
      }).join('') + '<tr class="dv-tot"><td colspan="2">' + T('Total', 'মোট') + '</td><td class="c">' + rows.length + '</td></tr></tbody></table></div>';
  }
  function paintList() {
    if (!$('list')) return;
    var f = cur(), rows = sortRows(filtered(f), f.sort), a = document.activeElement;
    // ফিল্টারে লিখছেন / বাছছেন তখন উপরের অংশ নতুন করে আঁকা হয় না
    if (!(a && $('tools').contains(a) && /^(INPUT|SELECT)$/.test(a.tagName))) $('tools').innerHTML = toolsHtml(f, rows);
    paintRows(rows);
  }
  function paintRows(rows) {
    var f = cur(); rows = rows || sortRows(filtered(f), f.sort);
    var groups = dayGroups(rows), shown = [], n = 0, gi = 0;
    while (gi < groups.length && n < f.max) { n += groups[gi].length; shown = shown.concat(groups[gi]); gi++; }
    var more = rows.length > shown.length ? '<div class="text-center"><button type="button" data-act="more" class="' + BO + '" style="display:inline-flex">' + T('Show more', 'আরও দেখান') + ' (' + (rows.length - shown.length) + ')</button></div>' : '';
    if (!rows.length) { $('list').innerHTML = empty(T('No data', 'কোনো ডাটা নেই')); return; }
    if (S.tab !== 'adm' && f.view === 'count') { $('list').innerHTML = '<div class="' + BOX + ' p-2">' + countTable(rows) + '</div>'; return; }
    if (S.tab !== 'adm' && f.view === 'table') { $('list').innerHTML = '<div class="' + BOX + ' p-2">' + reportTable(shown) + '</div>' + more; return; }
    var adm = canDel() ? adminBtns : null;
    $('list').innerHTML = dayGroups(shown).map(function (g) { return dayCard(g, adm); }).join('') + more;
  }

  /* ================= আপ্যায়ন খরচের সামারি (প্রত্যেক ব্যক্তির, মাস অনুযায়ী) ================= */
  function costRange() {
    var c = S.cost;
    if (c.mode === 'year') return { from: c.y + '-01-01', to: c.y + '-12-31', label: yearText(c.y) };
    if (c.mode === 'lifetime') return { from: '0000-00-00', to: '9999-99-99', label: T('Lifetime', 'সর্বমোট') };
    return { from: c.y + '-' + pad(c.m) + '-01', to: c.y + '-' + pad(c.m) + '-31', label: monthName(c.m) + ' ' + yearText(c.y) };
  }
  function costRows() { var r = costRange(); return inRange(S.sub || [], r.from, r.to).filter(function (v) { return costOf(v) > 0; }); }
  function costPeople(rows) { return group(rows, K.who).sort(function (a, b) { return sumCost(b) - sumCost(a); }); }
  function costTable(rows, forPrint) {
    var c = S.cost, ppl = costPeople(rows);
    var who = function (g) { var p = person(g[0]); return '<div class="flex items-center gap-2">' + avatar(p, true) + '<div><b>' + h(p.name) + '</b><div class="text-[10px] text-slate-400">' + h([p.desig, p.emp].filter(Boolean).join(' · ')) + '</div></div></div>'; };
    if (c.mode === 'year') {
      var ms = []; for (var m = 1; m <= 12; m++) ms.push(m);
      var of = function (list, mm) { return sumCost(list.filter(function (v) { return +v.visit_date.slice(5, 7) === mm; })); };
      var amt = function (x) { return x ? x.toLocaleString('en-IN') : '—'; };
      return '<div class="dv-tw"><table class="dv-t"><thead><tr><th>' + T('Person', 'ব্যক্তি') + '</th>' + ms.map(function (mm) { return '<th class="r">' + monthName(mm, true) + '</th>'; }).join('') + '<th class="r">' + T('Total ৳', 'মোট ৳') + '</th></tr></thead><tbody>' +
        ppl.map(function (g) { return '<tr><td>' + who(g) + '</td>' + ms.map(function (mm) { return '<td class="r">' + amt(of(g, mm)) + '</td>'; }).join('') + '<td class="r"><b>' + amt(sumCost(g)) + '</b></td></tr>'; }).join('') +
        '<tr class="dv-tot"><td>' + T('Total', 'মোট') + '</td>' + ms.map(function (mm) { return '<td class="r">' + amt(of(rows, mm)) + '</td>'; }).join('') + '<td class="r">' + amt(sumCost(rows)) + '</td></tr></tbody></table></div>';
    }
    return '<div class="dv-tw"><table class="dv-t"><thead><tr><th class="c">SL</th><th>' + T('Person', 'ব্যক্তি') + '</th><th class="c">' + T('Days', 'দিন') + '</th><th class="c">' + T('Visits with cost', 'খরচের ভিজিট') + '</th><th class="r">' + T('Total cost', 'মোট খরচ') + '</th></tr></thead><tbody>' +
      ppl.map(function (g, i) {
        var open = forPrint || c.open === g[0].user_id;
        return '<tr data-act="costopen" data-id="' + h(g[0].user_id) + '" style="cursor:pointer"><td class="c">' + (i + 1) + '</td><td>' + who(g) + '</td><td class="c">' + distinct(g, K.day) + '</td><td class="c">' + g.length + '</td><td class="r"><b>' + money(sumCost(g)) + '</b></td></tr>' +
          (open ? sortRows(g, 'old').map(function (v) { return '<tr class="dv-sub"><td></td><td colspan="3">' + h(niceDay(v.visit_date)) + ' · <b>' + h(projName(v)) + '</b>' + (guestText(v) ? ' · ' + h(guestText(v)) : '') + '</td><td class="r">' + money(costOf(v)) + '</td></tr>'; }).join('') : '');
      }).join('') + '<tr class="dv-tot"><td colspan="4">' + T('Grand total', 'সর্বমোট') + '</td><td class="r">' + money(sumCost(rows)) + '</td></tr></tbody></table></div>';
  }
  function paintCost() {
    var box = $('costbox'); if (!box) return;
    var c = S.cost, r = costRange(), rows = costRows();
    box.innerHTML = '<div class="no-print ' + BOX + ' p-2 flex flex-wrap items-center gap-1.5">' + boxTitle(T('ENTERTAINMENT COST — TOTAL SUMMARY', 'আপ্যায়ন খরচ — টোটাল সামারি')) +
      seg('costmode', [['month', T('Monthly', 'মাসিক')], ['year', T('Yearly', 'বার্ষিক')], ['lifetime', T('Lifetime', 'সর্বমোট')]], c.mode) + (c.mode === 'lifetime' ? '' : shifter('costshift', r.label)) +
      '<button type="button" data-act="costprint" class="flex items-center gap-1 px-2 py-1 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-bold cursor-pointer">' + ic('print') + T('Print / PDF', 'প্রিন্ট / PDF') + '</button></div>' +
      darkBar(T('Total cost', 'মোট খরচ'), h(r.label), money(sumCost(rows)), distinct(rows, K.who) + ' ' + T('person(s)', 'জন')) +
      (rows.length ? '<div class="' + BOX + ' p-2">' + costTable(rows) + (c.mode === 'year' ? '' : '<p class="text-[11px] text-slate-400 mt-1">' + T('Click a name to see the details. Only submitted visits are counted.', 'বিস্তারিত দেখতে নামে ক্লিক করুন। শুধু সাবমিট করা ভিজিট ধরা হয়।') + '</p>') + '</div>' : empty(T('No entertainment cost in this period.', 'এই সময়ে কোনো আপ্যায়ন খরচ নেই।')));
  }
  /* ================= ক্লায়েন্ট লিস্ট (সাবমিট করা রিপোর্ট থেকে): ইন্ডাস্ট্রি · প্রাইভেট প্রজেক্ট · অন্যান্য ================= */
  var PTYPES = [['Industry', 'ইন্ডাস্ট্রি'], ['Private Project', 'প্রাইভেট প্রজেক্ট'], ['Other', 'অন্যান্য']];
  function ptLabel(k) { var x = PTYPES.filter(function (a) { return a[0] === k; })[0]; return x ? T(x[0], x[1]) : ''; }
  function typeOf(v) { return PTYPES.some(function (a) { return a[0] === v.project_type; }) ? v.project_type : 'Other'; }   // ধরন ছাড়া পুরনো রিপোর্ট "অন্যান্য" এ
  function dmy(d) { return d ? d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(2, 4) : ''; }
  function clientList(type) {
    var m = new Map();
    (S.sub || []).filter(function (v) { return typeOf(v) === type && norm(projName(v)); }).forEach(function (v) { var k = norm(projName(v)); if (!m.has(k)) m.set(k, []); m.get(k).push(v); });
    var rows = Array.from(m.entries()).map(function (e) {
      var list = e[1].sort(function (a, b) { return (b.visit_date + ' ' + (b.visit_time || '')).localeCompare(a.visit_date + ' ' + (a.visit_time || '')) || (b.serial - a.serial); });
      var seen = {}, cons = [];
      list.forEach(function (v) { var c = conBlock(v); if (!c || seen[norm(c)]) return; seen[norm(c)] = 1; cons.push(c); });
      var rem = list.filter(function (v) { return String(v.details || '').trim(); });
      return { key: e[0], name: projName(list[0]), block: projBlock(list[0]), cons: cons.slice(0, 5), list: list, rem: rem, last: list[0].visit_date, type: type };
    }).sort(function (a, b) { return b.last.localeCompare(a.last) || cmp(a.name, b.name); });
    var s = norm(S.cl.q);
    return s ? rows.filter(function (r) { return norm([r.block, r.cons.join(' '), r.rem.map(function (v) { return v.details; }).join(' ')].join(' ')).indexOf(s) >= 0; }) : rows;
  }
  function clHead(type, forPrint) { return [T('Sl. No', 'ক্রমিক'), (type === 'Industry' ? T('Industry Name & Address', 'ইন্ডাস্ট্রির নাম ও ঠিকানা') : T('Project Name & Address', 'প্রজেক্টের নাম ও ঠিকানা')), T('Contact Person: Name, Designation & Mobile', 'কন্টাক্ট পারসন: নাম, পদবি ও মোবাইল'), T('Remarks', 'মন্তব্য'), T('Last Update & Date', 'সর্বশেষ আপডেটের তারিখ')].concat(forPrint ? [] : [T('Visit', 'ভিজিট')]); }
  function clTable(rows, type, forPrint) {
    return '<table class="dv-t cl-t"><thead><tr>' + clHead(type, forPrint).map(function (x) { return '<th>' + h(x) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.map(function (r, i) {
      var open = !forPrint && S.cl.open === r.key, last = r.rem[0];
      var hist = open ? '<div class="cl-h">' + r.rem.map(function (v) { return '<div><b>' + h(dmy(v.visit_date)) + '</b> · ' + h(person(v).name) + '<br>' + h(v.details) + '</div>'; }).join('') + '</div>' : '';
      return '<tr><td class="c">' + (i + 1) + '</td><td>' + blockHtml(r.block) + '</td><td>' + r.cons.map(function (c) { return '<div class="cl-c">' + blockHtml(c, true) + '</div>'; }).join('') + '</td><td class="cl-r">' + (last ? h(last.details) : '') +
        (!forPrint && r.rem.length > 1 ? '<br><button type="button" data-act="clopen" data-id="' + h(r.key) + '" class="cl-more no-print">' + (open ? '▴ ' : '▾ ') + r.rem.length + ' ' + T('remarks — see all', 'টি মন্তব্য — সব দেখুন') + '</button>' : '') + hist + '</td><td class="c"><b>' + h(dmy(r.last)) + '</b><br><small>' + r.list.length + ' ' + T('visit(s)', 'ভিজিট') + '</small></td>' +
        (forPrint ? '' : '<td class="c"><button type="button" data-act="clvisit" data-id="' + h(r.key) + '" class="' + BP + '" style="padding:5px 10px;font-size:11.5px" title="' + T('New visit to this client — name, address & contact fill by themselves', 'এই ক্লায়েন্টে নতুন ভিজিট — নাম, ঠিকানা ও কন্টাক্ট নিজে বসবে') + '">' + ic('add') + '<span>' + T('Visit', 'ভিজিট') + '</span></button></td>') + '</tr>';
    }).join('') + '</tbody></table>';
  }
  /** Client List এর "ভিজিট": দুই ঘর, ধরন, আপনার নাম ও এখনকার সময় বসে যায় — শুধু "কী হলো" (আর দরকার হলে সময়) লিখে সেভ */
  function visitFromClient(key) {
    var r = clientList(S.cl.type).filter(function (x) { return x.key === key; })[0]; if (!r) return;
    if (dirtyForm() && !confirm(T('The Add Visit form has unsaved writing. Replace it?', 'ভিজিট যোগের ফর্মে সেভ না করা লেখা আছে। সেটা বদলে দেবেন?'))) return;
    S.edit = null; S.editDay = null; S.day = today(); S.mine = [];
    FORM = blank(); FORM.pblock = r.block; FORM.cblock = r.cons[0] || ''; FORM.project_type = r.type;
    S.tab = 'add'; S.addTab = 'edit'; render(); refresh();
    setTimeout(function () { var d = $('f_details'); if (d) { d.scrollIntoView({ block: 'center' }); d.focus(); } }, 120);
    SCS.toast(T('Filled from the client list — write what happened and save.', 'ক্লায়েন্ট লিস্ট থেকে বসেছে — কী হলো লিখে সেভ করুন।'));
  }  function paintClients(keep) {
    var box = $('clbox'); if (!box) return;
    var type = S.cl.type, rows = clientList(type);
    if (!keep || !$('cltable')) {
      box.innerHTML = '<div class="' + BOX + ' px-2.5 py-2"><div class="flex flex-wrap items-center gap-2">' + seg('cltype', PTYPES.map(function (x) { return [x[0], T(x[0], x[1])]; }), type) +
        '<input type="search" data-x="clq" data-scs-lib="no" value="' + h(S.cl.q) + '" placeholder="' + T('Search name, address, mobile…', 'নাম, ঠিকানা, মোবাইল খুঁজুন…') + '" class="' + inputCls('flex-1 min-w-[140px] max-w-xs') + '" />' +
        '<span id="clcount" class="text-[11px] font-bold text-slate-500"></span><span class="ml-auto flex gap-1.5"><button type="button" data-act="clprint" class="' + BO + '">' + ic('print') + T('Print', 'প্রিন্ট') + '</button><button type="button" data-act="clcsv" class="' + BO + '">' + ic('down') + 'CSV</button></span></div></div><div id="cltable" class="' + BOX + ' p-2 overflow-x-auto"></div>';
    }
    $('clcount').textContent = rows.length + ' ' + T('client(s)', 'টি ক্লায়েন্ট') + ' · ' + T('from submitted reports', 'সাবমিট করা রিপোর্ট থেকে');
    $('cltable').innerHTML = rows.length ? clTable(rows, type) : empty(T('No client here yet. Clients appear from submitted visit reports.', 'এখানে এখনো কেউ নেই। সাবমিট করা ভিজিট রিপোর্ট থেকে ক্লায়েন্ট আসে।'));
    document.querySelectorAll('[data-act="cltype"]').forEach(function (b) { var on = b.getAttribute('data-k') === type; b.className = b.className.replace(/bg-white dark:bg-slate-900 text-pink-600 shadow-xs|text-slate-500 hover:text-slate-800 dark:hover:text-slate-200/, on ? 'bg-white dark:bg-slate-900 text-pink-600 shadow-xs' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'); });
  }
  function printClients() {
    var type = S.cl.type, rows = clientList(type); if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।'));
    printHtml('<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + h(ptLabel(type) + ' ' + T('List', 'লিস্ট')) + '</b></p><p>' + h(niceDay(today())) + ' · ' + rows.length + ' ' + T('client(s)', 'টি ক্লায়েন্ট') + '</p></div>' + clTable(rows, type, true));
  }
  function clientsCsv() {
    var type = S.cl.type, rows = clientList(type); if (!rows.length) return SCS.toast(T('Nothing to download.', 'ডাউনলোডের কিছু নেই।'));
    var cell = function (x) { var s = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    var lines = [['SL', 'Name & Address', 'Contact Person (Name, Designation & Mobile)', 'Remarks (latest)', 'Last Update', 'Visits']].concat(rows.map(function (r, i) {
      return [i + 1, r.block, r.cons.join('\n\n'), r.rem[0] ? r.rem[0].details : '', r.last, r.list.length];
    })).map(function (r) { return r.map(cell).join(','); });
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'client-list-' + type.replace(/\s+/g, '-').toLowerCase() + '-' + today() + '.csv';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  /* ================= v93: প্রিন্ট প্যানেল — একদিন / মাস / বছর / তারিখের সীমা / সর্বমোট × সবাই বা একজন ব্যক্তি ================= */
  var PP = null;
  function ppF() { var a = PP.from <= PP.to; return { mode: PP.mode, date: PP.date, from: a ? PP.from : PP.to, to: a ? PP.to : PP.from, y: PP.y, m: PP.m, mon: PP.mon, who: PP.who, q: '' }; }
  function ppRows() {
    var dir = PP.order === 'new' ? -1 : 1, tm = function (v) { return String(v.visit_time || '99:99'); };
    return filtered(ppF()).slice().sort(function (a, b) {
      var d = dir * a.visit_date.localeCompare(b.visit_date), p = cmp(person(a).name, person(b).name);
      return (PP.by === 'person' ? p || d : d || p) || (a.serial - b.serial) || tm(a).localeCompare(tm(b));
    });
  }
  function ppWho() {
    if (!PP.who) return T('All visitors', 'সব ভিজিটর');
    var v0 = (S.sub || []).filter(function (x) { return x.user_id === PP.who; })[0];
    return v0 ? person(v0).name : ((PEOPLE[PP.who] || {}).full_name || '');
  }
  function ppLabel() { return rangeOf(ppF()).label + ' · ' + ppWho(); }
  function ppHtml() {
    var dark = document.documentElement.classList.contains('dark');
    var segB = function (a, list, cur0) {
      return '<div style="display:inline-flex;flex-wrap:wrap;gap:2px;padding:2px;border-radius:10px;background:' + (dark ? '#1e293b' : '#f1f5f9') + '">' + list.map(function (x) {
        var on = cur0 === x[0];
        return '<button type="button" data-pp="' + a + '" data-v="' + x[0] + '" style="padding:5px 10px;border-radius:8px;border:0;cursor:pointer;font-size:12px;font-weight:700;' + (on ? 'background:#db2777;color:#fff' : 'background:none;color:' + (dark ? '#cbd5e1' : '#475569')) + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    };
    var row = function (label, html) { return '<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-bottom:10px"><span style="min-width:96px;font-size:11px;font-weight:800;text-transform:uppercase;color:#64748b">' + label + '</span>' + html + '</div>'; };
    var dInp = function (k, v) { return '<input type="date" data-pf="' + k + '" value="' + h(v) + '" max="' + today() + '" class="' + SEL + '">'; };
    var pick = PP.mode === 'date' ? dInp('date', PP.date) : PP.mode === 'range' ? dInp('from', PP.from) + '<span>—</span>' + dInp('to', PP.to) :
      PP.mode === 'month' ? '<select data-pf="m" class="' + SEL + '">' + monthOptions(PP.m) + '</select><select data-pf="y" class="' + SEL + '">' + yearOptions(PP.y) + '</select>' :
      PP.mode === 'year' ? '<select data-pf="y" class="' + SEL + '">' + yearOptions(PP.y) + '</select><select data-pf="mon" class="' + SEL + '"><option value="0"' + (PP.mon ? '' : ' selected') + '>' + T('Full year', 'পুরো বছর') + '</option>' + monthOptions(PP.mon) + '</select>' : '';
    var rows = ppRows();
    return '<div style="width:100%;max-width:640px;max-height:92vh;overflow:auto;border-radius:20px;padding:18px;background:' + (dark ? '#0f172a' : '#fff') + ';color:' + (dark ? '#f1f5f9' : '#0f172a') + ';box-shadow:0 20px 50px rgba(0,0,0,.35)">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:14px"><b style="font-size:15px;display:flex;align-items:center;gap:6px">' + ic('print') + T('Print / PDF — Visit Report', 'প্রিন্ট / PDF — ভিজিট রিপোর্ট') + '</b><span style="flex:1"></span><button type="button" data-pp="close" aria-label="Close" style="padding:4px 10px;border-radius:10px;border:1px solid #cbd5e1;background:none;color:inherit;cursor:pointer">✕</button></div>' +
      row(T('Period', 'সময়'), segB('mode', [['date', T('One day', 'একদিন')], ['month', T('Month', 'মাস')], ['year', T('Year', 'বছর')], ['range', T('Date range', 'তারিখের সীমা')], ['lifetime', T('Lifetime', 'সর্বমোট')]], PP.mode)) +
      (pick ? row(PP.mode === 'date' ? T('Date', 'তারিখ') : PP.mode === 'range' ? T('From — to', 'থেকে — পর্যন্ত') : PP.mode === 'year' ? T('Year / month', 'বছর / মাস') : T('Month', 'মাস'), pick) : '') +
      row(T('Person', 'ব্যক্তি'), '<select data-pf="who" class="' + SEL + ' dv-sel">' + whoOptions({ who: PP.who }) + '</select>') +
      row(T('What', 'কী প্রিন্ট'), segB('kind', [['report', T('Visit report', 'ভিজিট রিপোর্ট')], ['count', T('Visit count', 'কার কয়টা ভিজিট')]], PP.kind)) +
      (PP.kind === 'report' ? row(T('Arrange', 'সাজানো'), segB('by', [['date', T('By date', 'তারিখ অনুযায়ী')], ['person', T('By person', 'ব্যক্তি অনুযায়ী')]], PP.by) + segB('order', [['old', T('Oldest first', 'পুরনো আগে')], ['new', T('Newest first', 'নতুন আগে')]], PP.order)) : '') +
      '<div style="margin-top:4px;padding:8px 12px;border-radius:12px;font-size:12.5px;background:' + (dark ? '#1e293b' : '#fdf2f8') + '">' + h(ppLabel()) + ' · <b>' + rows.length + '</b> ' + T('visit(s)', 'টি ভিজিট') + (rows.length ? '' : ' — ' + T('nothing to print', 'প্রিন্ট করার কিছু নেই')) + '</div>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" data-pp="close" class="' + BO + '">' + T('Cancel', 'বাতিল') + '</button><button type="button" data-pp="go" class="' + BP + '"' + (rows.length ? '' : ' disabled style="opacity:.5"') + '>' + ic('print') + T('Print / PDF', 'প্রিন্ট / PDF') + '</button></div></div>';
  }
  function printPanel() {
    var f = cur(), t0 = today();
    PP = { mode: /^(date|month|year|range|lifetime)$/.test(f.mode) ? f.mode : 'month', date: f.date || t0, from: f.from || t0, to: f.to || t0, y: f.y || +t0.slice(0, 4), m: f.m || +t0.slice(5, 7), mon: f.mode === 'year' ? f.mon || 0 : 0, who: f.who || '', order: 'old', by: 'date', kind: S.tab !== 'adm' && f.view === 'count' ? 'count' : 'report' };
    var old = $('dvPrintPanel'); if (old) old.remove();
    var box = document.createElement('div'); box.id = 'dvPrintPanel'; box.className = 'no-print';
    box.setAttribute('style', 'position:fixed;inset:0;z-index:9000;background:rgba(2,6,23,.55);display:flex;align-items:center;justify-content:center;padding:12px');
    var draw = function () { box.innerHTML = ppHtml(); };
    var close = function () { box.remove(); document.removeEventListener('keydown', onKey); };
    var onKey = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    box.addEventListener('click', function (e) {
      if (e.target === box) return close();
      var b = e.target.closest('[data-pp]'); if (!b) return;
      e.stopPropagation();
      var a = b.getAttribute('data-pp'), v = b.getAttribute('data-v');
      if (a === 'close') return close();
      if (a === 'go') { var rows = ppRows(); if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।')); var label = ppLabel(), kind = PP.kind; close(); return ppPrint(rows, label, kind); }
      PP[a] = v; draw();
    });
    box.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-pf'); if (!k) return;
      e.stopPropagation();
      PP[k] = /^(y|m|mon)$/.test(k) ? +e.target.value : e.target.value; draw();
    });
    box.addEventListener('input', function (e) { e.stopPropagation(); });
    document.body.appendChild(box); draw();
  }
  function ppPrint(rows, label, kind) {
    printHtml('<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + T('Daily Visit Report', 'ডেইলি ভিজিট রিপোর্ট') + '</b></p><p>' + h(label) + '</p></div>' + (kind === 'count' ? countTable(rows) : reportTable(rows)) +
      '<p style="margin-top:6px;font-weight:700;font-size:12px">' + T('Total visits', 'মোট ভিজিট') + ': ' + rows.length + ' · ' + T('Projects', 'প্রজেক্ট') + ': ' + distinct(rows, K.proj) + ' · ' + T('Visitors', 'ভিজিটর') + ': ' + distinct(rows, K.who) + '</p>');
  }
  function printList() {
    var f = cur(), rows = sortRows(filtered(f), f.sort); if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।'));
    var who = f.who ? ((PEOPLE[f.who] || {}).full_name || '') : T('All visitors', 'সব ভিজিটর');
    printHtml('<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + T('Daily Visit Report', 'ডেইলি ভিজিট রিপোর্ট') + '</b></p><p>' + h(rangeOf(f).label + ' · ' + who) + '</p></div>' + (S.tab !== 'adm' && f.view === 'count' ? countTable(rows) : reportTable(rows)) +
      '<p style="margin-top:6px;font-weight:700;font-size:12px">' + T('Total visits', 'মোট ভিজিট') + ': ' + rows.length + ' · ' + T('Projects', 'প্রজেক্ট') + ': ' + distinct(rows, K.proj) + '</p>');
  }
  /* একজনের একদিনের রিপোর্ট */
  function printDay(key) {
    var k = key.split('|'), all = (S.sub || []).concat(S.drafts);
    var rows = all.filter(function (v) { return v.user_id === k[0] && v.visit_date === k[1]; }).sort(function (a, b) { return a.serial - b.serial; });
    if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।'));
    printHtml('<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + T('Daily Visit Report', 'ডেইলি ভিজিট রিপোর্ট') + '</b></p><p>' + h(niceDay(k[1]) + ' · ' + person(rows[0]).name) + '</p></div>' + reportTable(rows));
  }
  function printCost() {
    var rows = costRows(); if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।'));
    printHtml('<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + T('Entertainment Cost Summary', 'আপ্যায়ন খরচের সামারি') + '</b></p><p>' + h(costRange().label) + '</p></div>' + costTable(rows, true));
  }
  function printHtml(html) {
    var pa = $('print-area');
    pa.innerHTML = html;
    var imgs = Array.from(pa.querySelectorAll('img'));
    imgs.forEach(function (i) { i.loading = 'eager'; });
    var wait = Promise.all(imgs.map(function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); }));
    Promise.race([wait, new Promise(function (r) { setTimeout(r, 2500); })]).then(function () {
      document.body.classList.add('printing');
      var done = function () { window.removeEventListener('afterprint', done); document.body.classList.remove('printing'); pa.innerHTML = ''; };
      window.addEventListener('afterprint', done);
      setTimeout(function () { if (SCS.print) SCS.print(window); else window.print(); }, 60);
    });
  }
  function csv() {
    var f = cur(), rows = sortRows(filtered(f), f.sort); if (!rows.length) return SCS.toast(T('Nothing to download.', 'ডাউনলোডের কিছু নেই।'));
    var cell = function (x) { var s = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    var lines = [['SL', 'Date', 'Time', 'Visited By', 'Designation', 'Serial', 'Project Name & Address', 'Project Type', 'Contact Person (Name, Designation & Mobile)', 'What Happened', 'Present', 'Entertainment Cost', 'Read / Accepted']].concat(rows.map(function (v, i) {
      var p = person(v);
      return [i + 1, v.visit_date, time12(v.visit_time), p.name, p.desig, v.serial, projBlock(v), v.project_type || '', conBlock(v), v.details, guestText(v), costOf(v) || '', v.read_at ? 'Yes' : ''];
    })).map(function (r) { return r.map(cell).join(','); });
    var r = rangeOf(f), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'SCS-Visit-Report_' + (f.mode === 'lifetime' ? 'lifetime' : r.from + '_' + r.to) + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function adminAction(act, id) {
    if (!canDel()) return;
    var v = find(S.sub, id) || find(S.mine, id); if (!v) return;
    var del = act === 'admdel';
    var ask = function () {
      SCS.confirmBox(del ? T('Delete this submitted visit?', 'সাবমিট করা ভিজিটটা ডিলিট করবেন?') : T('Send back for correction?', 'সংশোধনের জন্য ফেরত দেবেন?'),
        person(v).name + ' · ' + projName(v) + ' · ' + niceDay(v.visit_date) + (del ? '' : ' — ' + T('it becomes a draft again, visible only to the visitor.', 'এটা আবার খসড়া হবে, শুধু ভিজিটর দেখবেন।')),
        del ? T('Yes, delete', 'হ্যাঁ, ডিলিট করুন') : T('Yes, send back', 'হ্যাঁ, ফেরত দিন'), del).then(function (ok) {
          if (!ok) return;
          var job = del ? q(sb.from(TB).delete().eq('id', v.id)) : q(sb.rpc('visit_reopen', { p_id: v.id })).then(function () { notify('daily-report.returned', 'Visit sent back for correction', projName(v) +' · ' + niceDay(v.visit_date), v.user_id); });
          job.then(function () { SCS.toast(del ? T('Deleted', 'ডিলিট হয়েছে') : T('Sent back', 'ফেরত দেওয়া হয়েছে')); return refresh(); }).catch(fail);
        });
    };
    ask();   // এখানে পৌঁছানো মানে Super Admin, অথবা অ্যাডমিন পিন আগেই দেওয়া হয়েছে
  }

  /* ================= ইভেন্ট ================= */
  function find(list, id) { return (list || []).filter(function (v) { return String(v.id) === String(id); })[0]; }
  function stepMonth(o, n) { var d = new Date(Date.UTC(o.y, o.m - 1 + n, 1)); o.y = d.getUTCFullYear(); o.m = d.getUTCMonth() + 1; }
  function click(e) {
    var t = e.target.closest('[data-tab]'); if (t) return go(t.getAttribute('data-tab'));
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id'), k = b.getAttribute('data-k'), n = +b.getAttribute('data-n'), v, f = cur(), d = S.dash;
    if (act === 'home') return EMBED ? 0 : go('dash');
    if (act === 'lang') { SCS.setLang(SCS.lang === 'bn' ? 'en' : 'bn'); return location.reload(); }
    if (act === 'dark') { S.dark = !S.dark; localStorage.setItem('scs_visit_dark', S.dark ? '1' : '0'); return document.documentElement.classList.toggle('dark', S.dark); }
    if (act === 'logout') return SCS.signOut();
    if (act === 'retry') return refresh();
    if (act === 'pinkey') return pinKey(k);
    if (act === 'pinclose') return closePin();
    if (act === 'navmonth') { var o = navObj(); stepMonth(o, n); o.mode = 'month'; return render(); }
    if (act === 'gocost') { S.cost.mode = d.mode; S.cost.y = d.y; S.cost.m = d.m; return go('cost'); }
    if (act === 'costmode') { S.cost.mode = k; return render(); }
    if (act === 'costshift') { if (S.cost.mode === 'year') S.cost.y += n; else stepMonth(S.cost, n); return render(); }
    if (act === 'costopen') { S.cost.open = S.cost.open === id ? '' : id; return paintCost(); }
    if (act === 'costprint') return printCost();
    if (act === 'cltype') { S.cl.type = k; S.cl.open = ''; return paintClients(); }
    if (act === 'clopen') { S.cl.open = S.cl.open === id ? '' : id; return paintClients(true); }
    if (act === 'clprint') return printClients();
    if (act === 'clcsv') return clientsCsv();
    if (act === 'gadd') { FORM.guests = FORM.guests || []; if (FORM.guests.length < 30) FORM.guests.push({ role: k, name: '' }); paintGuests(); var gi = document.querySelector('[data-g="' + (FORM.guests.length - 1) + '"][data-gf="name"]'); return gi && gi.focus(); }
    if (act === 'gdel') { FORM.guests.splice(+k, 1); return paintGuests(); }
    /* ড্যাশবোর্ড */
    if (act === 'newvisit') { S.addTab = 'edit'; return go('add'); }
    if (act === 'godrafts') { S.addTab = 'drafts'; return go('add'); }
    if (act === 'dashmode') { d.mode = k; return render(); }
    if (act === 'dashshift') { if (d.mode === 'year') d.y += n; else stepMonth(d, n); return render(); }
    if (act === 'todayall') return openAll({ mode: 'date', date: d.date });
    if (act === 'todaymine') return openAll({ mode: 'date', date: d.date, who: ME.id });
    if (act === 'period') return openAll({});
    if (act === 'periodmine') return openAll({ who: ME.id });
    if (act === 'gowho') return openAll({ mode: d.mode, y: d.y, m: d.m, who: id });
    if (act === 'goproj') return openAll({ mode: d.mode, y: d.y, m: d.m, q: b.getAttribute('data-q') });
    if (act === 'gomonth') return openAll({ mode: 'month', y: d.y, m: +b.getAttribute('data-m') });
    if (act === 'goyear') return openAll({ mode: 'year', y: +(b.getAttribute('data-y') || d.y) });
    /* ভিজিট যোগ */
    if (act === 'addtab') { S.addTab = k; return render(); }
    if (act === 'day') return setDay(shiftDay(formDay(), n));
    if (act === 'clear') { S.edit = null; S.editDay = null; FORM = blank(); fillForm(); return paintSug(); }
    if (act === 'pickct') { var ci = $('f_pickbuf'); ci.value = ''; if (window.SCS_CONTACTS) SCS_CONTACTS.pick(ci); else $('f_cblock').focus(); return; }
    if (act === 'sugpick') { var sg = (S.sug || [])[+k]; if (!sg) return; useSug(sg); fillForm(); return paintSug(true); }
    if (act === 'clvisit') return visitFromClient(id);
    if (act === 'edit') {
      v = find(S.drafts, id); if (!v) return;
      S.edit = v; S.editDay = null; FORM = { pblock: projBlock(v), cblock: conBlock(v), project_type: v.project_type || '', visit_time: v.visit_time || '', details: v.details || '' }; FORM.guests = guestsOf(v).map(function (g) { return { role: g.role, name: g.name }; }); FORM.ent_cost = costOf(v) || ''; S.addTab = 'edit';
      var other = S.day !== v.visit_date; S.day = v.visit_date; if (other) S.mine = S.drafts.filter(function (x) { return x.visit_date === S.day; });
      render(); window.scrollTo(0, 0); return other ? refresh() : 0;
    }
    if (act === 'del') {
      v = find(S.drafts, id); if (!v) return;
      return SCS.confirmBox(T('Delete this draft?', 'খসড়াটা ডিলিট করবেন?'), projName(v), T('Yes, delete', 'হ্যাঁ, ডিলিট করুন'), true).then(function (ok) {
        if (!ok) return;
        q(sb.from(TB).delete().eq('id', v.id).eq('status', 'Draft')).then(function () { if (S.edit && S.edit.id === v.id) { S.edit = null; S.editDay = null; FORM = blank(); fillForm(); } return refresh(); }).catch(fail);
      });
    }
    if (act === 'submit') return submitDay(b.getAttribute('data-d'));
    /* তালিকা */
    if (act === 'fmode') { f.mode = k; f.mon = 0; f.max = 100; return paintList(); }
    if (act === 'fmon') { f.mon = +k; f.max = 100; return paintList(); }
    if (act === 'fview') { f.view = k; return paintList(); }
    if (act === 'fshift') { if (f.mode === 'date') f.date = shiftDay(f.date, n); else if (f.mode === 'year') { f.y += n; f.mon = 0; } else stepMonth(f, n); f.max = 100; if (S.tab === 'all') $('nav').innerHTML = navHtml(); return paintList(); }
    if (act === 'more') { f.max += 100; return paintRows(); }
    if (act === 'print') return printPanel();
    if (act === 'dayprint') return printDay(id);
    if (act === 'markread') return markRead(id);
    if (act === 'csv') return csv();
    if (act === 'reopen' || act === 'admdel') return adminAction(act, id);
  }
  function input(e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-f');
    if (k) { FORM[k] = el.value; if (k === 'cblock') paintSug(false, true); return; }
    /* ফোনের কন্টাক্ট থেকে আনা নম্বর ঘর ২ এর শেষে নতুন লাইনে যোগ হয় */
    if (el.id === 'f_pickbuf') { var num = String(el.value || '').trim(); el.value = ''; if (!num) return; var cb = $('f_cblock'); FORM.cblock = String(FORM.cblock || '').replace(/\s+$/, '') + (String(FORM.cblock || '').trim() ? '\n' : '') + num; if (cb) { cb.value = FORM.cblock; cb.focus(); } return paintSug(false, true); }
    var gf = el.getAttribute && el.getAttribute('data-gf');
    if (gf) { var g = (FORM.guests || [])[+el.getAttribute('data-g')]; if (g) g[gf] = el.value; return; }
    if (el.getAttribute && el.getAttribute('data-x') === 'clq') { S.cl.q = el.value; return paintClients(true); }
    if (el.getAttribute && el.getAttribute('data-x') === 'q') { cur().q = el.value; cur().max = 100; paintRows(); }
  }
  function change(e) {
    var el = e.target, x = el.getAttribute && el.getAttribute('data-x'); if (!x || x === 'q') return;
    if (x === 'day') return setDay(el.value);
    if (x === 'dashdate') { S.dash.date = el.value || today(); el.blur(); return paintDash(); }
    if (x === 'navm' || x === 'navy') { var o = navObj(); o[x === 'navm' ? 'm' : 'y'] = +el.value; if (x === 'navm') o.mode = 'month'; else if (o.mode !== 'year') o.mode = 'month'; o.mon = 0; el.blur(); return render(); }
    var f = cur();
    if (x === 'who' || x === 'sort') f[x] = el.value;
    else if (x === 'm' || x === 'y') { f[x] = +el.value; f.mon = 0; }
    else { if (!el.value) return; f[x] = el.value; if (f.from > f.to) { if (x === 'from') f.to = f.from; else f.from = f.to; } }
    f.max = 100; el.blur();
    if (S.tab === 'all') $('nav').innerHTML = navHtml();
    paintList();
  }
  function keys(e) { if (!PIN) return; if (/^\d$/.test(e.key)) pinKey(e.key); else if (e.key === 'Backspace') pinKey('del'); else if (e.key === 'Escape') closePin(); }

  /* ================= চালু ================= */
  function start(me) {
    ME = me; sb = SCS.sb;
    document.documentElement.classList.toggle('dark', S.dark);
    document.addEventListener('click', click);
    document.addEventListener('input', input);
    document.addEventListener('change', change);
    document.addEventListener('keydown', keys);
    document.addEventListener('submit', function (e) { if (e.target.id === 'form') { e.preventDefault(); save(); } });
    render(); refresh();
  }
  SCS.bootApp(APP, [], { live: [TB], onLive: function () { if (ME) refresh(); } });
  SCS.ready.then(start, function () {});
  document.addEventListener('visibilitychange', function () { if (ME && !document.hidden) refresh(); });
})();

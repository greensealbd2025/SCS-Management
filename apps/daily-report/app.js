/* =====================================================================
 *  SCS Daily Visit — মার্কেটার / সেলারদের প্রতিদিনের প্রজেক্ট ভিজিট রিপোর্ট
 *  (Apps Script থেকে বানানো না; সরাসরি Supabase এর visit_entries টেবিলে চলে — build-app.ps1 লাগে না)
 *  চেহারা SCS Daily Expense অ্যাপের মতো (ui.css সেখানকার স্টাইল)।
 *  - যার যার অ্যাকাউন্ট; নাম, পদবি, ছবি নিজে থেকে বসে
 *  - সাবমিটের আগে (Draft) শুধু লেখক দেখেন — এই নিয়ম ডাটাবেসেই (RLS)
 *  - Dashboard · Add Visit · All Visit Reports · Admin (অনুমতি থাকলে)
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
    tab: 'dash', addTab: 'edit', day: today(), mine: [], drafts: [], sub: null, edit: null, busy: false,
    dash: { mode: 'month', y: Y0, m: M0, date: today() },
    all: newFilter(), adm: newFilter(), admOpen: false,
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
  var K = { proj: function (v) { return v.project_name; }, who: function (v) { return v.user_id; }, day: function (v) { return v.visit_date; }, area: function (v) { return v.visit_area; } };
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
    var list = [['dash', 'dash', T('Dashboard', 'ড্যাশবোর্ড')], ['add', 'add', T('Add Visit', 'ভিজিট যোগ')], ['all', 'list', T('All Visit Reports', 'সব ভিজিট রিপোর্ট')]];
    if (SCS.role === 'admin') list.push(['adm', 'shield', T('Admin', 'অ্যাডমিন')]);
    var btns = list.map(function (x) {
      return '<button type="button" data-tab="' + x[0] + '" class="flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 px-1 sm:px-3 py-1.5 rounded-xl text-[10.5px] leading-tight sm:text-xs md:text-sm whitespace-nowrap font-semibold transition-all cursor-pointer active:scale-95 ' +
        (S.tab === x[0] ? 'bg-pink-600 text-white shadow-sm shadow-pink-600/30' : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-slate-700') + '">' + ic(x[1], 'w-4 h-4') + '<span>' + x[2] + '</span></button>';
    }).join('');
    var sb_ = 'p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 transition-colors cursor-pointer';
    var ms = 'bg-transparent text-xs font-bold text-slate-800 dark:text-slate-100 focus:outline-hidden cursor-pointer';
    var cur = S.tab === 'all' ? S.all : S.dash;
    var month = S.tab === 'dash' || S.tab === 'all' ? '<div class="flex items-center gap-1 sm:gap-2 self-end sm:self-auto"><div class="flex items-center gap-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 px-2 py-1 rounded-xl shadow-xs">' +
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
      '<div class="grid ' + (list.length === 4 ? 'grid-cols-4' : 'grid-cols-3') + ' sm:flex items-center sm:flex-wrap gap-1.5 sm:gap-2 w-full sm:w-auto">' + btns + '</div>' + month + '</div></div>' + sub + '</nav>';
  }
  function monthOptions(cur) { var o = ''; for (var m = 1; m <= 12; m++) o += '<option value="' + m + '"' + (m === cur ? ' selected' : '') + ' class="bg-white text-slate-900">' + monthName(m) + '</option>'; return o; }
  function years() { var s = {}; for (var y = Y0 - 3; y <= Y0 + 1; y++) s[y] = 1; (S.sub || []).forEach(function (v) { s[+v.visit_date.slice(0, 4)] = 1; }); s[S.all.y] = s[S.adm.y] = s[S.dash.y] = 1; return Object.keys(s).map(Number).sort(function (a, b) { return a - b; }); }
  function yearOptions(cur) { return years().map(function (y) { return '<option value="' + y + '"' + (y === cur ? ' selected' : '') + ' class="bg-white text-slate-900">' + yearText(y) + '</option>'; }).join(''); }

  /** পাতার কাঠামো (হেডার, মেনু, ফর্ম); ডাটা এলে paint() শুধু তালিকা বদলায় — লেখার মধ্যে কিছু মোছে না */
  function render() {
    if (!$('hdr')) $('root').innerHTML = '<div class="min-h-screen flex flex-col bg-slate-100/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100"><div id="hdr" class="no-print">' + headerHtml() + '</div><div id="nav" class="no-print"></div><main class="flex-1 w-full px-2 sm:px-3 lg:px-4 py-3 overflow-x-hidden" id="body"></main></div>';
    $('nav').innerHTML = navHtml();
    var b = $('body');
    if (S.tab === 'dash') b.innerHTML = '<div class="space-y-5" id="dashbox"></div>';
    else if (S.tab === 'add') b.innerHTML = '<div class="space-y-2 w-full">' + (S.addTab === 'edit' ? addShell() : '<div id="draftbox" class="space-y-2"></div>') + '</div>';
    else b.innerHTML = '<div class="space-y-2 w-full"><div id="tools"></div><div id="list" class="space-y-2"></div></div>';
    paint();
  }
  function paint() {
    if (!S.sub) { if ($('dashbox')) $('dashbox').innerHTML = empty(T('Loading…', 'লোড হচ্ছে…')); return; }
    var dc = $('dcount'); if (dc) dc.textContent = S.drafts.length;
    if (S.tab === 'dash') paintDash();
    else if (S.tab === 'add') { if (S.addTab === 'edit') paintAdd(); else paintDrafts(); }
    else paintList();
    var a = document.activeElement;
    if (S.tab === 'dash' || S.tab === 'all') { var y = document.querySelector('[data-x="navy"]'); if (y && a !== y) y.innerHTML = yearOptions((S.tab === 'all' ? S.all : S.dash).y); }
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
      return '<div class="flex items-center gap-2 p-2 rounded-xl bg-white/5 border border-white/10">' + avatar(p, true) + '<div class="min-w-0 flex-1"><div class="text-xs font-bold truncate">' + h(v.project_name) + '</div><div class="text-[10px] text-slate-400 truncate">' + h([p.name, v.visit_area].filter(Boolean).join(' · ')) + '</div></div><span class="text-[10px] font-mono text-slate-300 whitespace-nowrap">' + h(time12(v.visit_time)) + '</span></div>';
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
    var byProj = group(rows, function (v) { return norm(v.project_name); }).slice(0, 15).map(function (g) {
      var l = sortRows(g, 'new')[0];
      return '<tr data-act="goproj" data-q="' + h(l.project_name) + '"><td><b>' + h(l.project_name) + '</b><div class="text-[10px] text-slate-400">' + h(l.address) + '</div></td>' + c('<b>' + g.length + '</b>') + '<td>' + h(person(l).name) + '</td><td>' + h(niceDay(l.visit_date)) + '</td></tr>';
    });
    box.innerHTML =
      '<div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-2 border-b border-slate-300 dark:border-slate-700"><div><h1 class="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 flex flex-wrap items-center gap-2"><span>' + T('Dashboard Summary', 'ড্যাশবোর্ড সারাংশ') + '</span><span class="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-pink-100 text-pink-700 dark:bg-pink-950 dark:text-pink-300">' + h(r.label) + '</span></h1><p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">' + T('Live summary of project visits', 'প্রজেক্ট ভিজিটের লাইভ সারাংশ') + '</p></div>' +
      '<div class="flex flex-wrap items-center gap-2">' + btnPink('newvisit', T('New Visit Entry', 'নতুন ভিজিট'), 'add') + '</div></div>' +
      /* আজকের অংশ */
      '<div class="rounded-3xl p-4 md:p-6 bg-slate-900 bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white shadow-xl border border-slate-700/60"><div class="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-700/70"><div class="flex items-center gap-2.5"><div class="w-3 h-3 rounded-full bg-emerald-400 animate-pulse"></div><div><h2 class="text-base sm:text-lg font-black tracking-tight flex flex-wrap items-center gap-2"><span>' + (isToday ? T("Today's Live Visit Overview", 'আজকের লাইভ ভিজিট') : T('Visit Overview', 'ভিজিটের চিত্র') + ' — ' + h(niceDay(d.date))) + '</span><span class="text-[11px] font-mono px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">LIVE</span></h2><p class="text-xs text-slate-400">' + T('Submitted visits of the day', 'ওই দিনের সাবমিট করা ভিজিট') + '</p></div></div>' +
      '<div class="flex items-center gap-2 bg-slate-800/90 border border-slate-700 px-3 py-1.5 rounded-2xl">' + ic('cal', 'w-4 h-4 text-pink-400') + '<span class="text-xs text-slate-400 font-semibold">' + T('Date:', 'তারিখ:') + '</span><input type="date" data-x="dashdate" value="' + d.date + '" class="bg-transparent text-xs font-bold text-white focus:outline-hidden cursor-pointer" style="color-scheme:dark" /></div></div>' +
      '<div class="grid grid-cols-3 gap-2 sm:gap-3 mt-4">' +
      tile(isToday ? T("Today's Visits", 'আজকের ভিজিট') : T('Visits', 'ভিজিট'), day.length, T('Submitted', 'সাবমিট'), 'blue', 'todayall') +
      tile(T('Projects Visited', 'প্রজেক্ট ভিজিট'), distinct(day, K.proj), T('Projects', 'প্রজেক্ট'), 'sky', 'todayall') +
      tile(T('Visitors', 'ভিজিটর'), distinct(day, K.who), T('Marketers / sellers', 'মার্কেটার / সেলার'), 'emerald', 'todayall') +
      tile(T('Areas', 'এরিয়া'), distinct(day, K.area), T('Areas covered', 'এরিয়া ঘোরা হয়েছে'), 'amber', 'todayall') +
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
      card(T('Areas', 'এরিয়া'), distinct(rows, K.area), T('Areas covered', 'এরিয়া ঘোরা হয়েছে'), 'from-purple-600 to-fuchsia-600', 'pin', 'period') +
      card(T('My Visits', 'আমার ভিজিট'), mine.length, T('Submitted by me', 'আমার সাবমিট করা'), 'from-orange-500 to-red-500', 'file', 'periodmine') +
      card(T('My Drafts', 'আমার খসড়া'), S.drafts.length, T('Saved but not submitted', 'সেভ আছে, সাবমিট হয়নি'), 'from-violet-600 to-indigo-600', 'folder', 'godrafts') +
      card(T('Yearly Visits', 'বার্ষিক ভিজিট'), yr.length, T('Year', 'বছর') + ' ' + yearText(d.y), 'from-pink-600 to-rose-600', 'chart', 'goyear') +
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
  var FIELDS = ['serial', 'project_name', 'address', 'contact_name', 'contact_designation', 'contact_mobile', 'visit_time', 'visit_area', 'details'];
  var FORM = null;   // না-সেভ করা লেখা: ট্যাব বদলালেও থাকে
  function blank() { return { serial: '', project_name: '', address: '', contact_name: '', contact_designation: '', contact_mobile: '', visit_time: nowHM(), visit_area: '', details: '' }; }
  function nextSerial() { return S.mine.reduce(function (m, v) { return Math.max(m, Number(v.serial) || 0); }, 0) + 1; }
  function field(k, label, o) {
    o = o || {};
    var a = ' id="f_' + k + '" data-f="' + k + '" data-scs-lib="no" maxlength="' + (o.area ? 4000 : 300) + '" autocomplete="off"' + (o.list ? ' list="' + o.list + '"' : '');
    var inp = o.area ? '<textarea' + a + ' rows="4" class="' + inputCls() + '">' + h(FORM[k]) + '</textarea>' : '<input type="' + (o.type || 'text') + '"' + a + ' value="' + h(FORM[k]) + '"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + ' class="' + inputCls() + '" />';
    return '<div class="' + (o.cls || '') + '">' + lbl(label + (o.req ? ' <span class="text-pink-600">*</span>' : '')) + inp + '</div>';
  }
  function addShell() {
    if (!FORM) FORM = blank();
    var p = person({ user_id: ME.id });
    return '<div class="' + BOX + ' px-2.5 py-2"><div class="flex flex-wrap items-center gap-2">' + avatar(p) + '<div class="min-w-0 mr-auto"><div class="text-sm font-black">' + h(p.name) + '</div><div class="text-[11px] text-slate-500 dark:text-slate-400">' + h([p.desig, p.emp].filter(Boolean).join(' · ') || T('Visitor', 'ভিজিটর')) + '</div></div>' +
      shifter('day', niceDay(S.day)) + '<input type="date" data-x="day" value="' + S.day + '" max="' + today() + '" class="' + SEL + '" /></div></div>' +
      '<form id="form" class="' + BOX + ' px-2.5 py-2" autocomplete="off"><div class="flex items-center gap-1.5 mb-2"><div class="w-1.5 h-1.5 rounded-full bg-pink-600"></div><span id="ftitle" class="text-[11px] font-bold text-slate-700 dark:text-slate-200"></span></div><div class="dv-form">' +
      field('serial', T('Serial No', 'সিরিয়াল নং'), { cls: 's2', type: 'number', mode: 'numeric' }) +
      field('project_name', T('Project Name', 'প্রজেক্টের নাম'), { cls: 's6', req: true, list: 'dlProj' }) +
      field('visit_time', T('Visiting Time', 'ভিজিটের সময়'), { type: 'time' }) +
      field('address', T('Address', 'ঠিকানা'), { cls: 's12' }) +
      field('contact_name', T('Contact Person Name', 'কন্টাক্ট পারসনের নাম')) +
      field('contact_designation', T('Designation', 'পদবি')) +
      field('contact_mobile', T('Contact Number', 'কন্টাক্ট নম্বর'), { type: 'tel', mode: 'tel' }) +
      field('visit_area', T('Visiting Area', 'ভিজিটিং এরিয়া'), { cls: 's12', list: 'dlArea' }) +
      field('details', T('What happened there', 'সেখানে গিয়ে কী হলো'), { cls: 's12', area: true }) +
      '</div><datalist id="dlProj"></datalist><datalist id="dlArea"></datalist><div class="flex flex-wrap justify-end gap-2 mt-2"><button type="button" data-act="clear" class="' + BO + '">' + T('Clear', 'মুছে নতুন') + '</button><button type="submit" id="save" class="' + BP + '"></button></div></form>' +
      '<div id="dayline"></div><div id="list" class="space-y-2"></div>';
  }
  function formTitle() {
    if (!$('ftitle')) return;
    $('ftitle').textContent = S.edit ? T('Edit visit', 'ভিজিট সংশোধন') : T('New Visit', 'নতুন ভিজিট') + ' — ' + niceDay(S.day);
    $('save').innerHTML = ic('check') + '<span>' + (S.edit ? T('Save changes', 'পরিবর্তন সেভ করুন') : T('Save visit', 'ভিজিট সেভ করুন')) + '</span>';
  }
  function fillForm() { FIELDS.forEach(function (k) { var el = $('f_' + k); if (el) el.value = FORM[k] == null ? '' : FORM[k]; }); formTitle(); }
  function paintAdd() {
    if (!$('list')) return;
    formTitle();
    $('f_serial').placeholder = String(nextSerial());
    var uniq = function (k) { var s = {}; (S.sub || []).filter(function (v) { return v.user_id === ME.id; }).concat(S.drafts, S.mine).forEach(function (v) { if (v[k]) s[v[k]] = 1; }); return Object.keys(s).sort().map(function (x) { return '<option value="' + h(x) + '">'; }).join(''); };
    $('dlProj').innerHTML = uniq('project_name'); $('dlArea').innerHTML = uniq('visit_area');
    var dr = S.mine.filter(function (v) { return v.status === 'Draft'; }).length;
    $('dayline').innerHTML = '<div class="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white"><span class="text-[11px] font-bold uppercase">' + T('Visits of the day', 'এই দিনের ভিজিট') + '</span><span class="text-[11px] px-1.5 py-0.5 rounded-md bg-white/10 font-bold">' + h(niceDay(S.day)) + '</span><span class="ml-auto font-mono font-black text-lg">' + S.mine.length + '</span><span class="text-[11px] font-bold">' + dr + ' ' + T('draft', 'খসড়া') + ' · ' + (S.mine.length - dr) + ' ' + T('submitted', 'সাবমিট') + '</span>' +
      (dr ? '<button type="button" data-act="submit" data-d="' + S.day + '" class="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">' + ic('check') + T('Submit this day’s report', 'এই দিনের রিপোর্ট সাবমিট') + '</button>' : '') + '</div>';
    $('list').innerHTML = S.mine.length ? S.mine.map(function (v) { return visitCard(v, ownActions(v)); }).join('') : empty(T('No visit saved for this day. Fill in the form above and press “Save visit”.', 'এই দিনে কোনো ভিজিট সেভ করা নেই। উপরের ফর্ম পূরণ করে “ভিজিট সেভ করুন” চাপুন।'));
  }
  var BI = 'p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-pink-600 hover:border-pink-400 cursor-pointer';
  function ownActions(v) {
    if (v.status !== 'Draft') return '<span class="text-slate-400" title="' + T('Submitted — locked', 'সাবমিট হয়েছে — লক') + '">' + ic('lock') + '</span>';
    return '<button type="button" data-act="edit" data-id="' + h(v.id) + '" class="' + BI + '" title="' + T('Edit', 'সংশোধন') + '">' + ic('pencil') + '</button><button type="button" data-scsdel data-act="del" data-id="' + h(v.id) + '" class="' + BI + '" title="' + T('Delete', 'ডিলিট') + '">' + ic('trash') + '</button>';
  }
  function paintDrafts() {
    var box = $('draftbox'); if (!box) return;
    if (!S.drafts.length) { box.innerHTML = empty(T('No saved draft. Everything is submitted.', 'কোনো খসড়া নেই। সব সাবমিট হয়েছে।')); return; }
    var days = {}; S.drafts.forEach(function (v) { (days[v.visit_date] = days[v.visit_date] || []).push(v); });
    box.innerHTML = Object.keys(days).sort().reverse().map(function (d) {
      return '<div class="flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900 text-white"><span class="text-[11px] font-bold">' + h(niceDay(d)) + '</span><span class="text-[11px] px-1.5 py-0.5 rounded-md bg-amber-500 font-bold">' + days[d].length + ' ' + T('draft', 'খসড়া') + '</span><button type="button" data-act="submit" data-d="' + d + '" class="ml-auto px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer">' + ic('check') + T('Submit', 'সাবমিট') + '</button></div>' +
        days[d].map(function (v) { return visitCard(v, ownActions(v)); }).join('');
    }).join('');
  }
  function visitCard(v, actions) {
    var p = person(v), dr = v.status === 'Draft';
    var m = function (icon, x) { return '<span class="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200/70 dark:border-slate-700 text-[11px]">' + ic(icon, 'w-3 h-3 text-pink-600') + x + '</span>'; };
    var meta = m('cal', h(niceDay(v.visit_date)) + (v.visit_time ? ' · ' + h(time12(v.visit_time)) : ''));
    if (v.visit_area) meta += m('pin', h(v.visit_area));
    if (v.contact_name || v.contact_designation) meta += m('users', h([v.contact_name, v.contact_designation].filter(Boolean).join(' · ')));
    if (v.contact_mobile) meta += m('file', '<a href="tel:' + h(String(v.contact_mobile).replace(/[^\d+]/g, '')) + '">' + h(v.contact_mobile) + '</a>');
    return '<div class="' + BOX + ' p-3"><div class="flex items-start gap-2"><span class="w-7 h-7 rounded-full bg-pink-50 dark:bg-pink-950/50 text-pink-700 dark:text-pink-300 text-[11px] font-black flex items-center justify-center shrink-0" title="' + T('Serial', 'সিরিয়াল') + '">' + h(v.serial) + '</span><div class="min-w-0 flex-1"><div class="text-sm font-black break-words">' + h(v.project_name) + '</div><div class="text-[11px] text-slate-500 dark:text-slate-400 break-words">' + h(v.address) + '</div></div>' +
      chip(dr ? T('Draft', 'খসড়া') : T('Submitted', 'সাবমিট'), dr ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700') + '</div>' +
      '<div class="flex flex-wrap gap-1.5 mt-2">' + meta + '</div>' + (v.details ? '<p class="dv-pre text-xs mt-2 leading-relaxed">' + h(v.details) + '</p>' : '') +
      '<div class="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800">' + avatar(p, true) + '<div class="min-w-0 flex-1"><div class="text-xs font-bold">' + h(p.name) + '</div><div class="text-[10px] text-slate-400">' + h([T('Visited by', 'ভিজিট করেছেন'), p.desig, p.emp].filter(Boolean).join(' · ')) + '</div></div><div class="flex items-center gap-1">' + (actions || '') + '</div></div></div>';
  }
  function setDay(d) {
    if (!d || d > today()) return;
    if (S.edit) { S.edit = null; FORM = blank(); }
    S.day = d; S.mine = []; render(); refresh();
  }
  function dirtyForm() { return FORM && ['project_name', 'address', 'contact_name', 'contact_designation', 'contact_mobile', 'visit_area', 'details'].some(function (k) { return String(FORM[k] || '').trim(); }); }
  function save() {
    if (S.busy) return;
    var row = {};
    FIELDS.forEach(function (k) { row[k] = String(FORM[k] == null ? '' : FORM[k]).trim(); });
    if (!row.project_name) { SCS.toast(T('Enter the project name.', 'প্রজেক্টের নাম দিন।')); $('f_project_name').focus(); return; }
    row.serial = Math.max(1, parseInt(row.serial, 10) || (S.edit ? S.edit.serial : nextSerial()));
    S.busy = true; $('save').disabled = true;
    var job = S.edit ? q(sb.from(TB).update(row).eq('id', S.edit.id).eq('status', 'Draft'))
      : q(sb.from(TB).insert(Object.assign({ user_id: ME.id, visit_date: S.day, status: 'Draft', visitor_name: ME.name }, row)));
    job.then(function () {
      S.edit = null; FORM = blank(); fillForm();
      SCS.toast(T('Saved. Submit at the end of the day.', 'সেভ হয়েছে। দিন শেষে সাবমিট করবেন।'));
      return refresh();
    }).catch(fail).then(function () { S.busy = false; if ($('save')) $('save').disabled = false; });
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
      return [v.serial, v.project_name, v.address, v.contact_name, v.contact_designation, v.contact_mobile, v.visit_area, v.details, person(v).name].join(' ').toLowerCase().indexOf(s) >= 0;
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
    var dateInp = function (x, v) { return '<input type="date" data-x="' + x + '" value="' + v + '" class="' + SEL + '" />'; };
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
      '<button type="button" data-act="print" class="flex items-center gap-1 px-2 py-1 rounded-lg bg-pink-600 hover:bg-pink-700 text-white text-[11px] font-bold cursor-pointer">' + ic('print') + T('Print / PDF', 'প্রিন্ট / PDF') + '</button><button type="button" data-act="csv" class="' + BO + '">' + ic('down') + T('Excel', 'এক্সেল') + '</button></div>' +
      darkBar(T('Total visits', 'মোট ভিজিট'), h(r.label), rows.length, T('Visits', 'ভিজিট')) +
      '<div class="flex flex-wrap items-center gap-1.5">' + seg('fmode', [['date', T('Date', 'তারিখ')], ['range', T('Date range', 'তারিখের সীমা')], ['month', T('Monthly', 'মাসিক')], ['year', T('Year', 'বছর')], ['lifetime', T('Lifetime', 'সর্বমোট')]], f.mode) + pick +
      (adm ? '' : seg('fview', [['cards', T('Cards', 'কার্ড')], ['table', T('Table', 'টেবিল')]], f.view)) + '</div>' + months +
      '<div class="flex flex-wrap items-center gap-1.5">' + ic('users', 'w-3.5 h-3.5 text-slate-400') + '<select data-x="who" class="' + SEL + ' dv-sel">' + whoOptions(f) + '</select><select data-x="sort" class="' + SEL + '">' + SORTS.map(function (s) { return '<option value="' + s[0] + '"' + (f.sort === s[0] ? ' selected' : '') + '>' + T(s[1], s[2]) + '</option>'; }).join('') + '</select></div>' +
      '<input type="search" data-x="q" data-scs-lib="no" value="' + h(f.q) + '" placeholder="' + T('Search project, address, person, area, serial…', 'প্রজেক্ট, ঠিকানা, ব্যক্তি, এরিয়া, সিরিয়াল খুঁজুন…') + '" class="' + inputCls() + '" /></div>';
  }
  function reportTable(rows) {
    return '<div class="dv-tw"><table class="dv-t"><thead><tr><th class="c">SL</th><th>' + T('Date & time', 'তারিখ ও সময়') + '</th><th>' + T('Visited by', 'ভিজিট করেছেন') + '</th><th class="c">' + T('Serial', 'সিরিয়াল') + '</th><th>' + T('Project & address', 'প্রজেক্ট ও ঠিকানা') + '</th><th>' + T('Contact person', 'কন্টাক্ট পারসন') + '</th><th>' + T('Area', 'এরিয়া') + '</th><th>' + T('What happened', 'কী হলো') + '</th></tr></thead><tbody>' +
      rows.map(function (v, i) {
        var p = person(v);
        return '<tr><td class="c">' + (i + 1) + '</td><td style="white-space:nowrap">' + h(niceDay(v.visit_date)) + '<br>' + h(time12(v.visit_time)) + '</td><td><div class="flex items-center gap-2">' + avatar(p, true) + '<span>' + h(p.name) + '</span></div></td><td class="c">' + h(v.serial) + '</td><td><b>' + h(v.project_name) + '</b><br>' + h(v.address) + '</td><td>' + [v.contact_name, v.contact_designation, v.contact_mobile].filter(Boolean).map(h).join('<br>') + '</td><td>' + h(v.visit_area) + '</td><td><div class="dv-pre" style="min-width:160px">' + h(v.details) + '</div></td></tr>';
      }).join('') + '</tbody></table></div>';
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
    var shown = rows.slice(0, f.max);
    var more = rows.length > shown.length ? '<div class="text-center"><button type="button" data-act="more" class="' + BO + '" style="display:inline-flex">' + T('Show more', 'আরও দেখান') + ' (' + (rows.length - shown.length) + ')</button></div>' : '';
    if (!rows.length) { $('list').innerHTML = empty(T('No data', 'কোনো ডাটা নেই')); return; }
    if (S.tab !== 'adm' && f.view === 'table') { $('list').innerHTML = '<div class="' + BOX + ' p-2">' + reportTable(shown) + '</div>' + more; return; }
    $('list').innerHTML = shown.map(function (v) {
      return visitCard(v, S.tab === 'adm' ? '<button type="button" data-act="reopen" data-id="' + h(v.id) + '" class="' + BO + '">' + ic('back') + T('Send back', 'ফেরত দিন') + '</button><button type="button" data-scsdel data-act="admdel" data-id="' + h(v.id) + '" class="' + BI + '" title="' + T('Delete', 'ডিলিট') + '">' + ic('trash') + '</button>' : '');
    }).join('') + more;
  }
  function printList() {
    var f = cur(), rows = sortRows(filtered(f), f.sort); if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।'));
    var who = f.who ? ((PEOPLE[f.who] || {}).full_name || '') : T('All visitors', 'সব ভিজিটর');
    var pa = $('print-area');
    pa.innerHTML = '<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + T('Daily Visit Report', 'ডেইলি ভিজিট রিপোর্ট') + '</b></p><p>' + h(rangeOf(f).label + ' · ' + who) + '</p></div>' + reportTable(rows) +
      '<p style="margin-top:6px;font-weight:700;font-size:12px">' + T('Total visits', 'মোট ভিজিট') + ': ' + rows.length + ' · ' + T('Projects', 'প্রজেক্ট') + ': ' + distinct(rows, K.proj) + '</p>';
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
    var lines = [['SL', 'Date', 'Time', 'Visited By', 'Designation', 'Serial', 'Project Name', 'Address', 'Contact Person', 'Contact Designation', 'Contact Number', 'Visiting Area', 'What Happened']].concat(rows.map(function (v, i) {
      var p = person(v);
      return [i + 1, v.visit_date, time12(v.visit_time), p.name, p.desig, v.serial, v.project_name, v.address, v.contact_name, v.contact_designation, v.contact_mobile, v.visit_area, v.details];
    })).map(function (r) { return r.map(cell).join(','); });
    var r = rangeOf(f), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'SCS-Visit-Report_' + (f.mode === 'lifetime' ? 'lifetime' : r.from + '_' + r.to) + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }
  function adminAction(act, id) {
    if (SCS.role !== 'admin' || !S.admOpen) return;
    var v = find(S.sub, id); if (!v) return;
    var del = act === 'admdel';
    var ask = function () {
      SCS.confirmBox(del ? T('Delete this submitted visit?', 'সাবমিট করা ভিজিটটা ডিলিট করবেন?') : T('Send back for correction?', 'সংশোধনের জন্য ফেরত দেবেন?'),
        person(v).name + ' · ' + v.project_name + ' · ' + niceDay(v.visit_date) + (del ? '' : ' — ' + T('it becomes a draft again, visible only to the visitor.', 'এটা আবার খসড়া হবে, শুধু ভিজিটর দেখবেন।')),
        del ? T('Yes, delete', 'হ্যাঁ, ডিলিট করুন') : T('Yes, send back', 'হ্যাঁ, ফেরত দিন'), del).then(function (ok) {
          if (!ok) return;
          var job = del ? q(sb.from(TB).delete().eq('id', v.id)) : q(sb.rpc('visit_reopen', { p_id: v.id })).then(function () { notify('daily-report.returned', 'Visit sent back for correction', v.project_name + ' · ' + niceDay(v.visit_date), v.user_id); });
          job.then(function () { SCS.toast(del ? T('Deleted', 'ডিলিট হয়েছে') : T('Sent back', 'ফেরত দেওয়া হয়েছে')); return refresh(); }).catch(fail);
        });
    };
    // সাবমিট করা ভিজিট ডিলিট করতে অ্যাডমিন পিন (Super Admin বাদে) — Daily Expense এর মতো
    if (del && !(SCS.superDirect && SCS.superDirect())) askPin(ask); else ask();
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
    if (act === 'navmonth') { var o = S.tab === 'all' ? S.all : S.dash; stepMonth(o, n); o.mode = 'month'; return render(); }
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
    if (act === 'day') return setDay(shiftDay(S.day, n));
    if (act === 'clear') { S.edit = null; FORM = blank(); return fillForm(); }
    if (act === 'edit') {
      v = find(S.drafts, id); if (!v) return;
      S.edit = v; FORM = {}; FIELDS.forEach(function (x) { FORM[x] = v[x]; }); S.addTab = 'edit';
      var other = S.day !== v.visit_date; S.day = v.visit_date; if (other) S.mine = S.drafts.filter(function (x) { return x.visit_date === S.day; });
      render(); window.scrollTo(0, 0); return other ? refresh() : 0;
    }
    if (act === 'del') {
      v = find(S.drafts, id); if (!v) return;
      return SCS.confirmBox(T('Delete this draft?', 'খসড়াটা ডিলিট করবেন?'), v.project_name, T('Yes, delete', 'হ্যাঁ, ডিলিট করুন'), true).then(function (ok) {
        if (!ok) return;
        q(sb.from(TB).delete().eq('id', v.id).eq('status', 'Draft')).then(function () { if (S.edit && S.edit.id === v.id) { S.edit = null; FORM = blank(); fillForm(); } return refresh(); }).catch(fail);
      });
    }
    if (act === 'submit') return submitDay(b.getAttribute('data-d'));
    /* তালিকা */
    if (act === 'fmode') { f.mode = k; f.mon = 0; f.max = 100; return paintList(); }
    if (act === 'fmon') { f.mon = +k; f.max = 100; return paintList(); }
    if (act === 'fview') { f.view = k; return paintList(); }
    if (act === 'fshift') { if (f.mode === 'date') f.date = shiftDay(f.date, n); else if (f.mode === 'year') { f.y += n; f.mon = 0; } else stepMonth(f, n); f.max = 100; if (S.tab === 'all') $('nav').innerHTML = navHtml(); return paintList(); }
    if (act === 'more') { f.max += 100; return paintRows(); }
    if (act === 'print') return printList();
    if (act === 'csv') return csv();
    if (act === 'reopen' || act === 'admdel') return adminAction(act, id);
  }
  function input(e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-f');
    if (k) { FORM[k] = el.value; return; }
    if (el.getAttribute && el.getAttribute('data-x') === 'q') { cur().q = el.value; cur().max = 100; paintRows(); }
  }
  function change(e) {
    var el = e.target, x = el.getAttribute && el.getAttribute('data-x'); if (!x || x === 'q') return;
    if (x === 'day') return setDay(el.value);
    if (x === 'dashdate') { S.dash.date = el.value || today(); el.blur(); return paintDash(); }
    if (x === 'navm' || x === 'navy') { var o = S.tab === 'all' ? S.all : S.dash; o[x === 'navm' ? 'm' : 'y'] = +el.value; if (x === 'navm') o.mode = 'month'; else if (o.mode !== 'year') o.mode = 'month'; o.mon = 0; el.blur(); return render(); }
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

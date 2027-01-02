/* =====================================================================
 *  SCS Scanned & Other Documents — স্ক্যান করা ডকুমেন্ট, PDF, ছবি আর যেকোনো ফাইল রাখার ফাইল ম্যানেজার
 *  (Apps Script থেকে বানানো না; সরাসরি Supabase এর doc_folders, doc_files টেবিল আর scs-files Storage এ চলে)
 *  চেহারা অন্য অ্যাপের মতো (ui.css = SCS Projects এর স্টাইল; হেডার, নেভ, বোতাম একই)।
 *  - Dashboard · Files (ফোল্ডার, কার্ড/লিস্ট, সার্চ, ফিল্টার, ট্যাগ, মার্ক করে অনেক ফাইল একসাথে) · Starred · Trash
 *  - যেকোনো ফাইল আপলোড (বাছাই / টেনে ছাড়া / ফোনে ক্যামেরা); একাধিক ছবি জুড়ে একটা PDF ("স্ক্যান থেকে PDF")
 *  - ফাইল খুলে দেখা: PDF, ছবি, ভিডিও/অডিও, টেক্সট; অন্য ফাইল ডাউনলোড
 *  - ডিলিট = ট্র্যাশে (ফেরানো যায়); পুরোপুরি মোছা শুধু অ্যাপ Admin — মোছার আগে Storage ফাইল কখনও আগে মোছা হয় না
 * ===================================================================== */
(function () {
  'use strict';
  var APP = 'scanned-docs', TF = 'doc_folders', TI = 'doc_files', BUCKET = 'scs-files';
  var EMBED = /[?&]scs_embed=admin\b/.test(location.search) && window.top !== window;
  var MAXB = 50 * 1048576;
  var ME, sb;
  var D = { folders: [], files: [], ready: false };

  var L = function (en, bn) { return SCS.t(en, bn); };
  var esc = function (s) { return SCS.esc(s == null ? '' : String(s)); };
  var $ = function (id) { return document.getElementById(id); };
  var uid = function () { return (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); };

  var TZ = (window.SCS_CONFIG || {}).TIMEZONE || 'Asia/Dhaka';
  function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
  var MN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MB = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  var dmy = function (d) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? +m[3] + ' ' + (SCS.lang === 'bn' ? MB : MN)[+m[2] - 1] + ' ' + m[1] : ''; };
  var dstamp = function (t) { if (!t) return ''; var d = new Date(t); return isNaN(d) ? '' : dmy(new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)); };
  function size(b) { b = Number(b) || 0; if (b < 1024) return b + ' B'; if (b < 1048576) return (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB'; if (b < 1073741824) return (b / 1048576).toFixed(1) + ' MB'; return (b / 1073741824).toFixed(2) + ' GB'; }

  var S = {
    view: 'dash', fid: '', q: '', here: false, type: 'all', tag: '', sort: 'date', dir: 'desc', vm: 'card', sel: {}, prev: '', pvIds: [],
    theme: localStorage.getItem('scs_docs_theme') || 'light'
  };
  try { S.vm = localStorage.getItem('scs_docs_vm') || 'card'; } catch (e) {}

  /* ---------- আইকন ---------- */
  var IC = {
    dash: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9Z"/>',
    trash: '<path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    up: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
    down: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M18 6 6 18M6 6l12 12"/>', check: '<path d="M20 6 9 17l-5-5"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    edit: '<path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/>',
    move: '<path d="M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
    list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
    globe: '<circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20M2 12h20"/>',
    moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M6.3 17.7l-1.4 1.4M19.1 4.9l-1.4 1.4"/>',
    out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    cam: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3Z"/><circle cx="12" cy="13" r="3.5"/>',
    ext: '<path d="M15 3h6v6M10 14 21 3M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
    info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
    back: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>', tag: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><path d="M7.5 7.5h.01"/>',
    cl: '<path d="m15 18-6-6 6-6"/>', cr: '<path d="m9 18 6-6-6-6"/>', zip: '<path d="M21 8v13H3V8M1 3h22v5H1zM10 12h4"/>'
  };
  var ic = function (k, cls) { return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="' + (cls || 'w-4 h-4') + '">' + (IC[k] || '') + '</svg>'; };

  var BTN_P = 'px-3.5 py-1.5 rounded-xl bg-pink-600 hover:bg-pink-700 text-white text-xs font-bold shadow-sm shadow-pink-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer';
  var BTN_S = 'flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-slate-700 active:scale-95 transition-all cursor-pointer';
  var BTN_D = 'flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white active:scale-95 transition-all cursor-pointer';
  var NAVB = 'flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all cursor-pointer active:scale-95 ';
  var NAV_ON = NAVB + 'bg-pink-600 text-white shadow-sm shadow-pink-600/30';
  var NAV_OFF = NAVB + 'text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-pink-50 dark:hover:bg-slate-700';
  var HB = 'flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-white/15 hover:bg-white/25 active:scale-95 transition-all border border-white/25 cursor-pointer text-white';

  /* ---------- ফাইলের ধরন ---------- */
  var KINDS = {
    pdf: ['PDF', '📕', '#dc2626'], image: [L('Images', 'ছবি'), '🖼️', '#0891b2'], word: ['Word', '📘', '#2563eb'], excel: ['Excel', '📗', '#16a34a'],
    ppt: ['PowerPoint', '📙', '#ea580c'], text: [L('Text', 'টেক্সট'), '📄', '#64748b'], video: [L('Video', 'ভিডিও'), '🎞️', '#7c3aed'], audio: [L('Audio', 'অডিও'), '🎵', '#c026d3'],
    zip: ['ZIP', '🗜️', '#a16207'], other: [L('Other', 'অন্যান্য'), '📎', '#475569']
  };
  function extOf(name) { var m = /\.([A-Za-z0-9]{1,8})$/.exec(String(name || '')); return m ? m[1].toLowerCase() : ''; }
  function kindOf(f) {
    var e = extOf(f.file_name || f.title), m = String(f.mime || '').toLowerCase();
    if (e === 'pdf' || m === 'application/pdf') return 'pdf';
    if (/^image\//.test(m) || /^(jpe?g|png|gif|webp|bmp|svg|heic|heif|tiff?|avif)$/.test(e)) return 'image';
    if (/^(docx?|rtf|odt)$/.test(e)) return 'word';
    if (/^(xlsx?|csv|ods)$/.test(e)) return 'excel';
    if (/^(pptx?|odp)$/.test(e)) return 'ppt';
    if (/^video\//.test(m) || /^(mp4|mov|avi|mkv|webm|3gp)$/.test(e)) return 'video';
    if (/^audio\//.test(m) || /^(mp3|wav|m4a|ogg|aac)$/.test(e)) return 'audio';
    if (/^(zip|rar|7z|gz|tar)$/.test(e)) return 'zip';
    if (/^text\//.test(m) || /^(txt|md|json|xml|log|ini)$/.test(e)) return 'text';
    return 'other';
  }
  var tagsOf = function (f) { return String(f.tags || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); };

  /* ---------- ফোল্ডার ---------- */
  var live = function (x) { return !x.deleted_at; };
  var folder = function (id) { return D.folders.filter(function (f) { return f.id === id; })[0]; };
  var fileById = function (id) { return D.files.filter(function (f) { return f.id === id; })[0]; };
  var subfolders = function (pid) { return D.folders.filter(function (f) { return live(f) && (f.parent_id || '') === (pid || ''); }).sort(function (a, b) { return a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }); }); };
  function pathOf(id) { var out = [], g = 0, f = folder(id); while (f && g++ < 2000) { out.unshift(f); f = f.parent_id ? folder(f.parent_id) : null; } return out; }
  var pathName = function (id) { return pathOf(id).map(function (f) { return f.name; }).join(' / '); };
  function descendants(id) { var out = [], q = [id], g = 0; while (q.length && g++ < 100000) { var c = q.shift(); D.folders.forEach(function (f) { if ((f.parent_id || '') === c && out.indexOf(f.id) < 0) { out.push(f.id); q.push(f.id); } }); } return out; }
  var filesIn = function (fid) { return D.files.filter(function (f) { return live(f) && (f.folder_id || '') === (fid || ''); }); };
  function itemCount(fid) { var ids = [fid].concat(descendants(fid)); return D.files.filter(function (f) { return live(f) && ids.indexOf(f.folder_id || '') >= 0; }).length; }

  /* ---------- তালিকা (ফোল্ডার / সার্চ / ফিল্টার) ---------- */
  function filtering() { return !!(S.q.trim() || S.tag || S.type !== 'all'); }
  function listing() {
    var words = S.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    var files = D.files.filter(live), glob = (S.view === 'starred') || (filtering() && !S.here);
    if (S.view === 'starred') files = files.filter(function (f) { return f.starred; });
    else if (!glob) files = files.filter(function (f) { return (f.folder_id || '') === S.fid; });
    if (S.type !== 'all') files = files.filter(function (f) { return kindOf(f) === S.type; });
    if (S.tag) files = files.filter(function (f) { return tagsOf(f).map(function (t) { return t.toLowerCase(); }).indexOf(S.tag.toLowerCase()) >= 0; });
    if (words.length) files = files.filter(function (f) {
      var h = [f.title, f.file_name, f.tags, f.note, f.by_name, pathName(f.folder_id || '')].join(' ').toLowerCase(); return words.every(function (w) { return h.indexOf(w) >= 0; });
    });
    var dir = S.dir === 'asc' ? 1 : -1;
    files.sort(function (a, b) {
      var r = S.sort === 'name' ? a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' }) : S.sort === 'size' ? (a.size - b.size) : S.sort === 'type' ? kindOf(a).localeCompare(kindOf(b)) : String(a.doc_date || a.created_at).localeCompare(String(b.doc_date || b.created_at)) || String(a.created_at).localeCompare(String(b.created_at));
      return r * dir;
    });
    var folders = [];
    if (S.view === 'files' && !filtering()) folders = subfolders(S.fid);
    else if (S.view === 'files' && words.length && !S.here) folders = D.folders.filter(function (f) { return live(f) && words.every(function (w) { return (pathName(f.id)).toLowerCase().indexOf(w) >= 0; }); });
    return { files: files, folders: folders, glob: glob };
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
    return Promise.all([fetchAll(TF, 'created_at'), fetchAll(TI, 'created_at')]).then(function (r) { D.folders = r[0]; D.files = r[1]; D.ready = true; loadError = ''; });
  }
  function refresh() { return load().then(function () { render(); }, function (e) { loadError = SCS.err(e); render(); }); }
  var fail = function (e) { SCS.toast('⚠️ ' + SCS.err(e)); };
  var isAdmin = function () { return SCS.role === 'admin'; };
  var upd = function (table, patch, ids) { return SCS.q(sb.from(table).update(patch).in('id', ids)); };

  /* ---------- সাইন করা URL (ছবির থাম্বনেইল, প্রিভিউ) ---------- */
  var urls = {};
  function signMany(paths) {
    var need = paths.filter(function (p) { return !urls[p] || urls[p].exp < Date.now(); });
    if (!need.length) return Promise.resolve();
    return SCS.q(sb.storage.from(BUCKET).createSignedUrls(need, 3000)).then(function (r) {
      (r || []).forEach(function (x) { if (x && x.signedUrl) urls[x.path || ''] = { url: x.signedUrl, exp: Date.now() + 2800 * 1000 }; });
    });
  }
  function signed(path) { return signMany([path]).then(function () { if (!urls[path]) throw new Error(L('Could not open the file', 'ফাইল খোলা যায়নি')); return urls[path].url; }); }
  function thumbs() {
    var els = [].slice.call(document.querySelectorAll('[data-th]')), paths = els.map(function (e) { return e.getAttribute('data-th'); });
    if (!paths.length) return;
    signMany(paths.slice(0, 60)).then(function () {
      els.forEach(function (e) { var u = urls[e.getAttribute('data-th')]; if (u) e.style.backgroundImage = 'url("' + u.url + '")'; });
    }).catch(function () {});
  }

  /* ---------- মডাল ---------- */
  function modal(inner, wide) {
    $('modal').innerHTML = '<div class="sd sd-mod" data-a="mbg"><div class="sd-box' + (wide ? ' wide' : '') + '" data-stop="1">' + inner + '</div></div>';
    var f = $('modal').querySelector('[autofocus]'); if (f) setTimeout(function () { f.focus(); try { f.select(); } catch (e) {} }, 40);
  }
  var closeModal = function () { $('modal').innerHTML = ''; S.prev = ''; };
  var lbl = function (t, inner) { return '<label class="sd-lbl">' + t + '</label>' + inner; };
  var foot = function (okLabel, danger) { return '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" data-a="mclose" class="' + BTN_S + '">' + L('Cancel', 'বাতিল') + '</button><button type="submit" class="' + (danger ? BTN_D : BTN_P) + '">' + esc(okLabel) + '</button></div>'; };

  /* ---------- হেডার, নেভ ---------- */
  function header() {
    return '<header class="no-print sticky top-0 z-40 w-full bg-pink-600 text-white shadow-md"><div class="w-full px-2 sm:px-3 lg:px-4 h-10 flex items-center justify-between gap-2"><div class="flex items-center gap-2">' +
      '<div class="bg-white text-slate-900 px-2 py-0.5 rounded-lg shadow-xs flex items-center gap-1.5 border border-pink-200 cursor-pointer" data-a="nav" data-v="dash"><img data-scs-logo alt="SCS Logo" class="pj-tlogo" src="' + esc(SCS.logo) + '"><span class="font-extrabold text-xs sm:text-sm tracking-tight whitespace-nowrap text-slate-900">' + L('SCS Scanned &amp; Other Documents', 'SCS স্ক্যানড ও অন্যান্য ডকুমেন্ট') + '</span></div>' +
      '<div class="hidden md:flex items-baseline gap-2 text-[10px]"><span class="font-bold text-white">Swarup Construction Solution</span><span class="italic text-pink-200">"Honesty is our Business Capital"</span></div></div>' +
      '<div class="flex items-center gap-1">' +
      '<button type="button" data-a="lang" class="' + HB + '">' + ic('globe') + '<span class="font-bold">' + (SCS.lang === 'bn' ? 'EN' : 'বাং') + '</span></button>' +
      '<button type="button" data-a="theme" title="Dark Mode" class="p-1 rounded-lg bg-white/15 hover:bg-white/25 active:scale-95 transition-all border border-white/25 cursor-pointer text-white">' + ic(S.theme === 'dark' ? 'sun' : 'moon') + '</button>' +
      '<button type="button" data-a="logout" title="Logout" class="p-1 rounded-lg bg-rose-700/80 hover:bg-rose-800 active:scale-95 transition-all border border-rose-500/40 cursor-pointer text-white">' + ic('out') + '</button></div></div></header>';
  }
  function trashCount() { return D.files.filter(function (f) { return f.deleted_at && !f.del_batch; }).length + D.folders.filter(function (f) { return f.deleted_at && f.del_batch === f.id; }).length; }
  function nav() {
    var v = S.view;
    var btn = function (key, icn, label, extra) { return '<button type="button" data-a="nav" data-v="' + key + '" class="' + (v === key ? NAV_ON : NAV_OFF) + '">' + ic(icn) + '<span>' + label + '</span>' + (extra || '') + '</button>'; };
    var tc = trashCount();
    return '<nav class="no-print w-full bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 transition-colors shadow-xs"><div class="w-full px-2 sm:px-3 lg:px-4"><div class="flex flex-row flex-wrap items-center gap-1.5 py-1">' +
      btn('dash', 'dash', L('Dashboard', 'ড্যাশবোর্ড')) + btn('files', 'folder', L('Files', 'ফাইল')) + btn('starred', 'star', L('Starred', 'স্টার')) +
      btn('trash', 'trash', L('Trash', 'ট্র্যাশ'), tc ? '<span style="background:#e11d48;color:#fff;border-radius:999px;padding:0 6px;font-size:10px">' + tc + '</span>' : '') +
      '</div></div></nav>';
  }

  /* ---------- ড্যাশবোর্ড ---------- */
  function statBox(icn, n, label, color) { return '<div class="sd-card sd-stat"><div style="width:42px;height:42px;border-radius:14px;background:' + color + '22;color:' + color + ';display:flex;align-items:center;justify-content:center">' + ic(icn, 'w-5 h-5') + '</div><div><div class="n">' + n + '</div><div class="l">' + label + '</div></div></div>'; }
  function dashView() {
    var files = D.files.filter(live), total = files.reduce(function (s, f) { return s + (Number(f.size) || 0); }, 0);
    var mo = today().slice(0, 7), month = files.filter(function (f) { return String(f.created_at).slice(0, 7) === mo; }).length;
    var by = {}; files.forEach(function (f) { var k = kindOf(f); by[k] = by[k] || { n: 0, s: 0 }; by[k].n++; by[k].s += Number(f.size) || 0; });
    var max = Math.max.apply(null, Object.keys(by).map(function (k) { return by[k].n; }).concat([1]));
    var bars = Object.keys(by).sort(function (a, b) { return by[b].n - by[a].n; }).map(function (k) {
      return '<div data-a="ftype" data-v="' + k + '" style="cursor:pointer"><span style="width:92px;font-weight:800">' + KINDS[k][1] + ' ' + KINDS[k][0] + '</span><div class="b" style="width:' + Math.max(3, Math.round(by[k].n / max * 100)) + '%;background:' + KINDS[k][2] + '"></div><span style="color:var(--sd-mut)">' + by[k].n + ' · ' + size(by[k].s) + '</span></div>';
    }).join('') || '<div class="sd-empty">' + L('No files yet', 'এখনও কোনো ফাইল নেই') + '</div>';
    var recent = files.slice().sort(function (a, b) { return String(b.created_at).localeCompare(String(a.created_at)); }).slice(0, 8);
    var rlist = recent.map(function (f) { return '<div class="sd-folder" data-a="open" data-id="' + f.id + '" style="cursor:pointer;padding:7px 4px"><div class="fi" style="width:34px;height:34px;background:' + KINDS[kindOf(f)][2] + '22;color:' + KINDS[kindOf(f)][2] + '">' + KINDS[kindOf(f)][1] + '</div><div style="min-width:0"><div class="sd-name" style="-webkit-line-clamp:1">' + esc(f.title) + '</div><div class="sd-sub"><span>' + esc(pathName(f.folder_id || '') || L('Root', 'মূল')) + '</span><span>' + size(f.size) + '</span><span>' + dstamp(f.created_at) + '</span></div></div></div>'; }).join('') || '<div class="sd-empty">—</div>';
    var tags = {}; files.forEach(function (f) { tagsOf(f).forEach(function (t) { var k = t.toLowerCase(); tags[k] = tags[k] || { n: 0, t: t }; tags[k].n++; }); });
    var tlist = Object.keys(tags).sort(function (a, b) { return tags[b].n - tags[a].n; }).slice(0, 24).map(function (k) { return '<span class="sd-tg" data-a="ftag" data-v="' + esc(tags[k].t) + '">' + esc(tags[k].t) + ' · ' + tags[k].n + '</span>'; }).join('') || '<span style="color:var(--sd-mut);font-size:12px">' + L('No tags yet — add tags to find files faster', 'এখনও ট্যাগ নেই — ট্যাগ দিলে ফাইল দ্রুত পাবেন') + '</span>';
    return '<div class="sd"><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-bottom:12px">' +
      statBox('file', files.length, L('Files', 'ফাইল'), '#db2777') + statBox('folder', D.folders.filter(live).length, L('Folders', 'ফোল্ডার'), '#d97706') + statBox('zip', size(total), L('Storage used', 'স্টোরেজ ব্যবহার'), '#0891b2') + statBox('up', month, L('Added this month', 'এই মাসে যোগ'), '#16a34a') + '</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:12px"><button type="button" data-a="upload" class="' + BTN_P + '">' + ic('up') + '<span>' + L('Upload files', 'ফাইল আপলোড') + '</span></button><button type="button" data-a="camera" class="' + BTN_S + '">' + ic('cam') + '<span>' + L('Scan with camera', 'ক্যামেরায় স্ক্যান') + '</span></button><button type="button" data-a="nav" data-v="files" class="' + BTN_S + '">' + ic('folder') + '<span>' + L('Browse files', 'ফাইল দেখুন') + '</span></button></div>' +
      '<div class="sd-two"><div class="sd-card" style="padding:14px"><div style="font-weight:900;font-size:13px;margin-bottom:6px">' + L('By file type', 'ফাইলের ধরন অনুযায়ী') + '</div><div class="sd-bars">' + bars + '</div></div>' +
      '<div class="sd-card" style="padding:14px"><div style="font-weight:900;font-size:13px;margin-bottom:6px">' + L('Recently added', 'সম্প্রতি যোগ করা') + '</div>' + rlist + '</div></div>' +
      '<div class="sd-card" style="padding:14px;margin-top:12px"><div style="font-weight:900;font-size:13px;margin-bottom:8px;display:flex;gap:6px;align-items:center">' + ic('tag') + '<span>' + L('Tags', 'ট্যাগ') + '</span></div>' + tlist + '</div></div>';
  }

  /* ---------- ফাইল তালিকা ---------- */
  function crumbs() {
    var h = '<button type="button" data-a="gofolder" data-id="" class="' + (S.fid ? '' : 'on') + '">🏠 ' + L('All files', 'সব ফাইল') + '</button>';
    pathOf(S.fid).forEach(function (f, i, a) { h += '<span>›</span><button type="button" data-a="gofolder" data-id="' + f.id + '" class="' + (i === a.length - 1 ? 'on' : '') + '">' + esc(f.name) + '</button>'; });
    return '<div class="sd-crumb">' + h + '</div>';
  }
  function chips(files) {
    var all = D.files.filter(live), cnt = {};
    all.forEach(function (f) { var k = kindOf(f); cnt[k] = (cnt[k] || 0) + 1; });
    var h = '<button type="button" data-a="ftype" data-v="all" class="sd-chip' + (S.type === 'all' ? ' on' : '') + '">' + L('All', 'সব') + '</button>';
    Object.keys(KINDS).forEach(function (k) { if (cnt[k]) h += '<button type="button" data-a="ftype" data-v="' + k + '" class="sd-chip' + (S.type === k ? ' on' : '') + '">' + KINDS[k][1] + ' ' + KINDS[k][0] + ' <b>' + cnt[k] + '</b></button>'; });
    if (S.tag) h += '<button type="button" data-a="ftag" data-v="" class="sd-chip on">🏷 ' + esc(S.tag) + ' ✕</button>';
    return h;
  }
  /* ---------- ডিলিট: ৩ ধাপে কনফার্ম, প্রতি ধাপে বোতামের জায়গা বদলায় ---------- */
  var askOnce = SCS.confirmBox;
  SCS.confirmBox = function (title, text, ok, danger) {
    if (!danger) return askOnce.apply(SCS, arguments);
    return new Promise(function (res) {
      var w = document.createElement('div'), step = 1;
      var pos = [['center', 'center', 'row'], ['flex-start', 'flex-start', 'row-reverse'], ['flex-end', 'flex-end', 'column-reverse']];
      var end = function (v) { w.remove(); res(v); };
      var draw = function () {
        var p = pos[step - 1];
        w.style.cssText = 'position:fixed;inset:0;z-index:2147483600;display:flex;padding:24px;background:rgba(2,6,23,.65);align-items:' + p[0] + ';justify-content:' + p[1];
        w.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:16px;padding:18px;width:340px;max-width:100%;overflow-wrap:anywhere"><b>⚠️ ' + esc(title) + ' (' + step + '/3)</b><p style="font-size:13px;margin:8px 0 14px">' + esc(text) + '</p>' +
          '<div style="display:flex;gap:28px;justify-content:space-between;flex-direction:' + p[2] + '"><button type="button" class="' + BTN_S + '" data-no>' + L('Cancel', 'বাতিল') + '</button><button type="button" class="' + BTN_D + '" data-yes disabled>' + esc(step < 3 ? ok : '‼ ' + ok) + '</button></div></div>';
        var y = w.querySelector('[data-yes]'), n = w.querySelector('[data-no]');
        setTimeout(function () { y.disabled = false; }, 700);
        n.onclick = function () { end(false); };
        y.onclick = function (e) { e.stopPropagation(); if (step === 3) return end(true); step++; draw(); };
        n.focus();
      };
      w.onclick = function (e) { e.stopPropagation(); };
      document.body.appendChild(w); draw();
    });
  };

  /* ---------- পিডিএফ ভিউয়ার (pdf.js): দরকার মতো পাতা লোড, বড় ফাইলও চলে ---------- */
  var PDFJS = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', pdfLib;
  function loadPdfLib() {
    return pdfLib || (pdfLib = new Promise(function (res, rej) {
      var sc = document.createElement('script'); sc.src = PDFJS + 'pdf.min.js';
      sc.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.js'; res(window.pdfjsLib); };
      sc.onerror = function () { pdfLib = null; sc.remove(); rej(new Error('pdf.js')); };
      document.head.appendChild(sc);
    }));
  }
  function showPdf(holder, url) {
    var box = document.createElement('div'); box.className = 'sd-pdf';
    box.innerHTML = '<div class="sd-zoom"><button type="button">−</button><span></span><button type="button">＋</button></div><div class="sd-pages"><p>' + L('Loading PDF…', 'পিডিএফ লোড হচ্ছে…') + '</p></div>';
    var old = holder.querySelector('.none'); if (old) old.remove();
    holder.insertBefore(box, holder.firstChild);
    var pages = box.lastChild, label = box.querySelector('span'), zoom = 1, io;
    var failed = function () { box.outerHTML = '<iframe src="' + esc(url) + '"></iframe>'; };
    loadPdfLib().then(function (lib) {
      var task = lib.getDocument({ url: url, isEvalSupported: false, cMapUrl: PDFJS + 'cmaps/', cMapPacked: true, rangeChunkSize: 1048576 });
      task.onProgress = function (p) { var m = pages.querySelector('p'); if (m && p.total) m.textContent = L('Loading PDF… ', 'পিডিএফ লোড হচ্ছে… ') + Math.min(100, Math.round(p.loaded / p.total * 100)) + '%'; };
      return task.promise;
    }).then(function (doc) {
      function draw(el) {
        if (el.firstChild) return;
        var c = document.createElement('canvas'), z = zoom; el.appendChild(c);
        doc.getPage(+el.dataset.n).then(function (pg) {
          if (!c.isConnected || z !== zoom) return;
          var base = pg.getViewport({ scale: 1 }), cssW = Math.min(pages.clientWidth - 16, 1200) * zoom, sc = cssW / base.width;
          var k = Math.min(window.devicePixelRatio || 1, Math.sqrt(12e6 / (cssW * base.height * sc))), vp = pg.getViewport({ scale: sc * k });
          c.width = vp.width; c.height = vp.height; c.style.width = cssW + 'px';
          el.style.width = cssW + 'px'; el.style.minHeight = (base.height * sc) + 'px';
          pg.render({ canvasContext: c.getContext('2d'), viewport: vp });
        });
      }
      function layout() {
        if (io) io.disconnect();
        pages.innerHTML = ''; label.textContent = Math.round(zoom * 100) + '% · ' + doc.numPages + L(' page(s)', ' পাতা');
        var w = Math.min(pages.clientWidth - 16, 1200) * zoom;
        io = new IntersectionObserver(function (list) { list.forEach(function (x) { if (x.isIntersecting) draw(x.target); else x.target.innerHTML = ''; }); }, { root: pages, rootMargin: '900px' });
        for (var n = 1; n <= doc.numPages; n++) { var d = document.createElement('div'); d.className = 'sd-page'; d.dataset.n = n; d.style.width = w + 'px'; d.style.minHeight = (w * 1.414) + 'px'; pages.appendChild(d); io.observe(d); }
      }
      var b = box.querySelectorAll('.sd-zoom button');
      b[0].onclick = function () { zoom = Math.max(0.5, zoom - 0.25); layout(); };
      b[1].onclick = function () { zoom = Math.min(3, zoom + 0.25); layout(); };
      layout();
    }).catch(failed);
  }

  function toolbar() {
    var sortOpts = [['date', L('Date', 'তারিখ')], ['name', L('Name', 'নাম')], ['size', L('Size', 'সাইজ')], ['type', L('Type', 'ধরন')]].map(function (o) { return '<option value="' + o[0] + '"' + (S.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('');
    var vm = function (k, icn) { return '<button type="button" data-a="vm" data-v="' + k + '" class="' + (S.vm === k ? NAV_ON : NAV_OFF) + '" title="' + k + '">' + ic(icn) + '</button>'; };
    return '<div class="sd-bar">' +
      '<div class="sd-search">' + ic('search') + '<input data-f="q" value="' + esc(S.q) + '" placeholder="' + L('Search name, tag, note…', 'নাম, ট্যাগ, নোট খুঁজুন…') + '" autocomplete="off"></div>' +
      '<select data-f="sort" class="sd-in">' + sortOpts + '</select>' +
      '<button type="button" data-a="dir" class="' + BTN_S + '" title="' + L('Sort order', 'ক্রম') + '">' + (S.dir === 'asc' ? '↑' : '↓') + '</button>' +
      vm('card', 'grid') + vm('list', 'list') +
      '<span style="flex:1"></span>' +
      (S.view === 'files' ? '<button type="button" data-a="newfolder" class="' + BTN_S + '">' + '<span>' + L('New folder', 'নতুন ফোল্ডার') + '</span></button>' : '') +
      '<button type="button" data-a="camera" class="' + BTN_S + '" title="' + L('Scan with camera', 'ক্যামেরায় স্ক্যান') + '">' + ic('cam') + '</button>' +
      '<button type="button" data-a="upfolder" class="' + BTN_S + '">' + '<span>' + L('Upload folder', 'ফোল্ডার আপলোড') + '</span></button>' +
      '<button type="button" data-a="upload" class="' + BTN_P + '">' + ic('up') + '<span>' + L('Upload', 'আপলোড') + '</span></button></div>';
  }
  function selBar(l) {
    var fk = Object.keys(S.sel).filter(function (k) { return S.sel[k] && k.charAt(0) === 'd'; }), ik = Object.keys(S.sel).filter(function (k) { return S.sel[k] && k.charAt(0) !== 'd'; });
    var n = fk.length + ik.length; if (!n) return '';
    return '<div class="sd-sel"><b style="margin-right:auto">' + n + ' ' + L('selected', 'টি মার্ক') + '</b>' +
      '<button type="button" data-a="selall" class="' + BTN_S + '">' + L('Select all', 'সব মার্ক') + '</button>' +
      '<button type="button" data-a="bdown" class="' + BTN_S + '">' + ic('zip') + '<span>' + L('Download', 'ডাউনলোড') + '</span></button>' +
      (ik.length ? '<button type="button" data-a="btag" class="' + BTN_S + '">' + ic('tag') + '<span>' + L('Tags', 'ট্যাগ') + '</span></button>' : '') +
      '<button type="button" class="' + BTN_S + '" data-a="bcopy">⧉ ' + L('Copy', 'কপি') + '</button>' + '<button type="button" data-a="bmove" class="' + BTN_S + '">' + ic('move') + '<span>' + L('Move', 'সরান') + '</span></button>' +
      (ik.length >= 2 && ik.every(function (id) { var f = fileById(id); return f && kindOf(f) === 'image'; }) ? '<button type="button" data-a="bpdf" class="' + BTN_S + '">' + ic('file') + '<span>' + L('Make one PDF', 'একটা PDF বানান') + '</span></button>' : '') +
      '<button type="button" data-a="bdel" class="' + BTN_D + '">' + ic('trash') + '<span>' + L('Delete', 'ডিলিট') + '</span></button>' +
      '<button type="button" data-a="selclr" class="' + BTN_S + '">' + ic('x') + '</button></div>';
  }
  function fileCard(f) {
    var k = kindOf(f), on = S.sel[f.id], th = k === 'image' ? ' data-th="' + esc(f.path) + '"' : '';
    return '<div class="sd-item' + (on ? ' sel' : '') + '" data-a="open" data-id="' + f.id + '"><div class="sd-ck' + (on ? ' on' : '') + '" data-a="sel" data-id="' + f.id + '">' + (on ? ic('check', 'w-3 h-3') : '') + '</div>' +
      '<button type="button" class="sd-star' + (f.starred ? ' on' : '') + '" data-a="star" data-id="' + f.id + '">' + ic('star', 'w-4 h-4').replace('fill="none"', f.starred ? 'fill="currentColor"' : 'fill="none"') + '</button>' +
      '<div class="sd-th"' + th + '>' + (k === 'image' ? '' : KINDS[k][1]) + '<span class="sd-ext" style="background:' + KINDS[k][2] + '">' + esc((extOf(f.file_name) || k).toUpperCase()) + '</span></div>' +
      '<button type="button" class="sd-dots" data-a="imenu" data-id="' + f.id + '" title="' + L('Options', 'অপশন') + '">⋮</button>' +
      '<div class="sd-meta"><div class="sd-name">' + esc(f.title) + '</div><div class="sd-sub"><span>' + size(f.size) + '</span><span>' + (dmy(f.doc_date) || dstamp(f.created_at)) + '</span></div>' +
      (listing_glob ? '<div class="sd-sub"><span>📁 ' + esc(pathName(f.folder_id || '') || L('Root', 'মূল')) + '</span></div>' : '') +
      (tagsOf(f).length ? '<div style="margin-top:4px">' + tagsOf(f).slice(0, 3).map(function (t) { return '<span class="sd-tg" data-a="ftag" data-v="' + esc(t) + '">' + esc(t) + '</span>'; }).join('') + '</div>' : '') + '</div></div>';
  }
  function folderCard(f) {
    var on = S.sel['d' + f.id], c = itemCount(f.id), sc = subfolders(f.id).length;
    return '<div class="sd-item sd-folder' + (on ? ' sel' : '') + '" data-a="gofolder" data-id="' + f.id + '"><div class="sd-ck' + (on ? ' on' : '') + '" data-a="sel" data-id="d' + f.id + '" style="top:4px;left:4px">' + (on ? ic('check', 'w-3 h-3') : '') + '</div>' + '<div class="fi">📁</div><div style="min-width:0;flex:1"><div class="sd-name" style="-webkit-line-clamp:1">' + esc(f.name) + '</div><div class="sd-sub"><span>' + c + ' ' + L('files', 'ফাইল') + '</span>' + (sc ? '<span>' + sc + ' ' + L('folders', 'ফোল্ডার') + '</span>' : '') + '</div></div>' + '<button type="button" class="sd-dots" data-a="imenu" data-id="' + 'd' + f.id + '" title="' + L('Options', 'অপশন') + '">⋮</button>' + '</div>';
  }
  var listing_glob = false;
  function filesView(trashOnly) {
    var l = listing(); listing_glob = l.glob;
    var head = '<div class="sd">' + selBar(l) + toolbar() +
      '<div class="sd-bar" style="margin-top:-2px">' + (S.view === 'files' ? crumbs() : '<div class="sd-crumb"><button type="button" class="on">⭐ ' + L('Starred files', 'স্টার দেওয়া ফাইল') + '</button></div>') + '</div>' +
      '<div class="sd-bar">' + chips(l.files) + (filtering() && S.view === 'files' ? '<button type="button" data-a="here" class="sd-chip' + (S.here ? ' on' : '') + '">' + (S.here ? L('Only this folder', 'শুধু এই ফোল্ডার') : L('Everywhere', 'সব ফোল্ডারে')) + '</button>' : '') + '</div>';
    if (!l.files.length && !l.folders.length) {
      return head + '<div class="sd-card sd-empty">' + (filtering() ? L('No file matches.', 'কোনো ফাইল মেলেনি।') : S.view === 'starred' ? L('No starred files yet. Tap ☆ on a file.', 'এখনও স্টার দেওয়া ফাইল নেই। ফাইলে ☆ চাপুন।') : L('This folder is empty. Upload files or drop them here.', 'ফোল্ডারটা খালি। ফাইল আপলোড করুন বা এখানে টেনে ছাড়ুন।')) + '</div></div>';
    }
    if (S.vm === 'list') {
      var rows = l.folders.map(function (f) { return '<tr class="row" data-a="gofolder" data-id="' + f.id + '"><td style="width:28px"><div class="sd-ck' + (S.sel['d' + f.id] ? ' on' : '') + '" style="position:static" data-a="sel" data-id="d' + f.id + '">' + (S.sel['d' + f.id] ? ic('check', 'w-3 h-3') : '') + '</div></td><td colspan="2"><b>📁 ' + esc(f.name) + '</b></td><td>—</td><td class="sd-hide-sm">' + itemCount(f.id) + ' ' + L('files', 'ফাইল') + '</td><td class="sd-hide-sm"></td><td style="text-align:right">' + '<button type="button" class="sd-dots" data-a="imenu" data-id="' + 'd' + f.id + '" title="' + L('Options', 'অপশন') + '">⋮</button>' + '</td></tr>'; }).join('') +
        l.files.map(function (f) {
          var k = kindOf(f), on = S.sel[f.id];
          return '<tr class="row' + (on ? ' sel' : '') + '" data-a="open" data-id="' + f.id + '"><td style="width:28px"><div class="sd-ck' + (on ? ' on' : '') + '" style="position:static" data-a="sel" data-id="' + f.id + '">' + (on ? ic('check', 'w-3 h-3') : '') + '</div></td>' +
            '<td style="width:30px;font-size:18px">' + KINDS[k][1] + '</td><td><b>' + esc(f.title) + '</b>' + (l.glob ? '<div class="sd-sub"><span>📁 ' + esc(pathName(f.folder_id || '') || L('Root', 'মূল')) + '</span></div>' : '') + '<div>' + tagsOf(f).map(function (t) { return '<span class="sd-tg" data-a="ftag" data-v="' + esc(t) + '">' + esc(t) + '</span>'; }).join('') + '</div></td>' +
            '<td style="white-space:nowrap">' + size(f.size) + '</td><td class="sd-hide-sm" style="white-space:nowrap">' + (dmy(f.doc_date) || dstamp(f.created_at)) + '</td><td class="sd-hide-sm">' + esc(f.by_name) + '</td>' +
            '<td style="white-space:nowrap"><button type="button" class="sd-star' + (f.starred ? ' on' : '') + '" style="position:static;display:inline-flex" data-a="star" data-id="' + f.id + '">' + ic('star', 'w-4 h-4').replace('fill="none"', f.starred ? 'fill="currentColor"' : 'fill="none"') + '</button>' + '<button type="button" class="sd-dots" data-a="imenu" data-id="' + f.id + '" title="' + L('Options', 'অপশন') + '">⋮</button>' + '</td></tr>';
        }).join('');
      return head + '<div class="sd-card" style="overflow-x:auto"><table class="sd-tbl"><thead><tr><th></th><th></th><th>' + L('Name', 'নাম') + '</th><th>' + L('Size', 'সাইজ') + '</th><th class="sd-hide-sm">' + L('Date', 'তারিখ') + '</th><th class="sd-hide-sm">' + L('Added by', 'যোগ করেছেন') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div></div>';
    }
    return head + (l.folders.length ? '<div class="sd-grid" style="margin-bottom:12px">' + l.folders.map(folderCard).join('') + '</div>' : '') + '<div class="sd-grid">' + l.files.map(fileCard).join('') + '</div></div>';
  }

  /* ---------- ট্র্যাশ ---------- */
  function trashView() {
    var fl = D.folders.filter(function (f) { return f.deleted_at && f.del_batch === f.id; }), fi = D.files.filter(function (f) { return f.deleted_at && !f.del_batch; });
    var rows = fl.map(function (f) {
      var n = D.files.filter(function (x) { return x.del_batch === f.id; }).length;
      return '<tr><td style="font-size:18px">📁</td><td><b>' + esc(f.name) + '</b><div class="sd-sub"><span>' + n + ' ' + L('files inside', 'টি ফাইল ভিতরে') + '</span></div></td><td>' + dstamp(f.deleted_at) + '</td><td style="white-space:nowrap"><button type="button" data-a="restore" data-id="d' + f.id + '" class="' + BTN_S + '">' + ic('back') + '<span>' + L('Restore', 'ফেরান') + '</span></button> ' + (isAdmin() ? '<button type="button" data-a="purge" data-id="d' + f.id + '" class="' + BTN_D + '">' + ic('trash') + '</button>' : '') + '</td></tr>';
    }).join('') + fi.map(function (f) {
      return '<tr><td style="font-size:18px">' + KINDS[kindOf(f)][1] + '</td><td><b>' + esc(f.title) + '</b><div class="sd-sub"><span>' + size(f.size) + '</span></div></td><td>' + dstamp(f.deleted_at) + '</td><td style="white-space:nowrap"><button type="button" data-a="restore" data-id="' + f.id + '" class="' + BTN_S + '">' + ic('back') + '<span>' + L('Restore', 'ফেরান') + '</span></button> ' + (isAdmin() ? '<button type="button" data-a="purge" data-id="' + f.id + '" class="' + BTN_D + '">' + ic('trash') + '</button>' : '') + '</td></tr>';
    }).join('');
    return '<div class="sd"><div class="sd-bar"><b style="font-size:14px">🗑 ' + L('Trash', 'ট্র্যাশ') + '</b><span style="color:var(--sd-mut);font-size:12px">' + L('Deleted files stay here until the Admin deletes them forever.', 'ডিলিট করা ফাইল এখানে থাকে, যতক্ষণ না অ্যাডমিন পুরোপুরি মোছেন।') + '</span><span style="flex:1"></span>' +
      (isAdmin() && rows ? '<button type="button" data-a="empty" class="' + BTN_D + '">' + ic('trash') + '<span>' + L('Empty trash', 'ট্র্যাশ খালি') + '</span></button>' : '') + '</div>' +
      (rows ? '<div class="sd-card" style="overflow-x:auto"><table class="sd-tbl"><thead><tr><th></th><th>' + L('Name', 'নাম') + '</th><th>' + L('Deleted on', 'ডিলিটের তারিখ') + '</th><th></th></tr></thead><tbody>' + rows + '</tbody></table></div>' : '<div class="sd-card sd-empty">' + L('Trash is empty.', 'ট্র্যাশ খালি।') + '</div>') + '</div>';
  }

  /* ---------- রেন্ডার ---------- */
  function render() {
    document.documentElement.classList.toggle('dark', S.theme === 'dark');
    if (!$('hdr')) $('root').innerHTML = '<div class="min-h-screen flex flex-col bg-slate-100/70 text-slate-900 dark:bg-slate-950 dark:text-slate-100"><div id="hdr" class="no-print">' + header() + '</div><div id="nav" class="no-print"></div><main class="flex-1 w-full px-2 sm:px-3 lg:px-4 py-3 overflow-x-hidden" id="body"></main></div>';
    var a = document.activeElement, f = a && a.getAttribute && a.getAttribute('data-f'), pos = null;
    if (f === 'q') pos = a.selectionStart;
    $('nav').innerHTML = nav();
    var body = $('body');
    if (!D.ready) {
      body.innerHTML = '<div class="text-center text-slate-400 text-sm" style="padding:40px 0">' + (loadError ? '⚠️ ' + esc(loadError) + '<div class="mt-3 flex justify-center"><button type="button" data-a="retry" class="' + BTN_P + '">' + L('Try again', 'আবার চেষ্টা করুন') + '</button></div>' : L('Loading…', 'লোড হচ্ছে…')) + '</div>';
      return;
    }
    body.innerHTML = S.view === 'dash' ? dashView() : S.view === 'trash' ? trashView() : filesView();
    if (pos !== null) { var el = document.querySelector('[data-f="q"]'); if (el) { el.focus(); try { el.setSelectionRange(pos, pos); } catch (e) {} } }
    thumbs();
  }
  function go(view, fid) { S.view = view; if (fid !== undefined) S.fid = fid; S.sel = {}; if (view !== 'files') { S.here = false; } closeModal(); render(); window.scrollTo(0, 0); }

  /* ---------- আপলোড ---------- */
  function pickFiles(opt) {
    var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = !(opt && opt.single); inp.style.display = 'none';
    if (opt && opt.camera) { inp.accept = 'image/*'; inp.setAttribute('capture', 'environment'); }
    document.body.appendChild(inp);
    inp.addEventListener('change', function () { var fs = [].slice.call(inp.files); inp.remove(); if (fs.length) uploadDialog(fs, opt && opt.camera); });
    inp.click();
  }
  /* ফোল্ডার আপলোড: সাব-ফোল্ডারসহ একই গঠনে */
  function pickFolder() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true; inp.style.display = 'none';
    if (!('webkitdirectory' in inp)) return SCS.toast('⚠️ ' + L('This browser cannot upload folders. Use a computer.', 'এই ব্রাউজারে ফোল্ডার আপলোড হয় না। কম্পিউটার ব্যবহার করুন।'));
    inp.webkitdirectory = true; document.body.appendChild(inp);
    inp.addEventListener('change', function () { var fs = [].slice.call(inp.files); inp.remove(); if (fs.length) uploadFolder(fs, S.view === 'files' ? S.fid : ''); });
    inp.click();
  }
  function uploadFolder(files, root) {
    var made = {}, ok = 0, bad = 0, chain = Promise.resolve();
    function folderFor(parts) {
      return parts.reduce(function (p, name) {
        return p.then(function (parent) {
          var key = (parent || '') + '/' + name.toLowerCase();
          if (made[key]) return made[key];
          var old = D.folders.filter(function (x) { return live(x) && (x.parent_id || '') === (parent || '') && x.name.toLowerCase() === name.toLowerCase(); })[0];
          if (old) return (made[key] = old.id);
          var id = uid();
          return SCS.q(sb.from(TF).insert([{ id: id, parent_id: parent || null, name: name }])).then(function () { return (made[key] = id); });
        });
      }, Promise.resolve(root || ''));
    }
    files.forEach(function (file, i) {
      var parts = (file.webkitRelativePath || file.name).split('/'); parts.pop();
      if (file.name.charAt(0) === '.' || file.name === 'Thumbs.db' || file.name === 'desktop.ini') return;
      chain = chain.then(function () {
        SCS.toast('⬆ ' + L('Uploading ', 'আপলোড হচ্ছে ') + (i + 1) + ' / ' + files.length);
        return folderFor(parts).then(function (fid) { return putOne(file, fid, '', 'd' + i); }).then(function () { ok++; }, function () { bad++; });
      });
    });
    chain.then(refresh).then(function () { SCS.toast('✅ ' + L('Uploaded ', 'আপলোড হয়েছে ') + ok + (bad ? ' · ⚠ ' + bad + L(' failed', ' টি হয়নি') : '')); });
  }
  /* ---------- ⋮ মেনু · রিনেম · কপি ---------- */
  function itemMenu(key) {
    var isF = key.charAt(0) === 'd', o = isF ? folder(key.slice(1)) : fileById(key); if (!o) return;
    var B = function (a, label, id) { return '<button type="button" class="' + BTN_S + '" style="width:100%;justify-content:flex-start;margin-top:6px" data-a="' + a + '" data-id="' + (id || key) + '">' + label + '</button>'; };
    modal('<h3 style="overflow-wrap:anywhere">' + (isF ? '📁 ' + esc(o.name) : esc(o.title)) + '</h3>' +
      B(isF ? 'gofolder' : 'open', '📂 ' + L('Open', 'খুলুন'), o.id) + B('iren', '✏️ ' + L('Rename', 'রিনেম')) + B('imove', '⇄ ' + L('Move', 'মুভ')) + B('icopy', '⧉ ' + L('Copy', 'কপি')) +
      B('idl', '⬇ ' + L('Download', 'ডাউনলোড')) + (isF ? B('fsub', '＋ ' + L('New sub-folder', 'নতুন সাব-ফোল্ডার'), o.id) : B('edit', 'ℹ️ ' + L('Details', 'বিবরণ'))) + B('idel', '🗑 ' + L('Delete', 'ডিলিট')) + B('mclose', L('Close', 'বন্ধ')));
  }
  function renameForm(key) {
    var isF = key.charAt(0) === 'd', o = isF ? folder(key.slice(1)) : fileById(key); if (!o) return;
    modal('<h3>✏️ ' + L('Rename', 'রিনেম') + '</h3><form id="rnform" data-key="' + key + '"><textarea name="name" class="sd-in" rows="3" style="width:100%" required autofocus>' + esc(isF ? o.name : o.title) + '</textarea>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:12px"><button type="button" data-a="mclose" class="' + BTN_S + '">' + L('Cancel', 'বাতিল') + '</button><button type="submit" class="' + BTN_P + '">' + L('Save', 'সেভ') + '</button></div></form>');
  }
  function copyItems(fileIds, folderIds, dest) {
    var bad = 0, done = 0;
    /* আগে পুরো তালিকা নেওয়া হয়, তারপর কপি */
    var plan = function (fid, parent) {
      var o = folder(fid), id = uid(), name = o.name, taken = subfolders(parent).map(function (x) { return x.name.toLowerCase(); });
      while (taken.indexOf(name.toLowerCase()) >= 0) name += ' (copy)';
      var out = [{ dir: { id: id, parent_id: parent, name: name } }];
      filesIn(fid).forEach(function (f) { out.push({ file: f, to: id }); });
      subfolders(fid).forEach(function (c) { out = out.concat(plan(c.id, id)); });
      return out;
    };
    var steps = [];
    folderIds.forEach(function (fid) { steps = steps.concat(plan(fid, dest)); });
    fileIds.forEach(function (fid) { var f = fileById(fid); if (f) steps.push({ file: f, to: dest }); });
    return steps.reduce(function (chain, st, i) {
      return chain.then(function () {
        SCS.toast('⧉ ' + L('Copying ', 'কপি হচ্ছে ') + (i + 1) + ' / ' + steps.length);
        if (st.dir) return SCS.q(sb.from(TF).insert([st.dir]));
        var f = st.file, path = APP + '/' + uid() + safeExt(f.file_name);
        return SCS.q(sb.storage.from(BUCKET).copy(f.path, path)).then(function () {
          var row = {}; Object.keys(f).forEach(function (k) { row[k] = f[k]; });
          delete row.created_at; delete row.updated_at;
          row.id = uid(); row.path = path; row.folder_id = st.to;
          return SCS.q(sb.from(TI).insert([row])).then(function () { done++; });
        }).catch(function () { bad++; });
      });
    }, Promise.resolve()).then(function () { S.sel = {}; SCS.toast('✅ ' + L('Copied ', 'কপি হয়েছে ') + done + L(' file(s)', ' টি ফাইল') + (bad ? ' · ⚠ ' + bad + L(' failed', ' টি হয়নি') : '')); }).catch(fail).then(refresh);
  }
  /* ক্যামেরায় স্ক্যান: ল্যাপটপ ও মোবাইল দুটোতেই লাইভ ক্যামেরা */
  function openCamera() {
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return pickFiles({ camera: true });
    var w = document.createElement('div'), stream = null, shots = [], closed = false, facing = 'environment';
    w.style.cssText = 'position:fixed;inset:0;z-index:2147483200;background:#000;display:flex;flex-direction:column;color:#fff';
    w.innerHTML = '<video autoplay playsinline muted style="flex:1;min-height:0;width:100%;object-fit:contain"></video><div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;align-items:center;padding:12px">' +
      [['x', L('Cancel', 'বাতিল')], ['flip', L('Switch camera', 'ক্যামেরা বদল')], ['shot', '📷 ' + L('Capture', 'ছবি তুলুন')], ['ok', L('Done', 'হয়ে গেছে')]].map(function (b) { return '<button type="button" class="' + (b[0] === 'shot' ? BTN_P : BTN_S) + '" data-c="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '<b></b></div>';
    var v = w.querySelector('video'), q = function (k) { return w.querySelector('[data-c="' + k + '"]'); };
    var stop = function () { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; };
    var end = function () { closed = true; stop(); w.remove(); };
    var play = function () {
      stop();
      md.getUserMedia({ video: { facingMode: facing, width: { ideal: 2560 }, height: { ideal: 1440 } }, audio: false }).then(function (st) {
        if (closed) return st.getTracks().forEach(function (t) { t.stop(); });
        stream = st; v.srcObject = st;
      }).catch(function () { end(); SCS.toast('⚠️ ' + L('Camera not available. Allow camera permission, or upload a photo.', 'ক্যামেরা চালু হয়নি। ক্যামেরার অনুমতি দিন, অথবা ছবি আপলোড করুন।')); });
    };
    w.onclick = function (e) {
      e.stopPropagation();
      var c = e.target.getAttribute('data-c');
      if (c === 'x') end();
      if (c === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; play(); }
      if (c === 'shot' && v.videoWidth) {
        var cv = document.createElement('canvas'); cv.width = v.videoWidth; cv.height = v.videoHeight; cv.getContext('2d').drawImage(v, 0, 0);
        cv.toBlob(function (bl) { shots.push(new File([bl], 'Scan ' + today() + ' ' + (shots.length + 1) + '.jpg', { type: 'image/jpeg' })); w.querySelector('b').textContent = shots.length + L(' photo(s)', ' টি ছবি'); }, 'image/jpeg', 0.92);
      }
      if (c === 'ok') { end(); if (shots.length) uploadDialog(shots, true); }
    };
    document.body.appendChild(w); play();
  }
  /* ট্র্যাশে ৩০ দিন পার হলে স্থায়ীভাবে মুছে যায় */
  function purgeOld() {
    var limit = Date.now() - 30 * 864e5, old = function (x) { return x.deleted_at && new Date(x.deleted_at).getTime() < limit; };
    var keys = D.folders.filter(function (f) { return old(f) && f.del_batch === f.id; }).map(function (f) { return 'd' + f.id; })
      .concat(D.files.filter(function (f) { return old(f) && !f.del_batch; }).map(function (f) { return f.id; }));
    if (keys.length) return purge(keys).then(refresh).catch(function () {});
  }
  function safeExt(name) { var e = extOf(name); return e ? '.' + e : ''; }
  function mimeOf(file) { return file.type || ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', txt: 'text/plain', csv: 'text/csv', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }[extOf(file.name)] || 'application/octet-stream'); }
  function uploadDialog(files, camera) {
    var imgs = files.filter(function (f) { return /^image\//.test(f.type || '') || /\.(jpe?g|png|webp|bmp|gif)$/i.test(f.name); });
    var tgt = S.view === 'files' ? S.fid : '';
    var rows = files.map(function (f, i) { return '<div style="padding:5px 0;border-bottom:1px solid var(--sd-bd)"><div style="display:flex;gap:8px;font-size:12px"><b style="flex:1;overflow-wrap:anywhere">' + esc(f.name) + '</b><span style="color:var(--sd-mut)">' + size(f.size) + (f.size > MAXB ? ' ⚠ &gt; 50 MB' : '') + '</span></div><div class="sd-prog"><i id="up' + i + '"></i></div><div id="us' + i + '" style="font-size:11px;color:var(--sd-mut);margin-top:2px"></div></div>'; }).join('');
    modal('<h3>⬆ ' + L('Upload', 'আপলোড') + ' — ' + files.length + ' ' + L('file(s)', 'টি ফাইল') + '</h3><div style="font-size:12px;color:var(--sd-mut);margin-bottom:6px">📁 ' + esc(tgt ? pathName(tgt) : L('All files (root)', 'সব ফাইল (মূল)')) + '</div>' +
      '<div style="max-height:34vh;overflow:auto">' + rows + '</div>' +
      (imgs.length >= 2 ? '<label style="display:flex;gap:8px;align-items:center;margin-top:10px;font-size:12px;font-weight:800;cursor:pointer"><input type="checkbox" id="upPdf"' + (camera ? ' checked' : '') + '> ' + L('Combine the ' + imgs.length + ' images into one PDF (scan → PDF)', imgs.length + 'টি ছবি জুড়ে একটা PDF বানান (স্ক্যান → PDF)') + '</label>' : '') +
      lbl(L('Tags (optional, comma separated)', 'ট্যাগ (ঐচ্ছিক, কমা দিয়ে)'), '<input id="upTags" class="sd-in" style="width:100%" placeholder="invoice, 2026">') +
      '<div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" data-a="mclose" class="' + BTN_S + '" id="upCancel">' + L('Cancel', 'বাতিল') + '</button><button type="button" id="upGo" class="' + BTN_P + '">' + ic('up') + '<span>' + L('Upload', 'আপলোড') + '</span></button></div>');
    $('upGo').onclick = function () {
      var tags = ($('upTags').value || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean).join(', '), combine = $('upPdf') && $('upPdf').checked;
      $('upGo').disabled = true; $('upCancel').style.display = 'none';
      runUpload(files, tgt, tags, combine, imgs).then(function (r) { refresh().then(function () { closeModal(); SCS.toast('✅ ' + L('Uploaded ', 'আপলোড হয়েছে ') + r.ok + (r.bad ? ' · ⚠ ' + r.bad + L(' failed', 'টি ব্যর্থ') : '')); }); });
    };
  }
  function putOne(file, fid, tags, i, title) {
    if (file.size > MAXB) return Promise.reject(new Error(L('Larger than 50 MB', '৫০ MB এর বেশি')));
    var path = APP + '/' + uid() + safeExt(file.name), st = $('us' + i), bar = $('up' + i);
    if (bar) bar.style.width = '35%'; if (st) st.textContent = L('Uploading…', 'আপলোড হচ্ছে…');
    return SCS.upload(path, file, mimeOf(file)).then(function () {
      if (bar) bar.style.width = '80%';
      var row = { id: uid(), folder_id: fid || null, title: title || file.name.replace(/\.[^.]+$/, '') || file.name, file_name: file.name, mime: mimeOf(file), size: file.size, path: path, tags: tags || '', note: '', doc_date: today(), starred: false, by_name: (ME && ME.profile && (ME.profile.full_name || ME.profile.email)) || '' };
      return SCS.q(sb.from(TI).insert([row])).then(function () { if (bar) bar.style.width = '100%'; if (st) st.textContent = '✔'; return row; }, function (e) { SCS.removeFile(path).catch(function () {}); throw e; });
    });
  }
  function runUpload(files, fid, tags, combine, imgs) {
    var ok = 0, bad = 0, chain = Promise.resolve(), skip = {};
    if (combine && imgs.length >= 2) {
      imgs.forEach(function (f) { skip[files.indexOf(f)] = 1; });
      chain = chain.then(function () {
        var idx = files.indexOf(imgs[0]), st = $('us' + idx);
        if (st) st.textContent = L('Making PDF…', 'PDF বানানো হচ্ছে…');
        return imagesToPdf(imgs).then(function (blob) {
          var f = new File([blob], 'Scan ' + today() + ' (' + imgs.length + ' pages).pdf', { type: 'application/pdf' });
          return putOne(f, fid, tags, idx, f.name.replace(/\.pdf$/, ''));
        }).then(function () { ok++; imgs.forEach(function (x) { var j = files.indexOf(x); if ($('up' + j)) $('up' + j).style.width = '100%'; if ($('us' + j)) $('us' + j).textContent = '✔ PDF'; }); }, function (e) { bad++; var s = $('us' + idx); if (s) s.textContent = '✗ ' + SCS.err(e); });
      });
    }
    files.forEach(function (file, i) {
      if (skip[i]) return;
      chain = chain.then(function () { return putOne(file, fid, tags, i).then(function () { ok++; }, function (e) { bad++; var s = $('us' + i); if (s) { s.style.color = '#e11d48'; s.textContent = '✗ ' + SCS.err(e); } }); });
    });
    return chain.then(function () { return { ok: ok, bad: bad }; });
  }

  /* ---------- ছবি → একটা PDF (JPEG পাতা, A4) ---------- */
  function loadImg(file) { return new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { res({ im: im, u: u }); }; im.onerror = function () { URL.revokeObjectURL(u); rej(new Error(L('Could not read the image ', 'ছবি পড়া যায়নি ') + file.name)); }; im.src = u; }); }
  function toJpeg(file) {
    return loadImg(file).then(function (o) {
      var w = o.im.naturalWidth, h = o.im.naturalHeight, k = Math.min(1, 2200 / Math.max(w, h)), c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(o.im, 0, 0, c.width, c.height); URL.revokeObjectURL(o.u);
      return new Promise(function (res, rej) { c.toBlob(function (b) { b ? b.arrayBuffer().then(function (ab) { res({ data: new Uint8Array(ab), w: c.width, h: c.height }); }) : rej(new Error('jpeg')); }, 'image/jpeg', 0.86); });
    });
  }
  function imagesToPdf(files) {
    var pages = [], chain = Promise.resolve();
    files.forEach(function (f) { chain = chain.then(function () { return toJpeg(f).then(function (p) { pages.push(p); }); }); });
    return chain.then(function () {
      var enc = new TextEncoder(), parts = [], off = 0, xref = [];
      var add = function (u8) { parts.push(u8); off += u8.length; };
      var str = function (s) { add(enc.encode(s)); };
      var obj = function (n, body) { xref[n] = off; str(n + ' 0 obj\n' + body + '\nendobj\n'); };
      str('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
      var N = pages.length; obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
      obj(2, '<< /Type /Pages /Count ' + N + ' /Kids [' + pages.map(function (p, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + '] >>');
      pages.forEach(function (p, i) {
        var base = 3 + i * 3, PW = 595.28, PH = 841.89, s = Math.min(PW / p.w, PH / p.h), w = p.w * s, h = p.h * s, x = (PW - w) / 2, y = (PH - h) / 2;
        obj(base, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PW + ' ' + PH + '] /Resources << /XObject << /Im0 ' + (base + 1) + ' 0 R >> >> /Contents ' + (base + 2) + ' 0 R >>');
        xref[base + 1] = off; str((base + 1) + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.data.length + ' >>\nstream\n'); add(p.data); str('\nendstream\nendobj\n');
        var cs = 'q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + x.toFixed(2) + ' ' + y.toFixed(2) + ' cm /Im0 Do Q';
        obj(base + 2, '<< /Length ' + cs.length + ' >>\nstream\n' + cs + '\nendstream');
      });
      var total = 3 + N * 3, xo = off; str('xref\n0 ' + total + '\n0000000000 65535 f \n');
      for (var n = 1; n < total; n++) str(('0000000000' + xref[n]).slice(-10) + ' 00000 n \n');
      str('trailer\n<< /Size ' + total + ' /Root 1 0 R >>\nstartxref\n' + xo + '\n%%EOF');
      return new Blob(parts, { type: 'application/pdf' });
    });
  }

  /* ---------- ZIP (ফোল্ডার / মার্ক করা ফাইল ডাউনলোড) ---------- */
  var CRC; function crc32(u8) { if (!CRC) { CRC = new Uint32Array(256); for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC[n] = c >>> 0; } } var r = 0xFFFFFFFF; for (var i = 0; i < u8.length; i++) r = CRC[(r ^ u8[i]) & 255] ^ (r >>> 8); return (r ^ 0xFFFFFFFF) >>> 0; }
  function zipStore(files) {
    var enc = new TextEncoder(), parts = [], cen = [], off = 0, now = new Date(), dt = ((now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate()) & 0xFFFF, tm = (now.getHours() << 11 | now.getMinutes() << 5 | (now.getSeconds() >> 1)) & 0xFFFF;
    files.forEach(function (f) {
      var nb = enc.encode(f.name), d = f.data, crc = crc32(d), h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true); h.setUint16(10, tm, true); h.setUint16(12, dt, true); h.setUint32(14, crc, true); h.setUint32(18, d.length, true); h.setUint32(22, d.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nb, d);
      var c = new DataView(new ArrayBuffer(46)); c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true); c.setUint16(12, tm, true); c.setUint16(14, dt, true); c.setUint32(16, crc, true); c.setUint32(20, d.length, true); c.setUint32(24, d.length, true); c.setUint16(28, nb.length, true); c.setUint32(42, off, true);
      cen.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + d.length;
    });
    var cs = 0; cen.forEach(function (x) { cs += x.length; });
    var e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cs, true); e.setUint32(16, off, true);
    return new Blob(parts.concat(cen, [new Uint8Array(e.buffer)]), { type: 'application/zip' });
  }
  function save(blob, name) { var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  var safeName = function (s) { return String(s || '').replace(/[\\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim().slice(0, 120) || 'file'; };
  function fileNameFor(f) { var e = extOf(f.file_name); var t = safeName(f.title); return e && extOf(t) !== e ? t + '.' + e : t; }
  function fetchBytes(f) { return SCS.download(f.path).then(function (b) { return b.arrayBuffer(); }).then(function (ab) { return new Uint8Array(ab); }); }
  function downloadFile(f) { return SCS.download(f.path).then(function (b) { save(b, fileNameFor(f)); }).catch(fail); }
  /** items: [{ f, dir }] */
  function zipDownload(items, name) {
    var used = {}, out = [], chain = Promise.resolve(), bad = 0;
    SCS.toast(L('Preparing…', 'তৈরি হচ্ছে…'));
    items.forEach(function (it) {
      chain = chain.then(function () {
        return fetchBytes(it.f).then(function (u8) {
          var nm = (it.dir ? it.dir + '/' : '') + fileNameFor(it.f), k = nm.toLowerCase(), n = 1;
          while (used[k]) { n++; nm = (it.dir ? it.dir + '/' : '') + fileNameFor(it.f).replace(/(\.[^.]*)?$/, ' (' + n + ')$1'); k = nm.toLowerCase(); }
          used[k] = 1; out.push({ name: nm, data: u8 });
        }, function () { bad++; });
      });
    });
    return chain.then(function () { if (!out.length) return SCS.toast('⚠️ ' + L('Nothing to download', 'ডাউনলোডের কিছু নেই')); save(zipStore(out), safeName(name) + '.zip'); if (bad) SCS.toast('⚠️ ' + bad + L(' file(s) could not be read', 'টি ফাইল পড়া যায়নি')); });
  }
  function folderItems(fid) {
    var ids = [fid].concat(descendants(fid).filter(function (d) { return live(folder(d)); })), root = (folder(fid) || {}).name || 'folder';
    var items = []; ids.forEach(function (id) { var rel = pathOf(id).map(function (x) { return safeName(x.name); }); rel = rel.slice(pathOf(fid).length - 1); filesIn(id).forEach(function (f) { items.push({ f: f, dir: rel.join('/') }); }); });
    return { items: items, name: root };
  }

  /* ---------- প্রিভিউ ---------- */
  function openPreview(id) {
    var f = fileById(id); if (!f) return;
    var l = listing(); S.pvIds = l.files.map(function (x) { return x.id; }); if (S.pvIds.indexOf(id) < 0) S.pvIds = [id];
    S.prev = id; drawPreview();
  }
  function drawPreview() {
    var f = fileById(S.prev); if (!f) return closeModal();
    var k = kindOf(f), i = S.pvIds.indexOf(f.id), n = S.pvIds.length;
    var head = '<div class="sd-pvh"><div class="t">' + KINDS[k][1] + ' ' + esc(f.title) + '<div class="sd-sub"><span>' + size(f.size) + '</span><span>' + esc(f.mime || extOf(f.file_name)) + '</span><span>📁 ' + esc(pathName(f.folder_id || '') || L('Root', 'মূল')) + '</span>' + (n > 1 ? '<span>' + (i + 1) + ' / ' + n + '</span>' : '') + '</div></div>' +
      '<button type="button" class="' + BTN_S + '" data-a="star" data-id="' + f.id + '">' + ic('star').replace('fill="none"', f.starred ? 'fill="currentColor"' : 'fill="none"') + '</button>' +
      '<button type="button" class="' + BTN_S + '" data-a="dl" data-id="' + f.id + '">' + ic('down') + '<span class="sd-hide-sm">' + L('Download', 'ডাউনলোড') + '</span></button>' +
      '<button type="button" class="' + BTN_S + '" data-a="newtab" data-id="' + f.id + '">' + ic('ext') + '<span class="sd-hide-sm">' + L('New tab', 'নতুন ট্যাব') + '</span></button>' +
      '<button type="button" class="' + BTN_S + '" data-a="edit" data-id="' + f.id + '">' + ic('edit') + '<span class="sd-hide-sm">' + L('Details', 'বিবরণ') + '</span></button>' +
      '<button type="button" class="' + BTN_S + '" data-a="move1" data-id="' + f.id + '">' + ic('move') + '</button>' +
      '<button type="button" class="' + BTN_D + '" data-a="del1" data-id="' + f.id + '">' + ic('trash') + '</button>' +
      '<button type="button" class="' + BTN_S + '" data-a="mclose">' + ic('x') + '</button></div>';
    var tags = tagsOf(f).length || f.note ? '<div style="padding:8px 12px;border-top:1px solid var(--sd-bd);font-size:12px">' + tagsOf(f).map(function (t) { return '<span class="sd-tg">' + esc(t) + '</span>'; }).join('') + (f.note ? '<span style="margin-left:6px;color:var(--sd-mut)">' + esc(f.note) + '</span>' : '') + '</div>' : '';
    modal(head + '<div class="sd-pvb" id="pvb"><div class="none">' + L('Loading…', 'লোড হচ্ছে…') + '</div>' + (n > 1 ? '<button type="button" class="sd-nav" style="left:8px" data-a="pv" data-v="-1">' + ic('cl', 'w-5 h-5') + '</button><button type="button" class="sd-nav" style="right:8px" data-a="pv" data-v="1">' + ic('cr', 'w-5 h-5') + '</button>' : '') + '</div>' + tags, true);
    var holder = $('pvb'), put = function (html) { if (S.prev !== f.id) return; var nodes = holder.querySelectorAll('.none,iframe,img,video,audio,pre'); [].forEach.call(nodes, function (x) { x.remove(); }); holder.insertAdjacentHTML('afterbegin', html); };
    var nonePrev = function () { put('<div class="none"><div style="font-size:54px">' + KINDS[k][1] + '</div><div style="margin:8px 0 14px;font-weight:800">' + esc(f.file_name || f.title) + '</div><div style="margin-bottom:14px">' + L('No preview for this file type.', 'এই ধরনের ফাইলের প্রিভিউ নেই।') + '</div><button type="button" class="' + BTN_P + '" style="margin:auto" data-a="dl" data-id="' + f.id + '">' + ic('down') + '<span>' + L('Download', 'ডাউনলোড') + '</span></button></div>'); };
    if (k === 'text' && f.size < 600000) return SCS.download(f.path).then(function (b) { return b.text(); }).then(function (t) { put('<pre>' + esc(t.slice(0, 200000)) + '</pre>'); }).catch(function (e) { put('<div class="none">⚠️ ' + esc(SCS.err(e)) + '</div>'); });
    if (k === 'pdf' || k === 'image' || k === 'video' || k === 'audio') return signed(f.path).then(function (u) {
      if (k === 'pdf') { if (S.prev === f.id) showPdf(holder, u); return; }
        put(k === 'image' ? '<img alt="" src="' + esc(u) + '">' : k === 'video' ? '<video controls src="' + esc(u) + '"></video>' : '<audio controls src="' + esc(u) + '" style="margin:auto;width:80%"></audio>');
    }).catch(function (e) { put('<div class="none">⚠️ ' + esc(SCS.err(e)) + '<div style="margin-top:8px;font-size:12px">' + L('The file may be missing from storage.', 'ফাইলটা Storage এ নাও থাকতে পারে।') + '</div></div>'); });
    nonePrev();
  }
  function step(by) { var i = S.pvIds.indexOf(S.prev), j = i + by; if (j < 0 || j >= S.pvIds.length) return; S.prev = S.pvIds[j]; drawPreview(); }

  /* ---------- ফর্ম: ফাইলের বিবরণ, ফোল্ডার, সরানো ---------- */
  function editForm(f) {
    modal('<h3>✏ ' + L('File details', 'ফাইলের বিবরণ') + '</h3><form id="edform" data-id="' + f.id + '">' +
      lbl(L('Title', 'নাম'), '<input name="title" class="sd-in" style="width:100%" value="' + esc(f.title) + '" required autofocus maxlength="200">') +
      lbl(L('Document date', 'ডকুমেন্টের তারিখ'), '<input name="doc_date" type="date" class="sd-in" value="' + esc(f.doc_date || '') + '">') +
      lbl(L('Tags (comma separated)', 'ট্যাগ (কমা দিয়ে)'), '<input name="tags" class="sd-in" style="width:100%" value="' + esc(f.tags) + '" placeholder="invoice, bank, 2026">') +
      lbl(L('Note', 'নোট'), '<textarea name="note" class="sd-in" style="width:100%;min-height:70px">' + esc(f.note) + '</textarea>') +
      '<div class="sd-sub" style="margin-top:8px"><span>' + esc(f.file_name) + '</span><span>' + size(f.size) + '</span><span>' + L('Added', 'যোগ') + ': ' + dstamp(f.created_at) + (f.by_name ? ' · ' + esc(f.by_name) : '') + '</span></div>' + foot(L('Save', 'সেভ')) + '</form>');
  }
  function folderForm(f, parent) {
    modal('<h3>' + ic('folder') + ' ' + (f ? L('Rename folder', 'ফোল্ডারের নাম বদল') : L('New folder', 'নতুন ফোল্ডার')) + '</h3><form id="fdform" data-id="' + esc(f ? f.id : '') + '" data-parent="' + esc(parent || '') + '">' +
      lbl(L('Folder name', 'ফোল্ডারের নাম'), '<input name="name" class="sd-in" style="width:100%" value="' + esc(f ? f.name : '') + '" required autofocus maxlength="120">') + foot(L('Save', 'সেভ')) + '</form>');
  }
  /** ফোল্ডার গাছ থেকে গন্তব্য বাছা */
  function moveDialog(fileIds, folderIds, copy) {
    S.copy = !!copy;
    var bad = {}; folderIds.forEach(function (id) { bad[id] = 1; descendants(id).forEach(function (d) { bad[d] = 1; }); });
    var rows = '<button type="button" data-a="mvto" data-id="" data-ids="' + esc(JSON.stringify([fileIds, folderIds])) + '">🏠 ' + L('All files (root)', 'সব ফাইল (মূল)') + '</button>';
    var walk = function (pid, lvl) { subfolders(pid).forEach(function (f) { rows += '<button type="button" data-a="mvto" data-id="' + f.id + '" data-ids="' + esc(JSON.stringify([fileIds, folderIds])) + '" style="padding-left:' + (8 + lvl * 16) + 'px"' + (bad[f.id] ? ' disabled' : '') + '>📁 ' + esc(f.name) + '</button>'; walk(f.id, lvl + 1); }); };
    walk('', 1);
    modal('<h3>' + ic('move') + ' ' + L('Move to…', 'কোথায় সরাবেন…') + '</h3><div class="sd-tree" style="max-height:52vh;overflow:auto">' + rows + '</div><div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" data-a="mclose" class="' + BTN_S + '">' + L('Cancel', 'বাতিল') + '</button></div>');
  }
  function tagDialog(ids) {
    modal('<h3>' + ic('tag') + ' ' + L('Add tags to ', 'ট্যাগ দিন: ') + ids.length + L(' file(s)', 'টি ফাইলে') + '</h3><form id="tgform" data-ids="' + esc(JSON.stringify(ids)) + '">' + lbl(L('Tags to add (comma separated)', 'যোগ করার ট্যাগ (কমা দিয়ে)'), '<input name="tags" class="sd-in" style="width:100%" required autofocus placeholder="invoice, 2026">') + foot(L('Add', 'যোগ করুন')) + '</form>');
  }

  /* ---------- ডিলিট / ফেরানো ---------- */
  var nowIso = function () { return new Date().toISOString(); };
  function softDelete(fileIds, folderIds) {
    var t = nowIso(), jobs = [];
    if (fileIds.length) jobs.push(upd(TI, { deleted_at: t, del_batch: null }, fileIds));
    folderIds.forEach(function (fid) {
      var allF = [fid].concat(descendants(fid)), files = D.files.filter(function (f) { return live(f) && allF.indexOf(f.folder_id || '') >= 0; }).map(function (f) { return f.id; });
      jobs.push(upd(TF, { deleted_at: t, del_batch: fid }, allF.filter(function (id) { var x = folder(id); return x && live(x); })));
      if (files.length) jobs.push(upd(TI, { deleted_at: t, del_batch: fid }, files));
    });
    return Promise.all(jobs);
  }
  function restore(key) {
    if (key.charAt(0) === 'd') {
      var id = key.slice(1), f = folder(id), job = [];
      var parentGone = f && f.parent_id && (!folder(f.parent_id) || folder(f.parent_id).deleted_at);
      var go2 = function () { return SCS.q(sb.from(TF).update({ deleted_at: null, del_batch: null }).eq('del_batch', id)).then(function () { return SCS.q(sb.from(TI).update({ deleted_at: null, del_batch: null }).eq('del_batch', id)); }); };
      return (parentGone ? SCS.q(sb.from(TF).update({ parent_id: null }).eq('id', id)) : Promise.resolve()).then(go2);
    }
    var fl = fileById(key), gone = fl && fl.folder_id && (!folder(fl.folder_id) || folder(fl.folder_id).deleted_at);
    return upd(TI, gone ? { deleted_at: null, folder_id: null } : { deleted_at: null }, [key]);
  }
  /** পুরোপুরি মোছা (শুধু Admin): আগে ডাটাবেসের সারি, সফল হলে তবেই Storage ফাইল */
  function purge(keys) {
    var fileIds = [], folderIds = [];
    keys.forEach(function (k) { if (k.charAt(0) === 'd') folderIds.push(k.slice(1)); else fileIds.push(k); });
    var files = fileIds.map(fileById).filter(Boolean);
    folderIds.forEach(function (id) { D.files.forEach(function (f) { if (f.del_batch === id) files.push(f); }); });
    var fIds = []; folderIds.forEach(function (id) { D.folders.forEach(function (f) { if (f.del_batch === id) fIds.push(f.id); }); });
    var ids = files.map(function (f) { return f.id; });
    return Promise.resolve().then(function () { return ids.length ? SCS.q(sb.from(TI).delete().in('id', ids)) : null; })
      .then(function () { return fIds.length ? SCS.q(sb.from(TF).delete().in('id', fIds)) : null; })
      .then(function () {
        var paths = files.map(function (f) { return f.path; }), c = Promise.resolve();
        for (var i = 0; i < paths.length; i += 80) (function (part) { c = c.then(function () { return SCS.q(sb.storage.from(BUCKET).remove(part)).catch(function () {}); }); })(paths.slice(i, i + 80));
        return c;
      });
  }

  /* ---------- ক্লিক ---------- */
  function selectedKeys() { return Object.keys(S.sel).filter(function (k) { return S.sel[k]; }); }
  function splitSel() { var k = selectedKeys(); return { files: k.filter(function (x) { return x.charAt(0) !== 'd'; }), folders: k.filter(function (x) { return x.charAt(0) === 'd'; }).map(function (x) { return x.slice(1); }) }; }
  function click(ev) {
    var t = ev.target;
    if (t.getAttribute && t.getAttribute('data-a') === 'mbg' && t === ev.target) { return closeModal(); }
    var b = t.closest && t.closest('[data-a]'); if (!b) return;
    var a = b.getAttribute('data-a'), v = b.getAttribute('data-v'), id = b.getAttribute('data-id');
    if (a === 'mbg') return;
    if (a === 'nav') return go(v, v === 'files' ? S.fid : undefined);
    if (a === 'mclose') return closeModal();
    if (a === 'lang') { SCS.setLang(SCS.lang === 'bn' ? 'en' : 'bn'); return location.reload(); }
    if (a === 'theme') { S.theme = S.theme === 'dark' ? 'light' : 'dark'; localStorage.setItem('scs_docs_theme', S.theme); $('hdr').innerHTML = header(); return render(); }
    if (a === 'logout') return SCS.signOut();
    if (a === 'retry') return refresh();
    if (a === 'vm') { S.vm = v; try { localStorage.setItem('scs_docs_vm', v); } catch (e) {} return render(); }
    if (a === 'dir') { S.dir = S.dir === 'asc' ? 'desc' : 'asc'; return render(); }
    if (a === 'here') { S.here = !S.here; return render(); }
    if (a === 'ftype') { S.type = v; if (S.view === 'dash') S.view = 'files'; S.fid = S.view === 'files' ? S.fid : ''; return render(); }
    if (a === 'ftag') { ev.stopPropagation(); S.tag = v || ''; if (S.view === 'dash') S.view = 'files'; return render(); }
    if (a === 'gofolder') { S.q = ''; S.type = 'all'; S.tag = ''; S.here = false; S.view = 'files'; S.fid = id || ''; S.sel = {}; closeModal(); render(); return window.scrollTo(0, 0); }
    if (a === 'fmenu') { ev.stopPropagation(); return folderMenu(id); }
    if (a === 'sel') { ev.stopPropagation(); S.sel[id] = !S.sel[id]; if (!S.sel[id]) delete S.sel[id]; return render(); }
    if (a === 'selall') { var l = listing(); l.files.forEach(function (f) { S.sel[f.id] = true; }); l.folders.forEach(function (f) { S.sel['d' + f.id] = true; }); return render(); }
    if (a === 'selclr') { S.sel = {}; return render(); }
    if (a === 'star') { ev.stopPropagation(); var f1 = fileById(id); if (!f1) return; f1.starred = !f1.starred; if (S.prev) drawPreview(); else render(); return upd(TI, { starred: f1.starred }, [id]).catch(function (e) { f1.starred = !f1.starred; fail(e); render(); }); }
    if (a === 'open') return openPreview(id);
    if (a === 'pv') return step(+v);
    if (a === 'dl') { var f2 = fileById(id); return f2 && downloadFile(f2); }
    if (a === 'newtab') { var f3 = fileById(id); return f3 && signed(f3.path).then(function (u) { window.open(u, '_blank', 'noopener'); }).catch(fail); }
    if (a === 'edit') { var f4 = fileById(id); return f4 && editForm(f4); }
    if (a === 'move1') return moveDialog([id], []);
    if (a === 'del1') { var f5 = fileById(id); return SCS.confirmBox(L('Move to Trash?', 'ট্র্যাশে পাঠাবেন?'), f5 ? f5.title : '', L('Yes, delete', 'হ্যাঁ, ডিলিট'), true).then(function (y) { if (!y) return; return softDelete([id], []).then(function () { closeModal(); SCS.toast(L('Moved to Trash', 'ট্র্যাশে গেছে')); return refresh(); }); }).catch(fail); }
    if (a === 'upfolder') return pickFolder();
    if (a === 'imenu') return itemMenu(id);
    if (a === 'iren') return renameForm(id);
    if (a === 'imove' || a === 'icopy') { var d0 = id.charAt(0) === 'd', one = d0 ? id.slice(1) : id; return moveDialog(d0 ? [] : [one], d0 ? [one] : [], a === 'icopy'); }
    if (a === 'bcopy') { var sc0 = splitSel(); return moveDialog(sc0.files, sc0.folders, true); }
    if (a === 'idl') { closeModal(); if (id.charAt(0) !== 'd') return downloadFile(fileById(id)); var r0 = folderItems(id.slice(1)); return zipDownload(r0.items, r0.name); }
    if (a === 'idel') { var d1 = id.charAt(0) === 'd'; return SCS.confirmBox(L('Move to Trash?', 'ট্র্যাশে পাঠাবেন?'), (d1 ? folder(id.slice(1)).name : fileById(id).title), L('Yes, delete', 'হ্যাঁ, ডিলিট'), true).then(function (y) { if (!y) return; closeModal(); return softDelete(d1 ? [] : [id], d1 ? [id.slice(1)] : []).then(refresh).catch(fail); }); }
    if (a === 'mvto' && S.copy) { var ids = JSON.parse(b.getAttribute('data-ids')); closeModal(); return copyItems(ids[0], ids[1], id || null); }
    if (a === 'newfolder') return folderForm(null, S.fid);
    if (a === 'upload') return pickFiles();
    if (a === 'camera') return openCamera();
    if (a === 'bdel') { var sp = splitSel(); return SCS.confirmBox(L('Move to Trash?', 'ট্র্যাশে পাঠাবেন?'), (sp.files.length + sp.folders.length) + L(' item(s) — you can restore them from Trash.', 'টি জিনিস — ট্র্যাশ থেকে ফেরানো যাবে।'), L('Yes, delete', 'হ্যাঁ, ডিলিট'), true).then(function (y) { if (!y) return; return softDelete(sp.files, sp.folders).then(function () { S.sel = {}; SCS.toast(L('Moved to Trash', 'ট্র্যাশে গেছে')); return refresh(); }); }).catch(fail); }
    if (a === 'bmove') { var sm = splitSel(); return moveDialog(sm.files, sm.folders); }
    if (a === 'btag') return tagDialog(splitSel().files);
    if (a === 'bdown') {
      var sd = splitSel(), items = []; sd.files.forEach(function (fid) { var f = fileById(fid); if (f) items.push({ f: f, dir: '' }); });
      sd.folders.forEach(function (fid) { var r = folderItems(fid); r.items.forEach(function (x) { x.dir = safeName(r.name) + (x.dir ? '/' + x.dir : ''); items.push(x); }); });
      if (items.length === 1 && !sd.folders.length) return downloadFile(items[0].f);
      return zipDownload(items, 'SCS_documents_' + today());
    }
    if (a === 'bpdf') { var imgIds = splitSel().files; showLoadMsg(L('Making PDF…', 'PDF বানানো হচ্ছে…')); return Promise.all(imgIds.map(function (iid) { var f = fileById(iid); return SCS.download(f.path).then(function (bl) { return new File([bl], f.file_name || f.title, { type: f.mime || bl.type }); }); })).then(function (fs) { return imagesToPdf(fs); }).then(function (blob) { var nf = new File([blob], 'Scan ' + today() + ' (' + imgIds.length + ' pages).pdf', { type: 'application/pdf' }); return putOne(nf, S.fid, '', -1, nf.name.replace(/\.pdf$/, '')); }).then(function () { S.sel = {}; SCS.toast('✅ ' + L('PDF created', 'PDF তৈরি হয়েছে')); return refresh(); }).catch(fail); }
    if (a === 'mvto') {
      var arr = JSON.parse(b.getAttribute('data-ids')), dest = id || null, jobs = [];
      if (arr[0].length) jobs.push(upd(TI, { folder_id: dest }, arr[0]));
      if (arr[1].length) jobs.push(upd(TF, { parent_id: dest }, arr[1]));
      return Promise.all(jobs).then(function () { closeModal(); S.sel = {}; SCS.toast(L('Moved', 'সরানো হয়েছে')); return refresh(); }).catch(fail);
    }
    if (a === 'restore') return restore(id).then(function () { SCS.toast(L('Restored', 'ফেরানো হয়েছে')); return refresh(); }).catch(fail);
    if (a === 'purge') return SCS.confirmBox(L('Delete forever?', 'চিরতরে মুছবেন?'), L('This cannot be undone.', 'আর ফেরানো যাবে না।'), L('Yes, delete forever', 'হ্যাঁ, চিরতরে মুছুন'), true).then(function (y) { if (!y) return; return purge([id]).then(function () { SCS.toast(L('Deleted', 'মোছা হয়েছে')); return refresh(); }); }).catch(function (e) { fail(e); refresh(); });
    if (a === 'empty') { var ks = []; D.folders.forEach(function (f) { if (f.deleted_at && f.del_batch === f.id) ks.push('d' + f.id); }); D.files.forEach(function (f) { if (f.deleted_at && !f.del_batch) ks.push(f.id); }); return SCS.confirmBox(L('Empty Trash?', 'ট্র্যাশ খালি করবেন?'), ks.length + L(' item(s) will be deleted forever.', 'টি জিনিস চিরতরে মুছে যাবে।'), L('Yes, empty', 'হ্যাঁ, খালি করুন'), true).then(function (y) { if (!y) return; return purge(ks).then(function () { SCS.toast(L('Trash emptied', 'ট্র্যাশ খালি হয়েছে')); return refresh(); }); }).catch(function (e) { fail(e); refresh(); }); }
    if (a === 'fdl') { closeModal(); var r = folderItems(id); return zipDownload(r.items, r.name); }
    if (a === 'fren') return folderForm(folder(id), folder(id).parent_id);
    if (a === 'fmov') return moveDialog([], [id]);
    if (a === 'fsub') return folderForm(null, id);
    if (a === 'fdel') { var fo = folder(id), c2 = itemCount(id); return SCS.confirmBox(L('Move folder to Trash?', 'ফোল্ডার ট্র্যাশে পাঠাবেন?'), (fo ? fo.name : '') + ' — ' + c2 + L(' file(s) inside go to Trash too.', 'টি ফাইলও ট্র্যাশে যাবে।'), L('Yes, delete', 'হ্যাঁ, ডিলিট'), true).then(function (y) { if (!y) return; closeModal(); return softDelete([], [id]).then(function () { if (S.fid === id) S.fid = fo.parent_id || ''; SCS.toast(L('Moved to Trash', 'ট্র্যাশে গেছে')); return refresh(); }); }).catch(fail); }
  }
  var showLoadMsg = function (m) { SCS.toast(m); };
  function folderMenu(id) {
    var f = folder(id); if (!f) return;
    var B = function (act, icn, label, danger) { return '<button type="button" data-a="' + act + '" data-id="' + id + '" class="' + (danger ? BTN_D : BTN_S) + '" style="width:100%;margin-top:6px;justify-content:flex-start">' + ic(icn) + '<span>' + label + '</span></button>'; };
    modal('<h3>📁 ' + esc(f.name) + '</h3>' + B('fsub', 'plus', L('New sub-folder', 'নতুন সাব-ফোল্ডার')) + B('fren', 'edit', L('Rename', 'নাম বদল')) + B('fmov', 'move', L('Move', 'সরান')) + B('fdl', 'zip', L('Download folder (ZIP)', 'ফোল্ডার ডাউনলোড (ZIP)')) + B('fdel', 'trash', L('Delete (to Trash)', 'ডিলিট (ট্র্যাশে)'), true) +
      '<div style="display:flex;justify-content:flex-end;margin-top:12px"><button type="button" data-a="mclose" class="' + BTN_S + '">' + L('Close', 'বন্ধ') + '</button></div>');
  }

  /* ---------- ইনপুট, ফর্ম জমা ---------- */
  function input(ev) {
    var el = ev.target, f = el.getAttribute && el.getAttribute('data-f');
    if (f === 'q') { S.q = el.value; clearTimeout(input.t); input.t = setTimeout(render, 160); }
  }
  function change(ev) {
    var el = ev.target, f = el.getAttribute && el.getAttribute('data-f');
    if (f === 'sort') { S.sort = el.value; render(); }
  }
  function submit(ev) {
    var form = ev.target, id = form.id;
    if (id !== 'rnform' && id !== 'edform' && id !== 'fdform' && id !== 'tgform') return;
    ev.preventDefault();
    var fd = new FormData(form), g = function (k) { return String(fd.get(k) == null ? '' : fd.get(k)).trim(); };
    if (id === 'rnform') {
      var key = form.getAttribute('data-key'), isF = key.charAt(0) === 'd', rid = isF ? key.slice(1) : key, nm = g('name').trim(); if (!nm) return;
      if (isF) { var me = folder(rid); if (subfolders(me.parent_id).some(function (x) { return x.id !== rid && x.name.toLowerCase() === nm.toLowerCase(); })) return SCS.toast('⚠️ ' + L('A folder with this name already exists here.', 'এই নামে ফোল্ডার এখানে আগে থেকেই আছে।')); }
      var fx = !isF && fileById(rid), ex = fx ? extOf(fx.file_name) : '';
      var upd0 = isF ? { name: nm } : { title: nm, file_name: ex && extOf(nm) !== ex ? nm + '.' + ex : nm };
      return SCS.q(sb.from(isF ? TF : TI).update(upd0).eq('id', rid)).then(function () { closeModal(); SCS.toast(L('Saved', 'সেভ হয়েছে')); return refresh(); }).catch(fail);
    }
    if (id === 'edform') {
      var fid = form.getAttribute('data-id'), tags = g('tags').split(',').map(function (x) { return x.trim(); }).filter(Boolean).join(', ');
      return SCS.q(sb.from(TI).update({ title: g('title'), doc_date: g('doc_date') || null, tags: tags, note: g('note') }).eq('id', fid)).then(function () { SCS.toast(L('Saved', 'সেভ হয়েছে')); return refresh().then(function () { if (S.prev) drawPreview(); else closeModal(); }); }).catch(fail);
    }
    if (id === 'fdform') {
      var fo = form.getAttribute('data-id'), parent = form.getAttribute('data-parent') || null, name = g('name');
      var dup = D.folders.some(function (x) { return live(x) && x.id !== fo && (x.parent_id || '') === (parent || '') && x.name.toLowerCase() === name.toLowerCase(); });
      if (dup) return SCS.toast('⚠️ ' + L('A folder with this name already exists here.', 'এই নামে ফোল্ডার এখানে আগে থেকেই আছে।'));
      var job = fo ? SCS.q(sb.from(TF).update({ name: name }).eq('id', fo)) : SCS.q(sb.from(TF).insert([{ id: uid(), parent_id: parent, name: name }]));
      return job.then(function () { closeModal(); SCS.toast(L('Saved', 'সেভ হয়েছে')); return refresh(); }).catch(fail);
    }
    if (id === 'tgform') {
      var ids = JSON.parse(form.getAttribute('data-ids')), add = g('tags').split(',').map(function (x) { return x.trim(); }).filter(Boolean), jobs = [];
      ids.forEach(function (fid) { var f = fileById(fid); if (!f) return; var have = tagsOf(f), low = have.map(function (x) { return x.toLowerCase(); }); add.forEach(function (t) { if (low.indexOf(t.toLowerCase()) < 0) have.push(t); }); jobs.push(upd(TI, { tags: have.join(', ') }, [fid])); });
      return Promise.all(jobs).then(function () { closeModal(); S.sel = {}; SCS.toast(L('Tags added', 'ট্যাগ যোগ হয়েছে')); return refresh(); }).catch(fail);
    }
  }

  /* ---------- টেনে ছাড়া (drag & drop) ---------- */
  function dnd() {
    var drop = $('sd-drop'), depth = 0;
    drop.textContent = '⬆ ' + L('Drop files here to upload', 'আপলোডের জন্য ফাইল এখানে ছাড়ুন');
    var hasFiles = function (e) { return e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], 'Files') >= 0; };
    document.addEventListener('dragenter', function (e) { if (!hasFiles(e) || (S.view !== 'files' && S.view !== 'dash')) return; depth++; drop.classList.add('on'); });
    document.addEventListener('dragover', function (e) { if (hasFiles(e)) e.preventDefault(); });
    document.addEventListener('dragleave', function (e) { if (!hasFiles(e)) return; depth = Math.max(0, depth - 1); if (!depth) drop.classList.remove('on'); });
    document.addEventListener('drop', function (e) { if (!hasFiles(e)) return; e.preventDefault(); depth = 0; drop.classList.remove('on'); var fs = [].slice.call(e.dataTransfer.files || []); if (fs.length && (S.view === 'files' || S.view === 'dash')) uploadDialog(fs); });
  }

  /* ---------- চালু ---------- */
  var KEEP = ['view', 'fid', 'q', 'type', 'tag', 'sort', 'dir'];
  window.SCSSD = {
    place: function () { if (!D.ready) return null; var p = {}; KEEP.forEach(function (k) { p[k] = S[k]; }); return p; },
    ready: function () { return D.ready; },
    restore: function (p) { KEEP.forEach(function (k) { if (p[k] !== undefined) S[k] = p[k]; }); render(); }
  };
  function start(me) {
    ME = me; sb = SCS.sb;
    if (EMBED) S.view = 'files';
    document.addEventListener('click', click);
    document.addEventListener('input', input);
    document.addEventListener('change', change);
    document.addEventListener('submit', submit);
    document.addEventListener('keydown', function (e) {
      if (!$('modal').innerHTML) return;
      if (e.key === 'Escape') closeModal();
      else if (S.prev && e.key === 'ArrowLeft') step(-1);
      else if (S.prev && e.key === 'ArrowRight') step(1);
    });
    dnd(); render(); Promise.resolve(refresh()).then(function () { if (D.ready) return purgeOld(); });
  }
  var lastLive = 0;
  SCS.bootApp(APP, [], { delGuard: false, navWatch: false, live: [TF, TI], onLive: function () { if (ME && !$('modal').innerHTML && Date.now() - lastLive > 800) { lastLive = Date.now(); refresh(); } } });
  SCS.ready.then(start, function () {});
  document.addEventListener('visibilitychange', function () { if (ME && !document.hidden && !$('modal').innerHTML) refresh(); });
})();

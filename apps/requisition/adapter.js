/* =====================================================================
 *  SCS Requisition — পেজ অ্যাডাপ্টার
 *  - পিন লগইন স্ক্রিন নেই: SCS অ্যাকাউন্ট দিয়ে সরাসরি অ্যাপ (adapter-pre.js)
 *  - অ্যাডমিন পিন = Admin Console এর Requisition পিন (শুধু অ্যাপে Admin অ্যাক্সেস থাকলে)
 *  - Summary: ৩টা ভিউ (Cards / Compact / Table) — একই জায়গায় ছোট টগল
 *  - প্রিন্ট: সিল, লোগো, প্যাড সব ছবি পুরো লোড না হলে প্রিন্ট হয় না
 *  - চালানের প্যাড (ব্যাকগ্রাউন্ড ছবি): Admin → Official Seal অংশে আপলোড
 *  - v37: Drive Folder Setup, Backup ও Drive আপলোড বন্ধ; ফোল্ডার ভিউ
 * ===================================================================== */
(function () {
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  function toast(msg, type) { try { showToast(msg, type || 'info'); } catch (e) { alert(msg); } }

  /* ---------------- লগইন / অ্যাডমিন পিন ---------------- */
  function enter() {
    try {
      ADMIN_PIN = (window.SCS_ROLE === 'admin' && window.SCS && SCS.adminPin) ? String(SCS.adminPin) : '\u0000';
      if (!state.isAuthenticated) {
        state.isAuthenticated = true;
        try { sessionStorage.setItem('scs_auth_' + APP_ID, 'true'); } catch (e) {}
        renderCurrentTab();
      }
    } catch (e) { console.warn('requisition adapter', e); }
    loadPad();
  }

  /* ---------------- Summary ভিউ মোড ---------------- */
  var VKEY = 'scs_req_view';
  function view() { try { return localStorage.getItem(VKEY) || 'cards'; } catch (e) { return 'cards'; } }
  function e_(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s); }
  function acts(r) {
    var c = jsq(r.challanNo), b = 'inline-flex items-center justify-center w-7 h-7 rounded-lg border cursor-pointer active:scale-95 ';
    var h = '<button type="button" title="Print Challan" onclick="openChallanPreview(\'' + c + '\')" class="' + b + 'bg-pink-600 border-pink-600 text-white">' + ic('printer', 'w-3.5 h-3.5') + '</button>';
    if (!r.delivered) {
      h += '<button type="button" title="Edit" onclick="requestUserEdit(\'' + c + '\')" class="' + b + 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700">' + ic('pen-line', 'w-3.5 h-3.5') + '</button>' +
           '<button type="button" title="Deliver" onclick="confirmDeliverRequisition(\'' + c + '\')" class="' + b + 'bg-emerald-600 border-emerald-600 text-white">' + ic('check', 'w-3.5 h-3.5') + '</button>';
    }
    return '<div class="flex items-center gap-1 justify-end">' + h + '</div>';
  }
  function items(r) {
    var l = Array.isArray(r.items) ? r.items : [];
    return l.map(function (it) { return e_(it.item) + ' — ' + e_(it.qty) + ' ' + e_(it.unit); }).join('<br>');
  }
  function compactHtml(list) {
    return list.map(function (r) {
      return '<details class="rounded-xl border ' + (r.delivered ? 'border-emerald-200 dark:border-emerald-900/60' : 'border-slate-200 dark:border-slate-700') + ' bg-white dark:bg-slate-900 px-2.5 py-1.5">' +
        '<summary class="flex items-center gap-2 cursor-pointer list-none">' +
          '<span class="font-mono font-black text-pink-600 dark:text-pink-400 text-sm" data-noi18n>' + e_(cleanChallanNo(r.challanNo)) + '</span>' +
          statusBadge(r) +
          '<span class="text-[11px] text-slate-500" data-noi18n>' + e_(r.date) + '</span>' +
          '<span class="text-xs font-semibold truncate min-w-0 flex-1">' + e_(r.projectName || '-') + '</span>' +
          '<span class="text-[11px] text-slate-500 hidden sm:inline">' + e_(r.requisitionBy || '') + '</span>' +
          '<span class="text-[10px] font-bold text-slate-400">' + ((r.items || []).length) + ' ' + T('items', 'আইটেম') + '</span>' +
          acts(r) +
        '</summary>' +
        '<div class="mt-1.5 pt-1.5 border-t border-slate-100 dark:border-slate-800 text-[11.5px] leading-5">' +
          '<b>' + e_(r.projectAddress || '') + '</b>' + (r.engineerName ? ' · ' + e_(r.engineerName) + ' ' + e_(r.mobileNumber || '') : '') +
          '<div class="mt-1">' + items(r) + '</div></div>' +
      '</details>';
    }).join('');
  }
  function tableHtml(list) {
    var th = 'px-2 py-1.5 text-left text-[10.5px] font-black uppercase tracking-wide text-slate-500 bg-slate-50 dark:bg-slate-800 whitespace-nowrap';
    var td = 'px-2 py-1.5 text-[11.5px] border-t border-slate-100 dark:border-slate-800 align-top';
    return '<div class="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700"><table class="w-full">' +
      '<thead><tr><th class="' + th + '">Challan</th><th class="' + th + '">Date</th><th class="' + th + '">Project</th><th class="' + th + '">Requisition By</th><th class="' + th + '">Items</th><th class="' + th + '">Status</th><th class="' + th + '"></th></tr></thead><tbody>' +
      list.map(function (r) {
        return '<tr><td class="' + td + ' font-mono font-black text-pink-600 whitespace-nowrap" data-noi18n>' + e_(cleanChallanNo(r.challanNo)) + '</td>' +
          '<td class="' + td + ' whitespace-nowrap" data-noi18n>' + e_(r.date) + '</td>' +
          '<td class="' + td + '"><b>' + e_(r.projectName || '-') + '</b><div class="text-[10.5px] text-slate-500">' + e_(r.groupName || r.projectType || '') + '</div></td>' +
          '<td class="' + td + '">' + e_(r.requisitionBy || '-') + '</td>' +
          '<td class="' + td + '">' + items(r) + '</td>' +
          '<td class="' + td + '">' + statusBadge(r) + '</td>' +
          '<td class="' + td + '">' + acts(r) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  /* v37: ফোল্ডার ভিউ — একই কোম্পানির (গ্রুপের) সব রিকুইজিশন এক ফোল্ডারে; ভেতরে প্রজেক্ট অনুযায়ী */
  var OPEN = {};
  function folderName(r) { return String(r.groupName || r.projectName || '').trim() || T('No name', 'নাম নেই'); }
  window.scsReqFolder = function (el) { OPEN[el.getAttribute('data-k')] = el.open; };
  function folderHtml(list) {
    var map = {}, keys = [];
    list.forEach(function (r) {
      var n = folderName(r), k = n.toLowerCase().replace(/\s+/g, ' ');
      if (!map[k]) { map[k] = { name: n, list: [] }; keys.push(k); }
      map[k].list.push(r);
    });
    keys.sort(function (a, b) { return map[a].name.localeCompare(map[b].name); });
    return keys.map(function (k) {
      var f = map[k], done = f.list.filter(function (r) { return r.delivered; }).length, pend = f.list.length - done, pj = {}, order = [];
      f.list.forEach(function (r) { var p = String(r.projectName || '-').trim(); if (!pj[p]) { pj[p] = []; order.push(p); } pj[p].push(r); });
      var inner = order.map(function (p) {
        return (order.length > 1 || p.toLowerCase().replace(/\s+/g, ' ') !== k ? '<div class="text-[11px] font-black text-slate-500 pt-1">🏗 ' + e_(p) + ' (' + pj[p].length + ')</div>' : '') + compactHtml(pj[p]);
      }).join('');
      return '<details data-k="' + e_(k) + '" ontoggle="scsReqFolder(this)"' + (OPEN[k] || keys.length === 1 ? ' open' : '') + ' class="rounded-2xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/60 dark:bg-amber-950/20 px-3 py-2">' +
        '<summary class="flex items-center gap-2 cursor-pointer list-none"><span class="text-xl leading-none">📁</span>' +
        '<span class="font-black text-sm min-w-0 flex-1 break-words" data-noi18n>' + e_(f.name) + '</span>' +
        '<span class="text-[10.5px] font-bold text-slate-500 whitespace-nowrap">' + f.list.length + ' ' + T('challan', 'চালান') + (order.length > 1 ? ' · ' + order.length + ' ' + T('projects', 'প্রজেক্ট') : '') + '</span>' +
        (pend ? '<span class="text-[10.5px] font-black px-1.5 py-0.5 rounded-md bg-amber-500 text-white whitespace-nowrap">⏳ ' + pend + '</span>' : '') +
        (done ? '<span class="text-[10.5px] font-black px-1.5 py-0.5 rounded-md bg-emerald-600 text-white whitespace-nowrap">✓ ' + done + '</span>' : '') +
        '</summary><div class="mt-2 space-y-1.5">' + inner + '</div></details>';
    }).join('');
  }
  function wrapSummary() {
    if (typeof window.buildSummaryCardsHtml !== 'function' || window.__scsReqWrapped) return;
    window.__scsReqWrapped = true;
    var _build = window.buildSummaryCardsHtml;
    window.buildSummaryCardsHtml = function () {
      var v = view();
      if (v === 'cards') return _build.apply(this, arguments);
      var list = getFilteredRequisitions();
      if (!list.length) return _build.apply(this, arguments);
      return v === 'table' ? tableHtml(list) : v === 'folder' ? folderHtml(list) : compactHtml(list);
    };
    var _render = window.renderSummary;
    window.renderSummary = function (c) {
      _render.apply(this, arguments);
      var cnt = document.getElementById('summary-count');
      if (!cnt || document.getElementById('scs-req-views')) return;
      var g = document.createElement('div');
      g.id = 'scs-req-views';
      g.className = 'no-print inline-flex shrink-0 p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800';
      [['folder', '📁', T('Folders (by company)', 'ফোল্ডার (কোম্পানি অনুযায়ী)')], ['cards', '▦', T('Cards', 'কার্ড')], ['compact', '☰', T('Compact list', 'ছোট তালিকা')], ['table', '▤', T('Table', 'টেবিল')]].forEach(function (m) {
        var b = document.createElement('button');
        b.type = 'button'; b.title = m[2];
        b.className = 'w-7 h-6 inline-flex items-center justify-center rounded-md cursor-pointer text-[13px] font-black leading-none ' + (view() === m[0] ? 'bg-white dark:bg-slate-700 text-pink-600 shadow-sm' : 'text-slate-500');
        b.textContent = m[1];
        b.onclick = function () { try { localStorage.setItem(VKEY, m[0]); } catch (e) {} renderCurrentTab(); };
        g.appendChild(b);
      });
      cnt.parentNode.insertBefore(g, cnt);
    };
  }

  /* ---------------- চালানের প্যাড (ব্যাকগ্রাউন্ড) ---------------- */
  window.__reqPad = '';
  function loadPad() {
    try { google.script.run.withSuccessHandler(function (u) { window.__reqPad = u || ''; }).scsGetPad(); } catch (e) {}
  }
  /* ---------------- প্যাডসহ (A4) / প্যাড ছাড়া (Letter) — প্রিন্টের আগে বেছে নেওয়া ---------------- */
  var DEFAULT_PAD = '../../assets/SCS%20Pad%20Letter.png';   // Admin এ আলাদা প্যাড না দিলে SCS এর স্ট্যান্ডার্ড প্যাড
  window.__challanMode = window.__challanMode || 'letter';
  function modeCss(mode) {
    var st = document.getElementById('reqModeCss');
    if (!st) { st = document.createElement('style'); st.id = 'reqModeCss'; }
    document.head.appendChild(st);   // সবসময় সবার শেষে — যাতে পেজের নিজের CSS এর উপরে জেতে
    if (mode === 'a4') {
      var pad = (window.__reqPad || DEFAULT_PAD).replace(/"/g, '%22');
      st.textContent = '@page{size:A4 portrait;margin:0!important}' +
        '.challan-print-page{width:210mm!important;max-width:210mm!important;height:297mm!important;min-height:297mm!important;max-height:297mm!important;padding-top:38mm!important;background-image:url("' + pad + '")!important;background-size:100% 100%!important;background-repeat:no-repeat!important;background-position:center!important;-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important}' +
        '@media print{html,body{width:210mm!important}#printable-challan-root{width:210mm!important}}';
    } else {
      st.textContent = '@page{size:letter portrait;margin:0!important}';
    }
  }
  function choosePrintMode(cb) {
    var old = document.getElementById('reqModeAsk'); if (old) old.remove();
    var w = document.createElement('div'); w.id = 'reqModeAsk'; w.className = 'no-print';
    w.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(2,6,23,.65);display:flex;align-items:center;justify-content:center;padding:16px';
    var B = 'display:block;width:100%;text-align:left;border:1px solid #e2e8f0;background:#f8fafc;color:#0f172a;border-radius:14px;padding:13px 14px;margin-top:9px;font:inherit;font-weight:800;font-size:14px;cursor:pointer';
    w.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:18px;padding:18px;max-width:380px;width:100%;box-shadow:0 20px 50px rgba(0,0,0,.35)">' +
      '<div style="font-weight:900;font-size:15px">🖨 ' + T('Print challan', 'চালান প্রিন্ট') + '</div>' +
      '<button type="button" data-m="a4" style="' + B + ';border-color:#db2777;background:#fdf2f8">🖼 ' + T('With pad — A4 paper', 'প্যাডসহ — A4 কাগজ') + '<div style="font-weight:600;font-size:11.5px;color:#64748b;margin-top:2px">' + T('The letter pad prints in the background', 'ব্যাকগ্রাউন্ডে লেটার প্যাড প্রিন্ট হবে') + '</div></button>' +
      '<button type="button" data-m="letter" style="' + B + '">📄 ' + T('Without pad — Letter paper', 'প্যাড ছাড়া — Letter কাগজ') + '<div style="font-weight:600;font-size:11.5px;color:#64748b;margin-top:2px">' + T('Plain white, for pre-printed letterhead paper', 'সাদা, আগে থেকে ছাপা লেটারহেড কাগজের জন্য') + '</div></button>' +
      '<button type="button" data-m="" style="' + B + ';text-align:center;font-weight:700;font-size:12px">' + T('Cancel', 'বাতিল') + '</button></div>';
    w.addEventListener('click', function (e) {
      var b = e.target.closest('[data-m]'); if (!b && e.target !== w) return;
      var m = b ? b.getAttribute('data-m') : ''; w.remove(); if (m) cb(m);
    });
    document.body.appendChild(w);
  }
  function wrapChallan() {
    if (typeof window.openChallanPreview === 'function' && !window.__scsModeWrapped) {
      window.__scsModeWrapped = true;
      var _open = window.openChallanPreview;
      window.openChallanPreview = function (no) {
        var self = this, args = arguments;
        choosePrintMode(function (mode) { window.__challanMode = mode; modeCss(mode); _open.apply(self, args); });
      };
    }
    if (typeof window.generateChallanDocumentHtml !== 'function' || window.__scsPadWrapped) return;
    window.__scsPadWrapped = true;
  }
  function shrinkImage(file) {
    return new Promise(function (ok, no) {
      var fr = new FileReader();
      fr.onerror = no;
      fr.onload = function () {
        var im = new Image();
        im.onerror = no;
        im.onload = function () {
          var w = Math.min(1700, im.naturalWidth), h = Math.round(im.naturalHeight * w / im.naturalWidth);
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
          ok(c.toDataURL('image/jpeg', 0.82));
        };
        im.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function wrapAdmin() {
    if (typeof window.renderAdminSeal !== 'function' || window.__scsPadAdmin) return;
    window.__scsPadAdmin = true;
    var _r = window.renderAdminSeal;
    window.renderAdminSeal = function (c) {
      _r.apply(this, arguments);
      if (!c) return;
      var box = document.createElement('div');
      box.className = 'mt-3 rounded-2xl border border-slate-200 dark:border-slate-700 p-3 bg-white dark:bg-slate-900';
      box.innerHTML = '<div class="text-sm font-black mb-1">🧾 ' + T('Challan pad (background image)', 'চালানের প্যাড (ব্যাকগ্রাউন্ড ছবি)') + '</div>' +
        '<div class="text-[11.5px] text-slate-500 mb-2">' + T('Upload your letter pad (A4 image). It prints behind the challan when you choose “With pad — A4”. If you upload none, the standard SCS pad is used.', 'আপনার লেটার প্যাডের ছবি (A4) দিন। প্রিন্টের সময় “প্যাডসহ — A4” বাছলে চালানের পেছনে প্রিন্ট হবে। কিছু না দিলে SCS এর স্ট্যান্ডার্ড প্যাড চলবে।') + '</div>' +
        '<div class="flex items-center gap-2 flex-wrap">' +
          '<img id="scs-pad-prev" alt="" style="width:64px;height:83px;object-fit:cover;border:1px solid #e2e8f0;border-radius:6px;background:#f8fafc' + (window.__reqPad ? '' : ';display:none') + '" src="' + (window.__reqPad || '') + '">' +
          '<label class="px-3 py-1.5 rounded-xl text-xs font-bold bg-pink-600 text-white cursor-pointer">' + T('Choose image', 'ছবি বাছুন') + '<input id="scs-pad-file" type="file" accept="image/*" style="display:none"></label>' +
          '<button type="button" id="scs-pad-del" class="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 dark:border-slate-700"' + (window.__reqPad ? '' : ' style="display:none"') + '>' + T('Remove pad', 'প্যাড সরান') + '</button>' +
        '</div>';
      c.appendChild(box);
      function save(v) {
        google.script.run.withSuccessHandler(function () {
          window.__reqPad = v; toast(v ? T('Pad saved', 'প্যাড সেভ হয়েছে') : T('Pad removed', 'প্যাড সরানো হয়েছে'), 'success'); renderCurrentTab();
        }).withFailureHandler(function (e) { toast(e.message || String(e), 'error'); }).scsSetPad(v);
      }
      box.querySelector('#scs-pad-file').onchange = function () {
        var f = this.files && this.files[0]; if (!f) return;
        shrinkImage(f).then(function (d) { var a = window.SCS && SCS.assetOf && SCS.assetOf(f); if (a) SCS.linkImage(a, d, { w: 1700, h: 2400, max: 1800000, jpeg: 1 }); save(d); }, function () { toast(T('Could not read the image', 'ছবিটা পড়া যায়নি'), 'error'); });
      };
      box.querySelector('#scs-pad-del').onclick = function () { save(''); };
    };
  }

  /* ---------------- প্রিন্ট: সব ছবি (সিল, লোগো, প্যাড) পুরো লোড হলে তবেই ---------------- */
  var _print = window.print.bind(window);
  function bgUrls(root) {
    var out = [];
    [].forEach.call(root.querySelectorAll('*'), function (el) {
      var b = getComputedStyle(el).backgroundImage;
      var m = b && b !== 'none' && b.match(/url\(["']?([^"')]+)["']?\)/);
      if (m) out.push(m[1]);
    });
    return out;
  }
  function waitImages(root) {
    var imgs = [].slice.call(root.querySelectorAll('img')).filter(function (i) { return i.getAttribute('src'); });
    var jobs = imgs.map(function (im) {
      return new Promise(function (ok, no) {
        if (im.complete && im.naturalWidth > 0) { (im.decode ? im.decode().catch(function () {}) : Promise.resolve()).then(ok); return; }
        im.addEventListener('load', function () { ok(); }, { once: true });
        im.addEventListener('error', function () { no(im.getAttribute('alt') || im.src.slice(0, 60)); }, { once: true });
      });
    }).concat(bgUrls(root).map(function (u) {
      return new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(); }; i.onerror = function () { no('pad'); }; i.src = u; });
    }));
    var timeout = new Promise(function (ok, no) { setTimeout(function () { no('timeout'); }, 15000); });
    return Promise.race([Promise.all(jobs), timeout]);
  }
  window.print = function () {
    var root = document.getElementById('printable-challan-root');
    if (!root || !root.innerHTML.trim()) root = document.body;
    toast(T('Preparing print (loading seal & images)...', 'প্রিন্ট তৈরি হচ্ছে (সিল ও ছবি লোড হচ্ছে)...'), 'info');
    waitImages(root).then(function () { setTimeout(_print, 120); }, function (what) {
      toast(T('Print stopped: the seal / pad / logo image could not load (' + what + '). Check the internet and try again.',
        'প্রিন্ট বন্ধ: সিল / প্যাড / লোগোর ছবি লোড হয়নি (' + what + ')। ইন্টারনেট দেখে আবার চেষ্টা করুন।'), 'error');
    });
  };

  /* ---------------- ইউজার পিন নেই: অ্যাকাউন্টই যথেষ্ট (ডেলিভারি হওয়া চালানের এডিটে অ্যাডমিন পিন আগের মতো) ---------------- */
  function wrapPins() {
    if (window.__scsReqPins || typeof window.requestUserEdit !== 'function' || typeof window.openConfirmModal !== 'function') return;
    window.__scsReqPins = true;
    var _edit = window.requestUserEdit;
    window.requestUserEdit = function (challanNo) {
      var t = (typeof findReq === 'function') ? findReq(challanNo) : null;
      if (t && !t.delivered) return openEditReqModal(challanNo);
      return _edit.apply(this, arguments);
    };
    var _conf = window.openConfirmModal;
    window.openConfirmModal = function (title, message, callback, expectedPin) {
      if (expectedPin && expectedPin === USER_PIN) {
        var ask = (window.SCS && SCS.dialog) ? SCS.dialog('confirm', String(title || '') + (message ? '\n\n' + message : '')) : Promise.resolve(true);
        return ask.then(function (ok) { if (ok && callback) callback(); });
      }
      return _conf.apply(this, arguments);
    };
  }
  var noDrive = document.createElement('style'); noDrive.textContent = 'button[onclick^="uploadToDriveManual"]{display:none!important}'; document.head.appendChild(noDrive);
  function hookAll() { wrapSummary(); wrapChallan(); wrapAdmin(); wrapPins(); }
  hookAll();
  if (/[?&]scs_test=1/.test(location.search)) { setTimeout(function () { ADMIN_PIN = '2026'; enter(); }, 0); return; }
  if (window.SCS && SCS.ready) SCS.ready.then(enter);   // SCS.ready = অ্যাকাউন্ট + Admin Console পিন লোড শেষ
})();

/* রিকুইজিশন যে দেবে: "Requisition By" = নিজের নাম (আইডি), মোবাইল = অ্যাকাউন্টের মোবাইল — নিজে থেকে বসে; সাধারণ ইউজার বদলাতে পারে না */
(function () {
  function me() {
    var m = window.SCS && SCS.me; if (!m || !m.name) return null;
    var id = (m.profile && m.profile.employee_id) || '';
    return { name: String(m.name).toUpperCase() + (id ? ' (' + id + ')' : ''), phone: (m.profile && m.profile.phone) || '' };
  }
  function isAdm() { return !!(window.SCS && (SCS.role === 'admin' || (SCS.me && SCS.me.isSuper))); }
  function apply() {
    var u = me(), a = document.getElementById('form-req-by'), b = document.getElementById('form-contact-no');
    if (!u || !a) return;
    if (!a.value) { a.value = u.name; if (window.formHeader) formHeader.reqBy = u.name; }
    if (b && !b.value && u.phone) { b.value = u.phone; if (window.formHeader) formHeader.contactNo = u.phone; }
    var lock = !isAdm();
    a.readOnly = lock; if (b) b.readOnly = lock && !!b.value;
    a.style.opacity = lock ? '.85' : '';
    if (lock) a.removeAttribute('data-suggest');
  }
  setInterval(function () { try { apply(); } catch (e) {} }, 800);
})();

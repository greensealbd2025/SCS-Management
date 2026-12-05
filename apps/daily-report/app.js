/* =====================================================================
 *  SCS Daily Report — মার্কেটার / সেলারদের প্রতিদিনের প্রজেক্ট ভিজিট রিপোর্ট
 *  (এটা Apps Script থেকে বানানো না; সরাসরি Supabase এর visit_entries টেবিলে চলে — build-app.ps1 লাগে না)
 *  - যার যার অ্যাকাউন্ট; নাম, পদবি, ছবি নিজে থেকে বসে
 *  - সাবমিটের আগে (Draft) শুধু লেখক দেখেন — এই নিয়ম ডাটাবেসেই (RLS)
 *  - সাবমিটের পরে All Visit Reports এ সবাই সবারটা দেখে; Summary Report
 * ===================================================================== */
(function () {
  'use strict';
  var APP = 'daily-report', TB = 'visit_entries';
  var T = function (en, bn) { return SCS.t(en, bn); };
  var esc = function (s) { return SCS.esc(s == null ? '' : String(s)); };
  var $ = function (id) { return document.getElementById(id); };
  var ME, sb, PEOPLE = {};
  var S = {
    tab: 'mine', day: today(), mine: [], pending: [], edit: null, busy: false,
    all: { from: monthStart(0), to: today(), who: '', q: '', sort: 'new', rows: null },
    sum: { preset: 'month', from: monthStart(0), to: today(), who: '', rows: null },
    adm: { open: false, from: monthStart(0), to: today(), who: '', q: '', sort: 'new', rows: null }
  };

  /* ---------- তারিখ (ঢাকার সময়) ---------- */
  function dhaka(d) { return new Intl.DateTimeFormat('en-CA', { timeZone: (window.SCS_CONFIG || {}).TIMEZONE || 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d || new Date()); }
  function today() { return dhaka(new Date()); }
  function nowHM() { return new Intl.DateTimeFormat('en-GB', { timeZone: (window.SCS_CONFIG || {}).TIMEZONE || 'Asia/Dhaka', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date()); }
  function shift(day, n) { var d = new Date(day + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
  function monthStart(back) { var p = today().split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1 - back, 1)).toISOString().slice(0, 10); }
  function niceDay(day) { if (!day) return ''; var d = new Date(day + 'T12:00:00Z'); return d.toLocaleDateString(SCS.lang === 'bn' ? 'bn-BD' : 'en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
  function time12(hm) { var m = /^(\d{1,2}):(\d{2})/.exec(hm || ''); if (!m) return hm || ''; var h = +m[1]; return ((h % 12) || 12) + ':' + m[2] + ' ' + (h < 12 ? 'AM' : 'PM'); }

  /* ---------- ডাটা ---------- */
  function q(p) { return SCS.q(p); }
  /** ১০০০ এর বেশি রো থাকলেও সব আনা */
  function fetchAll(make) {
    var out = [];
    function page(i) { return q(make().range(i * 1000, i * 1000 + 999)).then(function (r) { out = out.concat(r || []); return (r || []).length === 1000 && i < 49 ? page(i + 1) : out; }); }
    return page(0);
  }
  function loadPeople() {
    return q(sb.rpc('visit_people')).then(function (r) { PEOPLE = {}; (r || []).forEach(function (p) { PEOPLE[p.user_id] = p; }); }).catch(function () {});
  }
  function loadMine() {
    var day = S.day;
    return Promise.all([
      q(sb.from(TB).select('*').eq('user_id', ME.id).eq('visit_date', day)),
      q(sb.from(TB).select('*').eq('user_id', ME.id).eq('status', 'Draft'))
    ]).then(function (r) {
      if (day !== S.day) return;
      S.mine = (r[0] || []).sort(function (a, b) { return a.serial - b.serial || String(a.visit_time).localeCompare(String(b.visit_time)); });
      S.pending = r[1] || [];
    });
  }
  function loadSubmitted(f) {
    return fetchAll(function () { return sb.from(TB).select('*').eq('status', 'Submitted').gte('visit_date', f.from).lte('visit_date', f.to).order('visit_date', { ascending: false }).order('id'); })
      .then(function (r) { f.rows = r.filter(function (x) { return x.status === 'Submitted' && x.visit_date >= f.from && x.visit_date <= f.to; }); });
  }

  /* ---------- মানুষ / ছবি ---------- */
  function person(row) {
    var p = PEOPLE[row.user_id] || {}, mine = row.user_id === ME.id;
    return {
      id: row.user_id,
      name: p.full_name || (mine ? ME.name : '') || row.visitor_name || '—',
      desig: p.designation || row.visitor_designation || '',
      emp: p.employee_id || row.visitor_emp_id || '',
      photo: p.photo_url || (mine ? ME.photo : '') || ''
    };
  }
  function avatar(p, sm) {
    return p.photo ? '<img class="av' + (sm ? ' sm' : '') + '" src="' + esc(p.photo) + '" alt="" loading="lazy" />' : '<span class="av' + (sm ? ' sm' : '') + '">' + esc(String(p.name || '?').trim().charAt(0).toUpperCase()) + '</span>';
  }

  /* ---------- একটা ভিজিটের কার্ড ---------- */
  function card(v, o) {
    var p = person(v), dr = v.status === 'Draft', meta = [];
    meta.push('📅 ' + esc(niceDay(v.visit_date)));
    if (v.visit_time) meta.push('🕘 ' + esc(time12(v.visit_time)));
    if (v.visit_area) meta.push('📍 ' + esc(v.visit_area));
    if (v.contact_name || v.contact_designation) meta.push('👤 ' + esc(v.contact_name || '—') + (v.contact_designation ? ' · ' + esc(v.contact_designation) : ''));
    if (v.contact_mobile) meta.push('📞 <a href="tel:' + esc(String(v.contact_mobile).replace(/[^\d+]/g, '')) + '">' + esc(v.contact_mobile) + '</a>');
    return '<div class="visit' + (dr ? ' dr' : '') + '"><div class="hd"><div class="sl" title="' + T('Serial', 'সিরিয়াল') + '">' + esc(v.serial) + '</div>' +
      '<div class="ti"><b>' + esc(v.project_name || T('(no project name)', '(প্রজেক্টের নাম নেই)')) + '</b><span>' + esc(v.address) + '</span></div>' +
      '<span class="badge ' + (dr ? 'd">' + T('Draft', 'খসড়া') : 's">' + T('Submitted', 'সাবমিট')) + '</span></div>' +
      '<div class="meta">' + meta.map(function (m) { return '<span>' + m + '</span>'; }).join('') + '</div>' +
      (v.details ? '<p class="what">' + esc(v.details) + '</p>' : '') +
      '<div class="by">' + avatar(p, true) + '<div><b>' + esc(p.name) + '</b><span>' + esc([T('Visited by', 'ভিজিট করেছেন'), p.desig, p.emp].filter(Boolean).join(' · ')) + '</span></div>' + (o || '') + '</div></div>';
  }

  /* ---------- ট্যাব ---------- */
  function tabs() {
    var list = [['mine', '📝 ' + T('My Visits', 'আমার ভিজিট')], ['all', '📋 ' + T('All Visit Reports', 'সব ভিজিট রিপোর্ট')], ['sum', '📊 ' + T('Summary Report', 'সামারি রিপোর্ট')]];
    if (SCS.role === 'admin') list.push(['adm', '🔐 ' + T('Admin', 'অ্যাডমিন')]);
    $('tabs').innerHTML = list.map(function (x) {
      var n = x[0] === 'mine' && S.pending.length ? '<span class="n">' + S.pending.length + '</span>' : '';
      return '<button type="button" data-tab="' + x[0] + '" class="' + (S.tab === x[0] ? 'on' : '') + '">' + x[1] + n + '</button>';
    }).join('');
  }
  function go(tab) {
    if (tab === 'adm' && !S.adm.open) {
      SCS.askAdminPin().then(function (ok) { if (ok) { S.adm.open = true; go('adm'); } });
      return;
    }
    S.tab = tab; render(); refresh();
  }
  function fail(e) { SCS.toast('⚠️ ' + SCS.err(e)); }
  function refresh() {
    var tab = S.tab, job = tab === 'mine' ? loadMine() : loadSubmitted(S[tab]);
    return Promise.all([job, loadPeople()]).then(function () { if (tab === S.tab) paint(); tabs(); }).catch(function (e) {
      fail(e);
      var box = $('list') || $('rep');
      if (box) box.innerHTML = '<div class="empty">⚠️ ' + esc(SCS.err(e)) + '<br><br><button class="btn p" data-act="retry">' + T('Try again', 'আবার চেষ্টা করুন') + '</button></div>';
    });
  }
  /** পাতার কাঠামো (ফর্ম / ফিল্টার) একবার; ডাটা এলে শুধু তালিকা — লেখার মধ্যে কিছু মোছে না */
  function render() {
    document.querySelectorAll('.submitbar').forEach(function (x) { x.remove(); });
    tabs();
    if (S.tab === 'mine') renderMine();
    else if (S.tab === 'sum') renderSum();
    else renderList(S.tab);
    paint();
  }
  function paint() { if (S.tab === 'mine') paintMine(); else if (S.tab === 'sum') paintSum(); else paintList(S.tab); }

  /* ================= আমার ভিজিট ================= */
  var FIELDS = ['serial', 'project_name', 'address', 'contact_name', 'contact_designation', 'contact_mobile', 'visit_time', 'visit_area', 'details'];
  var FORM = null;   // না-সেভ করা লেখা: ট্যাব বদলালেও থাকে
  function blank() { return { serial: '', project_name: '', address: '', contact_name: '', contact_designation: '', contact_mobile: '', visit_time: nowHM(), visit_area: '', details: '' }; }
  function nextSerial() { return S.mine.reduce(function (m, v) { return Math.max(m, Number(v.serial) || 0); }, 0) + 1; }
  function field(k, label, o) {
    o = o || {};
    var v = FORM[k], a = ' id="f_' + k + '" data-f="' + k + '"' + (o.ph ? ' placeholder="' + esc(o.ph) + '"' : '') + (o.list ? ' list="' + o.list + '"' : '');
    var inp = o.area ? '<textarea' + a + ' maxlength="4000">' + esc(v) + '</textarea>' : '<input type="' + (o.type || 'text') + '"' + a + ' value="' + esc(v) + '" maxlength="300"' + (o.mode ? ' inputmode="' + o.mode + '"' : '') + ' autocomplete="off" />';
    return '<div class="f ' + (o.cls || '') + '"><label for="f_' + k + '">' + label + (o.req ? ' <em>*</em>' : '') + '</label>' + inp + '</div>';
  }
  function renderMine() {
    if (!FORM) FORM = blank();
    var p = person({ user_id: ME.id, visitor_name: ME.name, visitor_designation: ME.profile.designation, visitor_emp_id: ME.profile.employee_id });
    p.desig = p.desig || ME.profile.designation || ''; p.emp = p.emp || ME.profile.employee_id || '';
    $('view').innerHTML =
      '<div class="card me">' + avatar(p) + '<div class="who"><b>' + esc(p.name) + '</b><span>' + esc([p.desig, p.emp].filter(Boolean).join(' · ') || T('Visitor', 'ভিজিটর')) + '</span></div>' +
      '<div style="display:flex;gap:6px;align-items:center"><button class="btn sm" data-act="day" data-n="-1" title="' + T('Previous day', 'আগের দিন') + '">‹</button><input type="date" id="day" value="' + S.day + '" max="' + today() + '" style="width:158px" /><button class="btn sm" data-act="day" data-n="1" title="' + T('Next day', 'পরের দিন') + '">›</button></div></div>' +
      '<div id="pend"></div>' +
      '<form class="card" id="form" autocomplete="off"><h2 id="ftitle"></h2><div class="grid">' +
      field('serial', T('Serial No', 'সিরিয়াল নং'), { cls: 's2', type: 'number', mode: 'numeric' }) +
      field('project_name', T('Project Name', 'প্রজেক্টের নাম'), { cls: 's6', req: true, list: 'dlProj' }) +
      field('visit_time', T('Visiting Time', 'ভিজিটের সময়'), { type: 'time' }) +
      field('address', T('Address', 'ঠিকানা'), { cls: 's12' }) +
      field('contact_name', T('Contact Person Name', 'কন্টাক্ট পারসনের নাম')) +
      field('contact_designation', T('Designation', 'পদবি')) +
      field('contact_mobile', T('Contact Number', 'কন্টাক্ট নম্বর'), { type: 'tel', mode: 'tel' }) +
      field('visit_area', T('Visiting Area', 'ভিজিটিং এরিয়া'), { cls: 's12', list: 'dlArea' }) +
      field('details', T('What happened there', 'সেখানে গিয়ে কী হলো'), { cls: 's12', area: true }) +
      '</div><datalist id="dlProj"></datalist><datalist id="dlArea"></datalist>' +
      '<div class="acts"><button type="button" class="btn" data-act="clear">' + T('Clear', 'মুছে নতুন') + '</button><button type="submit" class="btn p" id="save"></button></div></form>' +
      '<div class="count" id="cnt"></div><div id="list"></div>';
    formTitle();
    $('form').addEventListener('submit', function (e) { e.preventDefault(); save(); });
  }
  function formTitle() {
    if (!$('ftitle')) return;
    $('ftitle').textContent = S.edit ? '✏️ ' + T('Edit visit', 'ভিজিট সংশোধন') : '➕ ' + T('New visit', 'নতুন ভিজিট') + ' — ' + niceDay(S.day);
    $('save').textContent = '💾 ' + (S.edit ? T('Save changes', 'পরিবর্তন সেভ করুন') : T('Save visit', 'ভিজিট সেভ করুন'));
  }
  function fillForm() { FIELDS.forEach(function (k) { var el = $('f_' + k); if (el) el.value = FORM[k] == null ? '' : FORM[k]; }); formTitle(); }
  function paintMine() {
    if (!$('list')) return;
    var sn = $('f_serial'); if (sn) sn.placeholder = String(nextSerial());
    var uniq = function (k) { var s = {}; S.mine.concat(S.pending).forEach(function (v) { if (v[k]) s[v[k]] = 1; }); return Object.keys(s).sort().map(function (x) { return '<option value="' + esc(x) + '">'; }).join(''); };
    $('dlProj').innerHTML = uniq('project_name'); $('dlArea').innerHTML = uniq('visit_area');
    // অন্য দিনের সাবমিট না করা খসড়া মনে করিয়ে দেওয়া
    var other = {};
    S.pending.forEach(function (v) { if (v.visit_date !== S.day) other[v.visit_date] = (other[v.visit_date] || 0) + 1; });
    var days = Object.keys(other).sort();
    $('pend').innerHTML = days.length ? '<div class="warn">⏳ ' + T('Not submitted yet:', 'এখনো সাবমিট হয়নি:') + ' ' + days.map(function (d) { return '<button type="button" class="btn sm" data-act="goday" data-d="' + d + '">' + esc(niceDay(d)) + ' (' + other[d] + ')</button>'; }).join(' ') + '</div>' : '';
    var drafts = S.mine.filter(function (v) { return v.status === 'Draft'; }).length;
    $('cnt').textContent = S.mine.length ? niceDay(S.day) + ' — ' + S.mine.length + ' ' + T('visit(s)', 'টি ভিজিট') + ' · ' + drafts + ' ' + T('draft', 'খসড়া') + ' · ' + (S.mine.length - drafts) + ' ' + T('submitted', 'সাবমিট') : '';
    $('list').innerHTML = S.mine.length ? S.mine.map(function (v) {
      return card(v, v.status === 'Draft' ? '<button class="btn sm" data-act="edit" data-id="' + v.id + '">✏️ ' + T('Edit', 'সংশোধন') + '</button><button class="btn sm d" data-scsdel data-act="del" data-id="' + v.id + '">🗑</button>' : '<span title="' + T('Submitted — locked', 'সাবমিট হয়েছে — লক') + '">🔒</span>');
    }).join('') : '<div class="empty">' + T('No visit saved for this day. Fill in the form above and press “Save visit”.', 'এই দিনে কোনো ভিজিট সেভ করা নেই। উপরের ফর্ম পূরণ করে “ভিজিট সেভ করুন” চাপুন।') + '</div>';
    document.querySelectorAll('.submitbar').forEach(function (x) { x.remove(); });
    if (drafts) {
      var bar = document.createElement('div'); bar.className = 'submitbar';
      bar.innerHTML = '<div><b>' + drafts + ' ' + T('saved draft(s) — only you can see them until you submit.', 'টি খসড়া সেভ আছে — সাবমিট না করা পর্যন্ত শুধু আপনি দেখবেন।') + '</b><button type="button" class="btn g" data-act="submit">✅ ' + T('Submit this day’s report', 'এই দিনের রিপোর্ট সাবমিট করুন') + '</button></div>';
      document.body.appendChild(bar);
    }
  }
  function setDay(d) {
    if (!d || d > today()) return;
    if (S.edit) { S.edit = null; FORM = blank(); }
    S.day = d; S.mine = []; render(); refresh();
  }
  function dirtyForm() { return FORM && ['project_name', 'address', 'contact_name', 'contact_designation', 'contact_mobile', 'visit_area', 'details'].some(function (k) { return String(FORM[k] || '').trim(); }); }
  function save() {
    if (S.busy) return Promise.resolve();
    var row = {};
    FIELDS.forEach(function (k) { row[k] = String(FORM[k] == null ? '' : FORM[k]).trim(); });
    if (!row.project_name) { SCS.toast(T('Enter the project name.', 'প্রজেক্টের নাম দিন।')); $('f_project_name').focus(); return Promise.resolve(); }
    row.serial = Math.max(1, parseInt(row.serial, 10) || (S.edit ? S.edit.serial : nextSerial()));
    S.busy = true; $('save').disabled = true;
    var job = S.edit ? q(sb.from(TB).update(row).eq('id', S.edit.id).eq('status', 'Draft'))
      : q(sb.from(TB).insert(Object.assign({ user_id: ME.id, visit_date: S.day, status: 'Draft', visitor_name: ME.name }, row)));
    return job.then(function () {
      S.edit = null; FORM = blank(); fillForm();
      SCS.toast('💾 ' + T('Saved. Submit at the end of the day.', 'সেভ হয়েছে। দিন শেষে সাবমিট করবেন।'));
      return refresh();
    }).catch(fail).then(function () { S.busy = false; if ($('save')) $('save').disabled = false; });
  }
  function submitDay() {
    if (dirtyForm()) { SCS.toast(T('The form has unsaved writing. Save the visit or press Clear first.', 'ফর্মে সেভ না করা লেখা আছে। আগে ভিজিট সেভ করুন অথবা “মুছে নতুন” চাপুন।')); $('form').scrollIntoView({ behavior: 'smooth' }); return; }
    var n = S.mine.filter(function (v) { return v.status === 'Draft'; }).length, day = S.day;
    SCS.confirmBox(T('Submit the report?', 'রিপোর্ট সাবমিট করবেন?'), n + ' ' + T('visit(s) of ', 'টি ভিজিট, ') + niceDay(day) + T('. After submitting, everyone can see them and they cannot be changed.', '। সাবমিটের পর সবাই দেখতে পাবে, আর বদলানো যাবে না।'), T('Yes, submit', 'হ্যাঁ, সাবমিট করুন')).then(function (ok) {
      if (!ok || S.busy) return;
      S.busy = true;
      q(sb.rpc('visit_submit', { p_date: day })).then(function (count) {
        SCS.toast('✅ ' + T('Submitted to All Visit Reports', 'সব ভিজিট রিপোর্টে সাবমিট হয়েছে'));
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

  /* ================= ফিল্টার ও সাজানো ================= */
  var SORTS = [
    ['new', 'Time: New → Old', 'সময়: নতুন → পুরনো'], ['old', 'Time: Old → New', 'সময়: পুরনো → নতুন'],
    ['sl', 'Serial: 1 → 9', 'সিরিয়াল: ১ → ৯'], ['slr', 'Serial: 9 → 1', 'সিরিয়াল: ৯ → ১'],
    ['an', 'Visitor name: A → Z', 'ভিজিটরের নাম: A → Z'], ['za', 'Visitor name: Z → A', 'ভিজিটরের নাম: Z → A'],
    ['pa', 'Project: A → Z', 'প্রজেক্ট: A → Z'], ['pz', 'Project: Z → A', 'প্রজেক্ট: Z → A']
  ];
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
  function filtered(f) {
    var s = String(f.q || '').trim().toLowerCase();
    return (f.rows || []).filter(function (v) {
      if (f.who && v.user_id !== f.who) return false;
      if (!s) return true;
      return [v.serial, v.project_name, v.address, v.contact_name, v.contact_designation, v.contact_mobile, v.visit_area, v.details, person(v).name].join(' ').toLowerCase().indexOf(s) >= 0;
    });
  }
  function whoOptions(f) {
    var m = {};
    (f.rows || []).forEach(function (v) { m[v.user_id] = person(v).name; });
    if (f.who && !m[f.who]) m[f.who] = (PEOPLE[f.who] || {}).full_name || '—';
    return '<option value="">' + T('All visitors', 'সব ভিজিটর') + '</option>' + Object.keys(m).sort(function (a, b) { return cmp(m[a], m[b]); }).map(function (id) { return '<option value="' + id + '"' + (f.who === id ? ' selected' : '') + '>' + esc(m[id]) + '</option>'; }).join('');
  }
  function dateFields(f, cls) {
    return '<div class="f ' + cls + '"><label>' + T('From date', 'শুরুর তারিখ') + '</label><input type="date" data-x="from" value="' + f.from + '" /></div>' +
      '<div class="f ' + cls + '"><label>' + T('To date', 'শেষ তারিখ') + '</label><input type="date" data-x="to" value="' + f.to + '" /></div>';
  }

  /* ================= সব ভিজিট রিপোর্ট (আর অ্যাডমিন) ================= */
  function renderList(tab) {
    var f = S[tab];
    $('view').innerHTML = '<div class="card">' + (tab === 'adm' ? '<h2>🔐 ' + T('Admin — submitted visits', 'অ্যাডমিন — সাবমিট করা ভিজিট') + '</h2>' : '') + '<div class="grid">' +
      '<div class="f s3"><label>' + T('Visitor (marketer / seller)', 'ভিজিটর (মার্কেটার / সেলার)') + '</label><select data-x="who" id="who">' + whoOptions(f) + '</select></div>' +
      '<div class="f s3"><label>' + T('Sort by', 'সাজান') + '</label><select data-x="sort">' + SORTS.map(function (s) { return '<option value="' + s[0] + '"' + (f.sort === s[0] ? ' selected' : '') + '>' + T(s[1], s[2]) + '</option>'; }).join('') + '</select></div>' +
      dateFields(f, 's3') +
      '<div class="f s12"><input type="search" data-x="q" placeholder="' + T('Search project, address, person, area, serial…', 'প্রজেক্ট, ঠিকানা, ব্যক্তি, এরিয়া, সিরিয়াল খুঁজুন…') + '" value="' + esc(f.q) + '" /></div></div>' +
      (tab === 'all' ? '<div class="acts"><button class="btn" data-act="print-list">🖨 ' + T('Print / PDF', 'প্রিন্ট / PDF') + '</button><button class="btn" data-act="csv" data-t="all">⬇ ' + T('Excel', 'এক্সেল') + '</button></div>' : '') +
      '</div><div class="count" id="cnt"></div><div id="list"><div class="empty">' + T('Loading…', 'লোড হচ্ছে…') + '</div></div>';
  }
  function paintList(tab) {
    var f = S[tab]; if (!$('list') || !f.rows) return;
    var w = $('who'); if (w && document.activeElement !== w) w.innerHTML = whoOptions(f);
    var rows = sortRows(filtered(f), f.sort);
    $('cnt').textContent = rows.length + ' ' + T('visit(s)', 'টি ভিজিট');
    var shown = rows.slice(0, f.max || 100);
    $('list').innerHTML = rows.length ? shown.map(function (v) {
      return card(v, tab === 'adm' ? '<button class="btn sm" data-act="reopen" data-id="' + v.id + '">↩ ' + T('Send back', 'ফেরত দিন') + '</button><button class="btn sm d" data-scsdel data-act="admdel" data-id="' + v.id + '">🗑</button>' : '');
    }).join('') + (rows.length > shown.length ? '<div style="text-align:center"><button class="btn" data-act="more">' + T('Show more', 'আরও দেখান') + ' (' + (rows.length - shown.length) + ')</button></div>' : '')
      : '<div class="empty">' + T('No submitted visit found for this filter.', 'এই ফিল্টারে কোনো সাবমিট করা ভিজিট নেই।') + '</div>';
  }

  /* ================= সামারি রিপোর্ট ================= */
  var PRESETS = [['today', 'Today', 'আজ'], ['week', 'Last 7 days', 'গত ৭ দিন'], ['month', 'This month', 'এই মাস'], ['last', 'Last month', 'গত মাস'], ['year', 'This year', 'এই বছর'], ['custom', 'Custom', 'নিজের মতো']];
  function preset(k) {
    var f = S.sum, t = today();
    f.preset = k;
    if (k === 'today') { f.from = f.to = t; }
    if (k === 'week') { f.from = shift(t, -6); f.to = t; }
    if (k === 'month') { f.from = monthStart(0); f.to = t; }
    if (k === 'last') { f.from = monthStart(1); f.to = shift(monthStart(0), -1); }
    if (k === 'year') { f.from = t.slice(0, 4) + '-01-01'; f.to = t; }
  }
  function renderSum() {
    var f = S.sum;
    $('view').innerHTML = '<div class="card"><div class="chips">' + PRESETS.map(function (p) { return '<button type="button" data-act="preset" data-k="' + p[0] + '" class="' + (f.preset === p[0] ? 'on' : '') + '">' + T(p[1], p[2]) + '</button>'; }).join('') + '</div><div class="grid">' +
      dateFields(f, 's3') +
      '<div class="f s6"><label>' + T('Visitor (marketer / seller)', 'ভিজিটর (মার্কেটার / সেলার)') + '</label><select data-x="who" id="who">' + whoOptions(f) + '</select></div></div>' +
      '<div class="acts"><button class="btn p" data-act="print-sum">🖨 ' + T('Print / PDF', 'প্রিন্ট / PDF') + '</button><button class="btn" data-act="csv" data-t="sum">⬇ ' + T('Excel', 'এক্সেল') + '</button></div></div>' +
      '<div id="rep"><div class="empty">' + T('Loading…', 'লোড হচ্ছে…') + '</div></div>';
  }
  function group(rows, key) {
    var m = new Map();
    rows.forEach(function (v) { var k = key(v); if (!m.has(k)) m.set(k, []); m.get(k).push(v); });
    return Array.from(m.values()).sort(function (a, b) { return b.length - a.length; });
  }
  var norm = function (s) { return String(s || '').trim().replace(/\s+/g, ' ').toLowerCase(); };
  function distinct(rows, key) { var s = {}; rows.forEach(function (v) { var k = norm(key(v)); if (k) s[k] = 1; }); return Object.keys(s).length; }
  function names(rows, key, max) {
    var s = {}, out = [];
    rows.forEach(function (v) { var x = String(key(v) || '').trim(); if (x && !s[norm(x)]) { s[norm(x)] = 1; out.push(x); } });
    return out.slice(0, max || 99).join(', ') + (out.length > (max || 99) ? ' …' : '');
  }
  function lastDay(rows) { return rows.reduce(function (m, v) { return v.visit_date > m ? v.visit_date : m; }, ''); }
  function table(head, body) {
    return '<div class="tw"><table><thead><tr>' + head.map(function (h) { return '<th' + (h.charAt(0) === '#' ? ' class="n"' : '') + '>' + esc(h.replace(/^#/, '')) + '</th>'; }).join('') + '</tr></thead><tbody>' + body.join('') + '</tbody></table></div>';
  }
  function td(x, n) { return '<td' + (n ? ' class="n"' : '') + '>' + x + '</td>'; }
  function summaryHtml(rows) {
    var kpi = [[rows.length, T('Total visits', 'মোট ভিজিট')], [distinct(rows, function (v) { return v.project_name; }), T('Projects visited', 'কয়টা প্রজেক্ট ভিজিট')],
      [distinct(rows, function (v) { return v.user_id; }), T('Visitors', 'ভিজিটর')], [distinct(rows, function (v) { return v.visit_date; }), T('Visit days', 'ভিজিটের দিন')], [distinct(rows, function (v) { return v.visit_area; }), T('Areas', 'এরিয়া')]];
    var byWho = group(rows, function (v) { return v.user_id; }).map(function (g, i) {
      var p = person(g[0]);
      return '<tr>' + td(i + 1, 1) + td('<div class="pp">' + avatar(p, true) + '<div><b>' + esc(p.name) + '</b><br><small>' + esc(p.desig) + '</small></div></div>') +
        td('<b>' + g.length + '</b>', 1) + td(distinct(g, function (v) { return v.project_name; }), 1) + td(distinct(g, function (v) { return v.visit_date; }), 1) +
        td(esc(names(g, function (v) { return v.visit_area; }, 8))) + td(esc(niceDay(lastDay(g)))) + '</tr>';
    });
    var byProj = group(rows, function (v) { return norm(v.project_name); }).map(function (g, i) {
      var l = sortRows(g, 'new')[0];
      return '<tr>' + td(i + 1, 1) + td('<b>' + esc(l.project_name) + '</b><br><small>' + esc(l.address) + '</small>') + td('<b>' + g.length + '</b>', 1) +
        td(esc(names(g, function (v) { return person(v).name; }))) + td(esc([l.contact_name, l.contact_designation, l.contact_mobile].filter(Boolean).join(' · '))) + td(esc(niceDay(l.visit_date))) + '</tr>';
    });
    var byArea = group(rows, function (v) { return norm(v.visit_area); }).map(function (g, i) {
      return '<tr>' + td(i + 1, 1) + td(esc(g[0].visit_area || T('(area not written)', '(এরিয়া লেখা নেই)'))) + td('<b>' + g.length + '</b>', 1) + td(distinct(g, function (v) { return v.project_name; }), 1) + td(esc(names(g, function (v) { return person(v).name; }))) + '</tr>';
    });
    var detail = sortRows(rows, 'old').map(function (v, i) {
      return '<tr>' + td(i + 1, 1) + td(esc(niceDay(v.visit_date)) + '<br><small>' + esc(time12(v.visit_time)) + '</small>') + td(esc(person(v).name)) + td(esc(v.serial), 1) +
        td('<b>' + esc(v.project_name) + '</b><br><small>' + esc(v.address) + '</small>') + td(esc(v.contact_name) + '<br><small>' + esc([v.contact_designation, v.contact_mobile].filter(Boolean).join(' · ')) + '</small>') +
        td(esc(v.visit_area)) + td('<div class="pre" style="white-space:pre-wrap;min-width:180px">' + esc(v.details) + '</div>') + '</tr>';
    });
    var sec = function (title, inner) { return '<div class="card"><h3 style="margin:0 0 8px">' + title + '</h3>' + inner + '</div>'; };
    return {
      kpis: kpi,
      body: sec('👥 ' + T('Visitor-wise summary', 'ভিজিটর অনুযায়ী সামারি'), table(['#SL', T('Visitor', 'ভিজিটর'), '#' + T('Visits', 'ভিজিট'), '#' + T('Projects', 'প্রজেক্ট'), '#' + T('Days', 'দিন'), T('Areas', 'এরিয়া'), T('Last visit', 'শেষ ভিজিট')], byWho)) +
        sec('🏗 ' + T('Project-wise summary', 'প্রজেক্ট অনুযায়ী সামারি'), table(['#SL', T('Project', 'প্রজেক্ট'), '#' + T('Visits', 'ভিজিট'), T('Visited by', 'ভিজিট করেছেন'), T('Latest contact', 'সর্বশেষ কন্টাক্ট'), T('Last visit', 'শেষ ভিজিট')], byProj)) +
        sec('📍 ' + T('Area-wise summary', 'এরিয়া অনুযায়ী সামারি'), table(['#SL', T('Area', 'এরিয়া'), '#' + T('Visits', 'ভিজিট'), '#' + T('Projects', 'প্রজেক্ট'), T('Visitors', 'ভিজিটর')], byArea)) +
        sec('📄 ' + T('Visit details', 'ভিজিটের বিস্তারিত'), table(['#SL', T('Date & time', 'তারিখ ও সময়'), T('Visitor', 'ভিজিটর'), '#' + T('Serial', 'সিরিয়াল'), T('Project & address', 'প্রজেক্ট ও ঠিকানা'), T('Contact person', 'কন্টাক্ট পারসন'), T('Area', 'এরিয়া'), T('What happened', 'কী হলো')], detail))
    };
  }
  function paintSum() {
    var f = S.sum; if (!$('rep') || !f.rows) return;
    var w = $('who'); if (w && document.activeElement !== w) w.innerHTML = whoOptions(f);
    var rows = filtered(f);
    if (!rows.length) { $('rep').innerHTML = '<div class="empty">' + T('No submitted visit in this period.', 'এই সময়ে কোনো সাবমিট করা ভিজিট নেই।') + '</div>'; return; }
    var h = summaryHtml(rows);
    $('rep').innerHTML = '<div class="kpis">' + h.kpis.map(function (k) { return '<div class="kpi"><b>' + k[0] + '</b><span>' + esc(k[1]) + '</span></div>'; }).join('') + '</div>' + h.body;
  }

  /* ================= প্রিন্ট ও এক্সেল ================= */
  function head(title, f) {
    var who = f.who ? ((PEOPLE[f.who] || {}).full_name || '') : T('All visitors', 'সব ভিজিটর');
    return '<div class="ph"><h1>Swarup Construction Solution</h1><p><b>' + esc(title) + '</b></p><p>' + esc(niceDay(f.from) + ' — ' + niceDay(f.to) + ' · ' + who) + '</p></div>';
  }
  function doPrint(html) {
    $('printArea').innerHTML = html;
    var imgs = Array.from($('printArea').querySelectorAll('img'));
    imgs.forEach(function (i) { i.loading = 'eager'; });
    var wait = Promise.all(imgs.map(function (i) { return i.complete ? 0 : new Promise(function (r) { i.onload = i.onerror = r; }); }));
    Promise.race([wait, new Promise(function (r) { setTimeout(r, 2500); })]).then(function () { if (SCS.print) SCS.print(window); else window.print(); });
  }
  function printSum() {
    var rows = filtered(S.sum); if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।'));
    var h = summaryHtml(rows);
    doPrint(head('Daily Visit Report — Summary', S.sum) + '<p class="tot">' + h.kpis.map(function (k) { return esc(k[1]) + ': ' + k[0]; }).join(' &nbsp;·&nbsp; ') + '</p>' + h.body);
  }
  function printList() {
    var rows = sortRows(filtered(S.all), S.all.sort); if (!rows.length) return SCS.toast(T('Nothing to print.', 'প্রিন্ট করার কিছু নেই।'));
    doPrint(head('All Visit Reports', S.all) + table(['#SL', T('Date & time', 'তারিখ ও সময়'), T('Visited by', 'ভিজিট করেছেন'), '#' + T('Serial', 'সিরিয়াল'), T('Project & address', 'প্রজেক্ট ও ঠিকানা'), T('Contact person', 'কন্টাক্ট পারসন'), T('Area', 'এরিয়া'), T('What happened', 'কী হলো')], rows.map(function (v, i) {
      var p = person(v);
      return '<tr>' + td(i + 1, 1) + td(esc(niceDay(v.visit_date)) + '<br>' + esc(time12(v.visit_time))) + td('<div class="pp">' + avatar(p, true) + '<span>' + esc(p.name) + '</span></div>') + td(esc(v.serial), 1) +
        td('<b>' + esc(v.project_name) + '</b><br>' + esc(v.address)) + td([v.contact_name, v.contact_designation, v.contact_mobile].filter(Boolean).map(esc).join('<br>')) + td(esc(v.visit_area)) + td('<div class="pre">' + esc(v.details) + '</div>') + '</tr>';
    })) + '<p class="tot">' + T('Total visits', 'মোট ভিজিট') + ': ' + rows.length + '</p>');
  }
  function csv(tab) {
    var f = S[tab], rows = sortRows(filtered(f), tab === 'all' ? f.sort : 'old');
    if (!rows.length) return SCS.toast(T('Nothing to download.', 'ডাউনলোডের কিছু নেই।'));
    var cell = function (x) { var s = String(x == null ? '' : x); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    var lines = [['SL', 'Date', 'Time', 'Visited By', 'Designation', 'Serial', 'Project Name', 'Address', 'Contact Person', 'Contact Designation', 'Contact Number', 'Visiting Area', 'What Happened']].concat(rows.map(function (v, i) {
      var p = person(v);
      return [i + 1, v.visit_date, time12(v.visit_time), p.name, p.desig, v.serial, v.project_name, v.address, v.contact_name, v.contact_designation, v.contact_mobile, v.visit_area, v.details];
    })).map(function (r) { return r.map(cell).join(','); });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = 'SCS-Visit-Report_' + f.from + '_' + f.to + '.csv';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  /* ================= ইভেন্ট ================= */
  function find(list, id) { return (list || []).filter(function (v) { return String(v.id) === String(id); })[0]; }
  function click(e) {
    var t = e.target.closest('[data-tab]'); if (t) return go(t.getAttribute('data-tab'));
    var b = e.target.closest('[data-act]'); if (!b) return;
    var act = b.getAttribute('data-act'), id = b.getAttribute('data-id'), v;
    if (act === 'day') return setDay(shift(S.day, +b.getAttribute('data-n')));
    if (act === 'goday') return setDay(b.getAttribute('data-d'));
    if (act === 'retry') return refresh();
    if (act === 'clear') { S.edit = null; FORM = blank(); return fillForm(); }
    if (act === 'edit') {
      v = find(S.mine, id); if (!v) return;
      S.edit = v; FORM = {}; FIELDS.forEach(function (k) { FORM[k] = v[k]; }); fillForm(); $('form').scrollIntoView({ behavior: 'smooth' }); return;
    }
    if (act === 'del') {
      v = find(S.mine, id); if (!v) return;
      return SCS.confirmBox(T('Delete this draft?', 'খসড়াটা ডিলিট করবেন?'), v.project_name, T('Yes, delete', 'হ্যাঁ, ডিলিট করুন'), true).then(function (ok) {
        if (!ok) return;
        q(sb.from(TB).delete().eq('id', v.id).eq('status', 'Draft')).then(function () { if (S.edit && S.edit.id === v.id) { S.edit = null; FORM = blank(); fillForm(); } return refresh(); }).catch(fail);
      });
    }
    if (act === 'submit') return submitDay();
    if (act === 'more') { S[S.tab].max = (S[S.tab].max || 100) + 100; return paint(); }
    if (act === 'preset') { preset(b.getAttribute('data-k')); S.sum.rows = null; render(); return refresh(); }
    if (act === 'print-sum') return printSum();
    if (act === 'print-list') return printList();
    if (act === 'csv') return csv(b.getAttribute('data-t'));
    if (act === 'reopen' || act === 'admdel') {
      if (SCS.role !== 'admin' || !S.adm.open) return;
      v = find(S.adm.rows, id); if (!v) return;
      var del = act === 'admdel';
      return SCS.confirmBox(del ? T('Delete this submitted visit?', 'সাবমিট করা ভিজিটটা ডিলিট করবেন?') : T('Send back for correction?', 'সংশোধনের জন্য ফেরত দেবেন?'),
        person(v).name + ' · ' + v.project_name + ' · ' + niceDay(v.visit_date) + (del ? '' : ' — ' + T('it becomes a draft again, visible only to the visitor.', 'এটা আবার খসড়া হবে, শুধু ভিজিটর দেখবেন।')),
        del ? T('Yes, delete', 'হ্যাঁ, ডিলিট করুন') : T('Yes, send back', 'হ্যাঁ, ফেরত দিন'), del).then(function (ok) {
          if (!ok) return;
          var job = del ? q(sb.from(TB).delete().eq('id', v.id)) : q(sb.rpc('visit_reopen', { p_id: v.id })).then(function () { notify('daily-report.returned', 'Visit sent back for correction', v.project_name + ' · ' + niceDay(v.visit_date), v.user_id); });
          job.then(function () { SCS.toast(del ? T('Deleted', 'ডিলিট হয়েছে') : T('Sent back', 'ফেরত দেওয়া হয়েছে')); return refresh(); }).catch(fail);
        });
    }
  }
  function input(e) {
    var el = e.target, k = el.getAttribute && el.getAttribute('data-f');
    if (k) { FORM[k] = el.value; return; }
    var x = el.getAttribute && el.getAttribute('data-x');
    if (x === 'q') { S[S.tab].q = el.value; paint(); }
  }
  function change(e) {
    var el = e.target;
    if (el.id === 'day') return setDay(el.value);
    var x = el.getAttribute && el.getAttribute('data-x'); if (!x || x === 'q') return;
    var f = S[S.tab]; if (!f) return;
    if (x === 'who' || x === 'sort') { f[x] = el.value; return paint(); }
    if (!el.value) { el.value = f[x]; return; }
    f[x] = el.value;
    if (f.from > f.to) { if (x === 'from') f.to = f.from; else f.from = f.to; }
    if (S.tab === 'sum') f.preset = 'custom';
    f.rows = null; render(); refresh();
  }

  /* ================= চালু ================= */
  function start(me) {
    ME = me; sb = SCS.sb;
    document.addEventListener('click', click);
    document.addEventListener('input', input);
    document.addEventListener('change', change);
    render(); refresh();
  }
  SCS.bootApp(APP, [], { darkGear: true, live: [TB],onLive: function () { if (ME) refresh(); } });
  SCS.ready.then(start, function () {});
  document.addEventListener('visibilitychange', function () { if (ME && !document.hidden) refresh(); });
})();

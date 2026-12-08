/* =====================================================================
 *  SCS Apps Script Host — পেজের দিক
 *  - অ্যাপের আসল Index.html এর google.script.run -> Web Worker (runtime.js) এ আসল Code.gs
 *  - লগইন টোকেন, অ্যাপের রোল ও অ্যাডমিন পিন worker কে দেয়
 *  - অন্য কেউ ডাটা বদলালে (Supabase Realtime) অ্যাপকে সাথে সাথে রিফ্রেশ করায়
 *  - নোটিফিকেশন ইভেন্ট (নতুন অর্ডার, ছুটির আবেদন ...) ডাটাবেসে পাঠায়
 *
 *  ব্যবহার (apps/<key>/index.html এর <head> এ, অ্যাপের নিজের স্ক্রিপ্টের আগে):
 *    <script src="../../assets/config.js"></script>
 *    <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
 *    <script src="../../assets/scs-core.js"></script>
 *    <script src="../../assets/gas/host.js" data-app="chemical-order"></script>
 *    ... অ্যাপের আসল Index.html ...
 *    <script src="adapter.js"></script>
 * ===================================================================== */
(function () {
  'use strict';
  var me = document.currentScript;
  var APP = (me && me.getAttribute('data-app')) || '';
  var SERVER_ADAPTER = (me && me.getAttribute('data-server')) || '';
  var VER = ((me && me.src || '').match(/[?&]v=([^&#]+)/) || [])[1] || '';   // ক্যাশ এড়াতে build-app.ps1 এর ভার্সন
  // যে অ্যাপগুলোর ডাটা এই অ্যাপ পড়ে (যেমন Report ← Chemical Order) — ওগুলো বদলালেও লাইভ রিফ্রেশ
  var LINKED = String((me && me.getAttribute('data-linked')) || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean);
  var BASE_DIR = (me && me.src || '').replace(/host\.js.*$/, '');
  var test = /[?&]scs_test=1/.test(location.search) || (window.SCS_GAS_TEST === true);

  /* লোগো একটাই: Admin Console এ দেওয়া লোগো। অ্যাপের সার্ভার যে "logo" পাঠায় তার জায়গায় এটা বসে —
   * তাই উপরের বার, প্রিন্ট, রিপোর্ট সব জায়গায় একই লোগো (অ্যাপের ভেতরের লোগো সেটআপ আর লাগে না) */
  var LOGO_KEY = /^(logo|logourl|logo_url|logodata|logodatauri|logouri|logosrc|logolink|applogo|app_logo|companylogo|company_logo|adminlogo|admin_logo)$/i;
  function scsLogo() {
    var l = window.SCS && SCS.logo; if (!l) return '';
    try { return new URL(l, location.href).href; } catch (e) { return l; }
  }
  function scsLogoSwap(v, d) {
    if (!v || typeof v !== 'object' || d > 6) return v;
    var L = scsLogo(); if (!L) return v;
    if (Array.isArray(v)) { if (v.length <= 400) for (var i = 0; i < v.length; i++) v[i] = scsLogoSwap(v[i], d + 1); return v; }
    for (var k in v) {
      if (!Object.prototype.hasOwnProperty.call(v, k)) continue;
      if (LOGO_KEY.test(k) && (typeof v[k] === 'string')) v[k] = L;
      else if (v[k] && typeof v[k] === 'object') v[k] = scsLogoSwap(v[k], d + 1);
    }
    return v;
  }
  var worker = null, ready = false, seq = 0, pending = {}, queue = [], fatal = null;
  var mine = {};   // 'app|শিট' -> নিজের শেষ সেভের ভার্সন
  var H = window.SCS_GAS_HOST = {
    app: APP, ready: false, onReady: [], onRemoteChange: [], onEvent: {}, calls: 0,
    /** অ্যাডাপ্টার: কোন ফাংশনের পর কোন নোটিফিকেশন ইত্যাদি */
    after: {},
    serverAdapter: '',
    files: {}
  };

  function post(msg) { if (worker) worker.postMessage(msg); }
  function send(fn, args) {
    return new Promise(function (res, rej) {
      var id = ++seq;
      pending[id] = { res: res, rej: rej, fn: fn, args: args };
      var m = { type: fn === '__triggers' ? 'triggers' : 'call', id: id, fn: fn, args: args };
      if (fatal) { delete pending[id]; rej(new Error(fatal)); return; }
      if (!ready) queue.push(m); else post(m);
    });
  }
  H.call = function (fn) { return send(fn, [].slice.call(arguments, 1)); };
  /** worker এর সেটিং বদলানো (যেমন এমপ্লয়ি তালিকা নতুন করে) */
  H.setCfg = function (c) { post({ type: 'cfg', cfg: c }); };
  /** পরীক্ষার জন্য: মেমরি ডাটাবেস ও Activity Log দেখা */
  H.dump = function () { return new Promise(function (res) { var id = ++seq; pending['d' + id] = { res: res }; post({ type: 'dump', id: id }); }); };
  H.callArgs = send;

  /* ---------------- google.script.run (অ্যাপের আসল কোড এটাই ডাকে) ---------------- */
  function clone(v) { if (v === undefined || v === null || typeof v !== 'object') return v; try { return JSON.parse(JSON.stringify(v)); } catch (e) { return v; } }
  function runner(ok, fail, user) {
    return new Proxy({}, {
      get: function (_t, name) {
        if (name === 'withSuccessHandler') return function (f) { return runner(f, fail, user); };
        if (name === 'withFailureHandler') return function (f) { return runner(ok, f, user); };
        if (name === 'withUserObject') return function (u) { return runner(ok, fail, u); };
        if (typeof name !== 'string' || name === 'then') return undefined;
        return function () {
          var args = [].slice.call(arguments).map(clone);
          send(name, args).then(function (v) {
            if (ok) { try { ok(v, user); } catch (e) { console.error(e); } }
          }, function (e) {
            console.warn('[SCS ' + APP + '] ' + name + ' failed:', e.message);
            if (fail) { try { fail(e, user); } catch (x) { console.error(x); } }
          });
        };
      }
    });
  }
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  Object.defineProperty(window.google.script, 'run', { configurable: true, get: function () { return runner(null, null, undefined); } });
  window.google.script.host = { close: function () {}, setHeight: function () {}, setWidth: function () {}, editor: { focus: function () {} }, origin: location.origin };
  window.google.script.url = { getLocation: function (cb) { var p = {}; new URLSearchParams(location.search).forEach(function (v, k) { p[k] = v; }); cb({ hash: location.hash.slice(1), parameter: p, parameters: {} }); } };
  window.google.script.history = { push: function () {}, replace: function () {}, setChangeHandler: function () {} };

  /* ---------------- worker থেকে বার্তা ---------------- */
  function onMsg(ev) {
    var m = ev.data || {};
    if (m.type === 'ready') {
      ready = H.ready = true;
      queue.splice(0).forEach(post);
      H.onReady.forEach(function (f) { try { f(); } catch (e) { console.error(e); } });
      // বাকি থাকা টাইম-ট্রিগার (অটো ব্যাকআপ ইত্যাদি) — একটু পরে, ব্যাকগ্রাউন্ডে
      if (!test) setTimeout(function () { send('__triggers', []).catch(function () {}); }, 15000);
      return;
    }
    if (m.type === 'fatal') {
      fatal = m.error; console.error(m.error);
      Object.keys(pending).forEach(function (id) { pending[id].rej(new Error(fatal)); delete pending[id]; });
      if (window.SCS && SCS.notice) SCS.notice(SCS.t('App could not start', 'অ্যাপ চালু হয়নি'), SCS.esc(fatal));
      return;
    }
    if (m.type === 'committed') {
      H.lastCommit = Date.now();
      // v40: নিজের সেভের ভার্সন মনে রাখা — সেটার খবর এলে আবার রিফ্রেশ হয় না, কিন্তু অন্যের সেভ কখনো বাদ যায় না
      var ap = m.app || APP;
      Object.keys(m.versions || {}).forEach(function (n) { var k = ap + '|' + n; mine[k] = Math.max(mine[k] || 0, Number(m.versions[n]) || 0); });
      if (m.props) mine[ap + '|#props'] = -Date.now();
      return;
    }
    if (m.type === 'chunks') { if (!test) saveChunks(m.items || []); return; }
    if (m.type === 'chunksKeep') { if (!test) keepChunks(m.pre, m.keep || []); return; }
    if (m.type === 'dump') { var dp = pending['d' + m.id]; if (dp) { delete pending['d' + m.id]; dp.res(m); } return; }
    if (m.type === 'notify') { fireNotify(m); return; }
    if (m.type === 'result') {
      var p = pending[m.id]; if (!p) return; delete pending[m.id];
      H.calls++;
      if (m.ok) {
        try { m.value = scsLogoSwap(m.value, 0); } catch (e) {}
        p.res(m.value);
        var hook = H.after[p.fn];
        if (hook) setTimeout(function () { try { hook(m.value, p.args); } catch (e) { console.warn(e); } }, 0);
      } else p.rej(new Error(m.error));
    }
  }
  function fireNotify(m) {
    if (test || !window.SCS || !SCS.sb) return;
    var args = { p_app: APP, p_event: m.event, p_title: m.title, p_body: m.body || '', p_url: m.url || ('/apps/' + APP + '/'), p_target: m.target || null };
    if (m.task) args.p_task = m.task;   // কাজের নোটিফিকেশন: "পরে মনে করিয়ে দিন" + কাজ বাকি থাকলে ভদ্র রিমাইন্ডার
    SCS.sb.rpc('scs_app_notify', args).then(function (r) {
      if (r && r.error && args.p_task) { delete args.p_task; return SCS.sb.rpc('scs_app_notify', args); }   // পুরনো ডাটাবেস (v15 SQL চালানো হয়নি)
    }).then(function () { if (SCS.push && SCS.push.dispatch) SCS.push.dispatch(); });
  }
  /** অ্যাডাপ্টার পেজ থেকে নোটিফিকেশন পাঠাতে */
  H.notify = function (event, title, body, url, target, task) { fireNotify({ event: event, title: title, body: body, url: url, target: target, task: task }); };

  /* ---------------- চালু করা ---------------- */
  var TEXTS = {};
  function getText(url) {
    if (TEXTS[url]) return TEXTS[url];
    // ভার্সন নম্বরসহ ফাইল ডিভাইসে জমা থাকে (sw.js) — প্রতিবার সার্ভারে মিলিয়ে দেখতে হয় না
    var own = VER && url.indexOf('?') < 0 && !/^https?:/.test(url);
    var p = fetch(own ? url + '?v=' + VER : url, own ? {} : { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error('Could not load ' + url + ' (' + r.status + ')'); return r.text(); });
    TEXTS[url] = p; p.catch(function () { delete TEXTS[url]; });
    return p;
  }
  /* ---------------- বড় শিটের টুকরো এই ডিভাইসে জমা (IndexedDB) ----------------
   *  প্রথমবার যে টুকরো নামে সেটা এখানে থাকে; পরের বার অ্যাপ খুললে শুধু বদলানো টুকরোই নামে — তাই দ্রুত খোলে */
  var CDB = null;
  function cdb() {
    if (CDB) return CDB;
    CDB = new Promise(function (res) {
      try {
        var r = indexedDB.open('scs-chunks', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('c'); };
        r.onsuccess = function () { res(r.result); }; r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
    return CDB;
  }
  function eachKey(db, pre, fn) {
    return new Promise(function (res) {
      try {
        var tx = db.transaction('c', fn.write ? 'readwrite' : 'readonly'), rq = tx.objectStore('c').openCursor(IDBKeyRange.bound(pre, pre + '￿'));
        rq.onsuccess = function () { var c = rq.result; if (c) { fn(c); c.continue(); } else res(); };
        rq.onerror = function () { res(); };
      } catch (e) { res(); }
    });
  }
  function seedChunks() {
    return cdb().then(function (db) {
      if (!db) return [];
      var out = [];
      return Promise.all([APP].concat(LINKED).map(function (a) { return eachKey(db, a + '|', function (c) { out.push({ k: c.key, d: c.value }); }); })).then(function () { return out; });
    }).catch(function () { return []; });
  }
  function saveChunks(items) {
    cdb().then(function (db) { if (!db) return; try { var st = db.transaction('c', 'readwrite').objectStore('c'); items.forEach(function (x) { st.put(x.d, x.k); }); } catch (e) {} });
  }
  function keepChunks(pre, keep) {
    cdb().then(function (db) {
      if (!db) return; var k = {}; keep.forEach(function (h) { k[pre + h] = 1; });
      var del = function (c) { if (!k[c.key]) c.delete(); }; del.write = true;
      eachKey(db, pre, del);
    });
  }

  function start(opts) {
    var codeUrl = opts.code || 'Code.gs';
    Promise.all([getText(codeUrl), opts.serverAdapter ? getText(opts.serverAdapter) : Promise.resolve(H.serverAdapter || ''), test ? Promise.resolve([]) : seedChunks()]).then(function (r) {
      worker = new Worker(BASE_DIR + 'runtime.js' + (VER ? '?v=' + VER : ''));
      worker.onmessage = onMsg;
      worker.onerror = function (e) { fatal = 'Engine error: ' + (e.message || e); onMsg({ data: { type: 'fatal', error: fatal } }); };
      worker.postMessage({ type: 'init', cfg: opts.cfg, code: r[0], adapter: r[1], files: H.files, seed: opts.seed || null, chunks: r[2] });
    }).catch(function (e) { onMsg({ data: { type: 'fatal', error: e.message } }); });
  }
  H.start = start;
  if (!test) { getText('Code.gs').catch(function () {}); if (SERVER_ADAPTER) getText(SERVER_ADAPTER).catch(function () {}); }

  /** অ্যাপের UI স্ক্রিপ্ট — অ্যাকাউন্ট/রোল জানা হওয়ার পরে লোড (লগইন স্ক্রিন এড়াতে) */
  window.SCS_GAS_LOAD = function (src) {
    var go = function () {
      var s = document.createElement('script'); s.src = src;
      // অ্যাপের UI লোড শেষ -> adapter.js এর কাজ (window 'scs-app-loaded' ইভেন্ট)
      s.onload = function () {
        window.SCS_APP_LOADED = true; window.__scsStarted = true;
        // অ্যাপের নিজের "লোড হচ্ছে" পর্দা (যেমন #scs-boot) সরানো
        setTimeout(function () { var b = document.getElementById('scs-boot'); if (b) b.style.display = 'none'; }, 50);
        try { window.dispatchEvent(new Event('scs-app-loaded')); } catch (e) {}
      };
      document.body.appendChild(s);
    };
    if (test) { if (H.ready) go(); else H.onReady.push(go); return; }
    var wait = function () { if (window.SCS && SCS.ready) SCS.ready.then(go, function () {}); else setTimeout(wait, 30); };
    wait();
  };

  /** অ্যাপের পুরনো "পেজে ফিরে এলে রিফ্রেশ" নিয়ম দিয়ে সাথে সাথে রিফ্রেশ */
  H.nudge = function () {
    // অ্যাপের ভেতরের আলাদা ট্যাব/ফ্রেমগুলোকেও খবর দেওয়া (যেমন বিল ও মেজারমেন্টের তালিকা)
    try { if (window.BroadcastChannel) { H._bus = H._bus || new BroadcastChannel('scs-live-' + APP); H._bus.postMessage({ type: 'remote' }); } } catch (e) {}
    if (H.onRemoteChange.length) H.onRemoteChange.forEach(function (f) { try { f(); } catch (e) { console.warn(e); } });
    else document.dispatchEvent(new Event('visibilitychange'));
  };

  function profilesForEngine() {
    // এমপ্লয়ি অটো-সিঙ্ক: সক্রিয় এমপ্লয়ি প্রোফাইল (নাম, মোবাইল, ছবি, ID, পদবি)
    var base = SCS.q(SCS.sb.rpc('scs_app_employees', { p_app: APP })).catch(function () { return []; });
    if (APP !== 'leave') return base;
    // v47: Leave এ অ্যাপ্রুভার = সব Super Admin — Employee ID না থাকলেও তালিকায় যোগ (ছুটির কর্মী তালিকায় ID ছাড়া কেউ ঢোকে না)
    return Promise.all([base, SCS.q(SCS.sb.rpc('scs_leave_supers')).catch(function () { return []; })]).then(function (r) {
      var list = (r[0] || []).slice(), at = {};
      list.forEach(function (e, i) { if (e.user_id) at[e.user_id] = i; });
      (r[1] || []).forEach(function (s) {
        if (at[s.user_id] !== undefined) { list[at[s.user_id]].is_super = true; return; }
        list.push({ user_id: s.user_id, employee_id: s.employee_id || '', full_name: s.full_name, phone: '', email: '', photo_url: '', designation: '', department: '', app_role: 'admin', is_super: true, is_employee: false });
      });
      return list;
    });
  }
  // v21: এমপ্লয়ির ডাটা সরানো/মেলানোর তালিকা (চাকরি ছাড়লে পুরনো ID আর্কাইভে, পুরনো নাম/ID অ্যাকাউন্টের সাথে মার্জ)
  function rekeysForEngine() {
    return SCS.q(SCS.sb.rpc('scs_emp_rekeys', { p_app: APP })).catch(function () { return []; });
  }

  if (test) {
    // লোকাল পরীক্ষা: মেমরি ডাটাবেস, Admin রোল (পিন 2026)
    var TROLE = /[?&]scs_role=user/.test(location.search) ? 'user' : 'admin';   // ?scs_role=user = সাধারণ ইউজার হিসেবে পরীক্ষা
    window.SCS_ROLE = TROLE;
    if (window.SCS) { SCS.role = TROLE; SCS.adminPin = TROLE === 'admin' ? '2026' : null; SCS._delGuard = true; }
    window.addEventListener('DOMContentLoaded', function () {
      if (window.SCS && SCS._navWatch) setTimeout(function () { SCS._navWatch(APP); }, 500);
      start({ cfg: { app: APP, appName: APP, store: 'memory', role: TROLE, adminPin: TROLE === 'admin' ? '2026' : null, user: { id: 'test-user', email: 'tester@example.com', name: 'Test Admin' }, site: location.origin + '/', tz: 'Asia/Dhaka', employees: window.SCS_GAS_TEST_EMPLOYEES || [], empRekeys: window.SCS_GAS_TEST_REKEYS || [] }, serverAdapter: H.serverAdapterUrl || SERVER_ADAPTER, seed: window.SCS_GAS_TEST_SEED });
    });
    return;
  }

  /* SCS অ্যাকাউন্ট দিয়ে চালু (scs-core এর bootApp এর পরে) */
  function boot() {
    if (!window.SCS) { setTimeout(boot, 30); return; }
    SCS.bootApp(APP, [], H.bootOpts || {});
    SCS.ready.then(function (meInfo) {
      return Promise.all([SCS.accessToken(), profilesForEngine(), rekeysForEngine()]).then(function (r) {
        var cfg = {
          app: APP, appName: ((meInfo.apps || []).filter(function (a) { return a.key === APP; })[0] || {}).name || APP,
          store: 'supabase', url: String(SCS.config.SUPABASE_URL).replace(/\/+$/, ''), anon: SCS.config.SUPABASE_ANON_KEY,
          token: r[0], api: SCS.apiUrl ? SCS.apiUrl() : String(SCS.config.SUPABASE_URL).replace(/\/+$/, '') + '/functions/v1/scs-api',
          role: SCS.role, adminPin: SCS.adminPin, tz: (SCS.config.TIMEZONE || 'Asia/Dhaka'), lang: SCS.lang,
          site: SCS.siteUrl(), user: { id: meInfo.id, email: meInfo.email, name: meInfo.name, photo: /^data:/.test(meInfo.photo || '') ? '' : (meInfo.photo || ''), employeeId: meInfo.profile.employee_id || '' },
          employees: r[1] || [], empRekeys: r[2] || []
        };
        start({ cfg: cfg, serverAdapter: H.serverAdapterUrl || SERVER_ADAPTER });
        // টোকেন নবায়ন হলে worker কে দেওয়া
        SCS.sb.auth.onAuthStateChange(function (ev, session) { if (session && session.access_token) post({ type: 'token', token: session.access_token }); });
        setInterval(function () { SCS.accessToken().then(function (t) { post({ type: 'token', token: t }); }); }, 5 * 60 * 1000);
        // রিয়েল-টাইম: এই অ্যাপের কোনো শিট অন্য কেউ বদলালে
        SCS.live && liveWatch();
      });
    });
  }
  /* ---------------- v40: রিয়েল-টাইম ----------------
   *  (১) ডাটাবেস থেকে সাথে সাথে খবর (Realtime)
   *  (২) সংযোগ কেটে গেলেও (মোবাইল ঘুমানো, নেট বদল) প্রতি ৭ সেকেন্ডে শুধু ভার্সন নম্বর মিলিয়ে দেখা
   *  নিজের সেভ ভার্সন নম্বর দিয়ে চেনা হয় — অন্যের বদল কখনো বাদ পড়ে না */
  function liveWatch() {
    var apps = [APP].concat(LINKED), seen = {}, primed = false, timer = null, checking = false, ch = null, wait = 2000;
    function nudge() {
      clearTimeout(timer);
      timer = setTimeout(function () { if (document.hidden) { H._pendingNudge = true; return; } H.nudge(); }, 150);
    }
    function isNew(row) {
      if (!row || !row.app_key) return true;
      var k = row.app_key + '|' + row.name, v = Number(row.version) || 0;
      if (seen[k] >= v) return false;
      seen[k] = v;
      var own = mine[k];
      if (own > 0 && v <= own) return false;                      // নিজের সেভ
      if (own < 0 && Date.now() + own < 6000) { mine[k] = 0; return false; }   // নিজের সেটিং সেভ (একবারই বাদ)
      return true;
    }
    function onChange(p) {
      var row = p && p.new && p.new.app_key ? p.new : null;
      if (!row) return nudge();
      // নিজের সেভের উত্তর আসার আগে খবর এলে একটু অপেক্ষা
      setTimeout(function () { if (isNew(row)) nudge(); }, row.updated_by && SCS.me && row.updated_by === SCS.me.id ? 700 : 0);
    }
    function check() {
      if (checking || document.hidden || !navigator.onLine) return;
      checking = true;
      SCS.sb.from('gas_versions').select('app_key,name,version').in('app_key', apps).then(function (r) {
        checking = false;
        if (!r || r.error || !r.data) return;
        var hit = false;
        r.data.forEach(function (row) { if (!primed) seen[row.app_key + '|' + row.name] = Number(row.version) || 0; else if (isNew(row)) hit = true; });
        primed = true;
        if (hit) nudge();
      }, function () { checking = false; });
    }
    function subscribe() {
      try {
        ch = SCS.sb.channel('gas-' + APP + '-' + SCS.shortId());
        apps.forEach(function (a) { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: 'gas_versions', filter: 'app_key=eq.' + a }, onChange); });
        var self_ = ch;
        ch.subscribe(function (st) {
          if (st === 'SUBSCRIBED') { wait = 2000; check(); return; }
          if ((st === 'CHANNEL_ERROR' || st === 'TIMED_OUT') && ch === self_) {
            ch = null; try { SCS.sb.removeChannel(self_); } catch (e) {}
            setTimeout(subscribe, wait); wait = Math.min(wait * 2, 60000);
          }
        });
      } catch (e) {}
    }
    subscribe(); check();
    setInterval(check, 7000);
    var back = function () { if (document.hidden) return; if (H._pendingNudge) { H._pendingNudge = false; setTimeout(H.nudge, 50); } check(); };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('online', back);
    window.addEventListener('focus', check);
  }
  /* ---------------- ভিজিটর লিংক (লগইন ছাড়া শুধু দেখা) ----------------
   * ?v=<টোকেন> থাকলে: SCS লগইন লাগে না। ডাটাবেসের gas_visitor_data ফাংশন লিংক (আর পিন থাকলে পিন)
   * যাচাই করে শুধু দেখার জন্য ডাটা দেয়; ভিজিটরের কিছুই ডাটাবেসে লেখা হয় না (মেমরি স্টোর)। */
  var VISIT = (APP === 'worker-attendance' || (me && me.hasAttribute('data-visitor'))) ? String(new URLSearchParams(location.search).get('v') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 64) : '';
  function visitorRpc(pin) {
    var base = String(window.SCS_CONFIG && SCS_CONFIG.SUPABASE_URL || (window.SCS && SCS.config && SCS.config.SUPABASE_URL) || '').replace(/\/+$/, '');
    var anon = (window.SCS_CONFIG && SCS_CONFIG.SUPABASE_ANON_KEY) || (window.SCS && SCS.config && SCS.config.SUPABASE_ANON_KEY) || '';
    return fetch(base + '/rest/v1/rpc/gas_visitor_data', {
      method: 'POST', headers: { apikey: anon, Authorization: 'Bearer ' + anon, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_app: APP, p_token: VISIT, p_pin: pin || '' })
    }).then(function (r) { return r.json(); });
  }
  function visitorStart(d) {
    if (worker) { try { worker.terminate(); } catch (e) {} worker = null; }
    ready = H.ready = false;
    start({ cfg: { app: APP, appName: APP, store: 'memory', role: 'user', visitor: true, user: { id: 'visitor', email: '', name: 'Visitor' },
      site: location.href.replace(/apps\/[^/]+\/.*$/, ''), tz: 'Asia/Dhaka', employees: [] },
      serverAdapter: H.serverAdapterUrl || SERVER_ADAPTER, seed: { sheets: (d && d.sheets) || [], props: (d && d.props) || [] } });
  }
  function visitorBoot() {
    document.documentElement.classList.add('scs-visitor');
    visitorRpc('').then(function (d) {
      if (!d || d.ok === false && !d.pin) { visitorStart({ props: [] }); return; }   // লিংক বন্ধ/ভুল -> অ্যাপ নিজেই "deny" দেখায়
      visitorStart(d);
    }, function () { visitorStart({ props: [] }); });
    // পিন দিলে: আগে সার্ভারে যাচাই করে পুরো ডাটা আনা, তারপর অ্যাপের নিজের যাচাই
    var _send = send;
    send = function (fn, args) {
      if (fn !== 'visitorLogin') return _send(fn, args);
      return visitorRpc(args && args[1]).then(function (d) {
        if (!d || !d.ok) return { success: false };
        visitorStart(d);
        return _send(fn, args);
      });
    };
  }
  if (VISIT && !test) visitorBoot(); else boot();
})();

/* =====================================================================
 *  অ্যাডমিন অংশ লক: যার এই অ্যাপে Admin অনুমতি নেই, তার সামনে অ্যাডমিন পিনের ঘর খোলে না
 *  (সার্ভারেও অ্যাডমিন পিন শুধু Admin রোলে মেলে — এটা শুধু পরিষ্কার করে জানিয়ে দেয়)
 * ===================================================================== */
(function () {
  if (/[?&]scs_test=1/.test(location.search) && !/[?&]scs_role=user/.test(location.search)) return;
  var ADMIN_RX = /admin\s*(security\s*)?pin|অ্যাডমিন\s*(নিরাপত্তা\s*)?(পিন|PIN)|admin access|অ্যাডমিন অ্যাক্সেস|access admin|অ্যাডমিন প্যানেল|এডমিন পিন/i;
  var BOTH_RX = /user pin or admin|user or admin|ইউজার বা অ্যাডমিন|ইউজার পিন বা অ্যাডমিন|user\s*\/\s*admin/i;
  function isAdm() { return !!(window.SCS && SCS.role === 'admin'); }
  function T(en, bn) { return (window.SCS && SCS.lang === 'bn') ? bn : en; }
  function fixedBox(el) {
    for (var i = 0; el && el !== document.body && i < 14; i++, el = el.parentElement) {
      if (getComputedStyle(el).position === 'fixed') return el;
    }
    return null;
  }
  var lastToast = 0;
  function block(box) {
    if (box.__scsLocked) return; box.__scsLocked = 1;
    var cancel = [].filter.call(box.querySelectorAll('button,[role=button],[data-x="0"]'), function (b) {
      return /^(cancel|বাতিল|close|বন্ধ|✕|×|x|back|পেছনে)$/i.test((b.textContent || '').trim()) || b.getAttribute('data-x') === '0' || /close|cancel/i.test(b.getAttribute('data-a') || b.getAttribute('aria-label') || '');
    })[0];
    if (cancel) cancel.click();
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    setTimeout(function () { if (box.isConnected && box.offsetParent !== null) box.style.display = 'none'; }, 250);
    if (Date.now() - lastToast > 2500) {
      lastToast = Date.now();
      var msg = '🔒 ' + T('Admin permission needed. Ask the Super Admin to give you Admin access for this app.', 'অ্যাডমিন অনুমতি নেই। এই অ্যাপের Admin অনুমতির জন্য Super Admin কে বলুন।');
      if (window.SCS && SCS.toast) SCS.toast(msg); else if (window.SCS && SCS.dialog) SCS.dialog('alert', msg);
    }
  }
  function scan() {
    if (!window.SCS || !SCS.role || isAdm()) return;
    var seen = [];
    document.querySelectorAll('input[type=password],input[inputmode=numeric],button').forEach(function (el) {
      if (el.tagName === 'BUTTON' && !/^[0-9]$/.test((el.textContent || '').trim())) return;   // পিন প্যাডের সংখ্যার বাটন
      if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return;
      var box = fixedBox(el); if (!box || box.__scsLocked || seen.indexOf(box) >= 0) return;
      seen.push(box);
      var txt = box.textContent || '';
      if (ADMIN_RX.test(txt) && !BOTH_RX.test(txt)) block(box);
    });
  }
  var t = 0;
  function start() {
    try { new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; scan(); }, 60); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* =====================================================================
 *  অ্যাপের ভেতরের "লোগো সেটআপ" আর দেখায় না — লোগো আসে শুধু Admin Console থেকে (সব অ্যাপে একই)
 *  লোগো আপলোড / লিংকের ছোট ঘরটা লুকায়; সিগনেচার, প্যাড, লেটারহেড, সিল, গানের ঘর ছোঁয় না
 * ===================================================================== */
(function () {
  var LOGO = /logo|লোগো/i;
  var OTHER = /signature|সিগনেচার|স্বাক্ষর|letter\s*head|লেটারহেড|লেটার প্যাড|\bpad\b|প্যাড|seal|সিল|music|sangeet|সংগীত|গান|song|background|ব্যাকগ্রাউন্ড|backup|ব্যাকআপ|drive folder|ড্রাইভ ফোল্ডার|stamp/i;
  var TAB = /^\s*(logo setup|লোগো সেটআপ|admin logo setup|এডমিন লোগো সেটআপ|logo|লোগো)\s*$/i;
  function attrs(el) { return [el.id, el.name, el.className, el.placeholder, el.getAttribute('data-ch'), el.getAttribute('data-in'), el.getAttribute('data-act'), el.getAttribute('data-a'), el.getAttribute('aria-label'), el.title].join(' '); }
  function hideBox(el) {
    var best = null;
    for (var i = 0, p = el.parentElement; p && p !== document.body && i < 8; i++, p = p.parentElement) {
      var t = p.textContent || '';
      if (t.length > 600) break;
      if (OTHER.test(t)) break;
      // পুরো অংশ / অন্য ঘর আছে এমন বাক্স কখনো লুকানো হয় না (লোগোর নিজের ছোট ঘরটুকুই)
      if (/^(SECTION|MAIN|FORM)$/.test(p.tagName) || p.querySelector('textarea,select,input[type=password],input[type=email],input[type=number]')) break;
      if (LOGO.test(t)) best = p;
    }
    if (best && !best.__scsLogoHidden) { best.__scsLogoHidden = 1; best.style.display = 'none'; }
  }
  function scan() {
    document.querySelectorAll('input').forEach(function (el) {
      if (el.__scsLogoSeen) return;
      var a = attrs(el);
      var isFile = el.type === 'file' && /image|svg|png|jpe?g|\*/i.test(el.accept || '*');
      if (!(LOGO.test(a) || (isFile && LOGO.test((el.closest('label,div') || {}).textContent || '')))) return;
      el.__scsLogoSeen = 1;
      if (OTHER.test(a)) return;
      hideBox(el);
    });
    document.querySelectorAll('button,a,[role=tab]').forEach(function (b) {
      if (b.__scsLogoTab || !TAB.test(b.textContent || '')) return;
      b.__scsLogoTab = 1; b.style.display = 'none';
    });
  }
  var t = 0;
  function start() { scan(); try { new MutationObserver(function () { if (!t) t = setTimeout(function () { t = 0; scan(); }, 120); }).observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {} }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();

/* =====================================================================
 *  v40: যে অ্যাপগুলোর নিজের কোনো রিয়েল-টাইম রিফ্রেশ ছিল না — অন্য কেউ বদলালে খোলা পাতা নিজে থেকে নতুন ডাটা দেখায়।
 *  কেউ লিখছেন বা পপআপ খোলা থাকলে অপেক্ষা করে (লেখা মোছে না)।
 * ===================================================================== */
(function () {
  var H = window.SCS_GAS_HOST; if (!H) return;
  function typing() { var a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.offsetParent); }
  var tm = null, dirty = false;
  function retry(f) { clearTimeout(tm); tm = setTimeout(f, 1500); }
  var run_ = {
    'requisition': function f() {
      if (typeof fetchServerData !== 'function' || typeof state === 'undefined' || !state.isAuthenticated) return;
      if (state.isSyncing) return retry(f);
      var sig = function () { return JSON.stringify([state.products, state.projects, state.requisitions, state.sealUrl]); };
      var before = sig();
      fetchServerData(function (ok) {
        if (ok && sig() !== before) dirty = true;
        (function draw() {
          if (!dirty || state.currentTab === 'requisition') return;   // নতুন রিকুইজিশন লেখার পাতা বদলায় না (অন্য ট্যাবে গেলে নতুন ডাটাই আসে)
          if (typing()) return retry(draw);
          dirty = false; renderCurrentTab(); if (typeof updateBadges === 'function') updateBadges();
        })();
      });
    },
    'central-store': function () { if (typeof window.__scsCsLive === 'function') window.__scsCsLive(); },
    'worker-attendance': function f() {
      if (typeof S === 'undefined' || S.screen !== 'app') return;
      if (S.loading || S.syncing || S.modal || typing()) return retry(f);
      Promise.resolve(typeof drain === 'function' ? drain() : null).then(function () { return run('getData', ctx()); }).then(function (d) {
        if (!d || d.auth) return;
        if (S.modal || typing()) return retry(f);
        var before = JSON.stringify([S.ws, S.att, S.tx]);
        S.ws = d.workers; S.att = d.attendance; S.tx = d.tx; rebuild();
        if (JSON.stringify([S.ws, S.att, S.tx]) !== before) render();
      }).catch(function () {});
    }
  }[H.app];
  if (run_) H.onRemoteChange.push(function () { run_(); });
})();
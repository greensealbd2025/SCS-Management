/* ================================================================
 *  SCS Management — shared core (loaded by every page and every app)
 *  - Supabase client, account / access checks
 *  - Language (English default, Bangla optional)
 *  - Company logo (changeable from Admin Console)
 *  - Settings menu in each app's top bar: notifications, activity log,
 *    profile, push notifications, logout
 *  - Admin PIN for app admin panels
 * ================================================================ */
(function () {
  'use strict';
  var CFG = window.SCS_CONFIG || {};
  var configured = CFG.SUPABASE_URL && CFG.SUPABASE_URL.indexOf('YOUR-PROJECT') === -1 &&
    CFG.SUPABASE_ANON_KEY && CFG.SUPABASE_ANON_KEY.indexOf('YOUR-ANON') === -1;

  var sb = null;
  if (configured && window.supabase && window.supabase.createClient) {
    sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'scs-management-auth' }
    });
  }

  var readyResolve, readyReject;
  var ready = new Promise(function (res, rej) { readyResolve = res; readyReject = rej; });
  ready.catch(function () {});

  var SCS = { config: CFG, configured: !!configured, sb: sb, me: null, app: null, role: null, ready: ready };

  /* ---------------- site base (Netlify = "/", GitHub Pages = "/repo-name/") ---------------- */
  // এই ফাইলের ঠিকানা থেকে সাইটের শুরুর ফোল্ডার বের করা — তাই যেকোনো হোস্টে, যেকোনো সাব-ফোল্ডারে চলে
  (function () {
    var src = (document.currentScript && document.currentScript.src) || '';
    var base = '/';
    try { if (src) base = new URL(src.replace(/assets\/scs-core\.js.*$/, ''), location.href).pathname; } catch (e) {}
    SCS.base = base.charAt(base.length - 1) === '/' ? base : base + '/';
  })();
  /* সব অ্যাপে তারিখ: ঘর = দিন · মাসের নাম · বছর, লেখা = 7 December 2026 (assets/scs-datepick.js) */
  (function () {
    if (window.__scsDP) return;
    var s = document.createElement('script');
    s.src = (SCS.base || '/') + 'assets/scs-datepick.js?v=202612111000';
    (document.head || document.documentElement).appendChild(s);
  })();
  /** '/admin.html' -> সাইটের base অনুযায়ী ঠিক ঠিকানা (GitHub Pages: '/repo/admin.html') */
  SCS.url = function (p) {
    p = p == null ? '/' : String(p);
    if (/^([a-z][a-z0-9+.-]*:|#|\/\/)/i.test(p)) return p;
    if (p.charAt(0) === '/') return p.indexOf(SCS.base) === 0 && SCS.base !== '/' ? p : SCS.base + p.slice(1);
    return p;
  };
  /** পুরো ঠিকানা (https://.../) — লগইন/রিসেট লিংকের জন্য */
  SCS.siteUrl = function () { return location.origin + SCS.base; };
  // HTML-এ লেখা "/..." লিংকগুলো সাব-ফোল্ডারে চললে ক্লিকের আগেই ঠিক করে দেওয়া
  if (SCS.base !== '/') {
    var fixA = function (e) {
      var a = e.target && e.target.closest && e.target.closest('a[href]');
      if (!a) return;
      var h = a.getAttribute('href');
      if (h && h.charAt(0) === '/' && h.charAt(1) !== '/' && h.indexOf(SCS.base) !== 0) a.setAttribute('href', SCS.url(h));
    };
    ['pointerdown', 'mousedown', 'focusin', 'click', 'auxclick', 'contextmenu', 'touchstart'].forEach(function (ev) { document.addEventListener(ev, fixA, true); });
  }

  function ls(k, v) {
    try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {}
    return null;
  }

  /* ---------------- language ---------------- */
  SCS.lang = ls('scs_lang') === 'bn' ? 'bn' : 'en';
  SCS.t = function (en, bn) { return SCS.lang === 'bn' && bn != null ? bn : en; };
  SCS.applyI18n = function (root) {
    root = root || document;
    document.documentElement.lang = SCS.lang;
    root.querySelectorAll('[data-i]').forEach(function (el) { var p = el.getAttribute('data-i').split('|'); el.textContent = SCS.lang === 'bn' && p[1] ? p[1] : p[0]; });
    root.querySelectorAll('[data-ih]').forEach(function (el) { var p = el.getAttribute('data-ih').split('|'); el.innerHTML = SCS.lang === 'bn' && p[1] ? p[1] : p[0]; });
    root.querySelectorAll('[data-ph]').forEach(function (el) { var p = el.getAttribute('data-ph').split('|'); el.placeholder = SCS.lang === 'bn' && p[1] ? p[1] : p[0]; });
    root.querySelectorAll('[data-tt]').forEach(function (el) { var p = el.getAttribute('data-tt').split('|'); el.title = SCS.lang === 'bn' && p[1] ? p[1] : p[0]; });
  };
  SCS.setLang = function (l) {
    SCS.lang = l === 'bn' ? 'bn' : 'en';
    ls('scs_lang', SCS.lang); ls('scs_language', SCS.lang);   // Chemical Order + Attendance-ও একই ভাষা পায়
    SCS.applyI18n();
    document.dispatchEvent(new CustomEvent('scs:lang', { detail: SCS.lang }));
  };
  var T = SCS.t;

  /* ---------------- helpers ---------------- */
  SCS.esc = function (s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  SCS.err = function (e) {
    if (!e) return 'Unknown error';
    var m = e.message || e.error_description || e.msg || String(e);
    if (/row-level security|permission denied|42501/i.test(m)) m = T('Your account does not have permission for this (Permission denied).', 'এই কাজের অনুমতি আপনার অ্যাকাউন্টে নেই (Permission denied).');
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) m = T('Cannot reach the server — check your internet connection.', 'ইন্টারনেট/সার্ভার সংযোগ পাওয়া যাচ্ছে না (Network error).');
    return m;
  };
  SCS.q = function (p) {
    return Promise.resolve(p).then(function (r) {
      if (r && r.error) throw new Error(SCS.err(r.error));
      return r ? r.data : r;
    });
  };

  var TZ = CFG.TIMEZONE || 'Asia/Dhaka';
  SCS.parts = function (d) {
    d = d instanceof Date ? d : new Date(d);
    if (isNaN(d.getTime())) return null;
    var f = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    var o = {};
    f.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    if (o.hour === '24') o.hour = '00';
    return o;
  };
  /** pattern: yyyy MM dd HH mm ss MMM (Jan) d (1) */
  SCS.fmt = function (d, pattern) {
    var p = SCS.parts(d);
    if (!p) return '';
    var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return String(pattern || 'yyyy-MM-dd HH:mm:ss').replace(/yyyy|MMM|MM|dd|HH|mm|ss|d/g, function (t) {
      switch (t) {
        case 'yyyy': return p.year; case 'MMM': return MON[Number(p.month) - 1]; case 'MM': return p.month;
        case 'dd': return p.day; case 'HH': return p.hour; case 'mm': return p.minute; case 'ss': return p.second;
        case 'd': return String(Number(p.day));
      }
      return t;
    });
  };
  SCS.ago = function (d) {
    var s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
    if (s < 60) return T('just now', 'এইমাত্র');
    if (s < 3600) return Math.floor(s / 60) + T(' min ago', ' মিনিট আগে');
    if (s < 86400) return Math.floor(s / 3600) + T(' h ago', ' ঘণ্টা আগে');
    return SCS.fmt(d, 'd MMM yyyy, HH:mm');
  };
  SCS.shortId = function () {
    var a = new Uint8Array(6); (window.crypto || window.msCrypto).getRandomValues(a);
    return Array.prototype.map.call(a, function (x) { return ('0' + x.toString(16)).slice(-2); }).join('').slice(0, 8);
  };
  SCS.loadScript = function (src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('Could not load ' + src)); };
      document.body.appendChild(s);
    });
  };

  /* ---------------- company logo ---------------- */
  SCS.DEFAULT_LOGO = SCS.url('/assets/logo.png');
  SCS.logo = ls('scsb_logo') || SCS.DEFAULT_LOGO;
  SCS.applyLogo = function (root) {
    (root || document).querySelectorAll('img[data-scs-logo]').forEach(function (img) {
      if (img.getAttribute('src') !== SCS.logo) img.src = SCS.logo;
      img.onerror = function () { img.onerror = null; img.src = SCS.DEFAULT_LOGO; };
    });
  };
  /** অ্যাপের আইকন: Admin Console থেকে আপলোড করা ছবি (লিংক) হলে <img>, না হলে ইমোজি */
  // অ্যাপের আইকন: "logo" বা ফাঁকা = কোম্পানির লোগো (Admin Console এর লোগো বদলালে সব আইকনও বদলায়)
  SCS.isIconImg = function (v) { v = String(v || '').trim(); return !v || v === 'logo' || /^(https?:|data:image\/|\/)/i.test(v); };
  SCS.iconHtml = function (a, fallback) {
    var v = String((a && a.icon) || '').trim();
    if (!v || v === 'logo') return '<img class="scs-aimg" data-scs-logo src="' + SCS.esc(SCS.logo) + '" alt="" style="width:100%;height:100%;object-fit:contain;border-radius:inherit;display:block;background:#fff" />';
    if (SCS.isIconImg(v)) return '<img class="scs-aimg" src="' + SCS.esc(v) + '" alt="" loading="lazy" style="width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block" />';
    return SCS.esc(v || fallback || '📦');
  };
  /** শুধু মোবাইল নম্বরে খোলা অ্যাকাউন্টের ভেতরের ঠিকানা (…@phone.scs.invalid) আসল ইমেইল নয় — দেখানোর সময় ফাঁকা */
  SCS.PHONE_MAIL = /@phone\.scs\.invalid$/i;
  SCS.realEmail = function (e) { e = String(e || ''); return SCS.PHONE_MAIL.test(e) ? '' : e; };

  /* ---------------- 📲 অ্যাপ ইনস্টল (PWA) — লগইনের আগে ও পরে, যেকোনো ফোন/কম্পিউটারে ----------------
   * Android Chrome / Edge / কম্পিউটার: ব্রাউজারের নিজের "Install" পর্দা খোলে
   * iPhone / iPad (Safari) আর পুরনো ফোন: ধাপে ধাপে দেখায় কোথায় চাপতে হবে */
  var INST = { ev: null, done: false };
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); INST.ev = e; document.dispatchEvent(new CustomEvent('scs:installable')); });
  window.addEventListener('appinstalled', function () { INST.ev = null; INST.done = true; });
  SCS.installed = function () { return INST.done || (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };
  SCS.canInstallNow = function () { return !!INST.ev; };
  SCS.installApp = function () {
    var T2 = function (en, bn) { return SCS.lang === 'bn' ? bn : en; };
    // হোমের ভেতরে (গান চলার সময়) খোলা অ্যাপ: ইনস্টলের পর্দা আসল পাতা থেকে খোলে
    try { if (window.top !== window && window.top.SCS && window.top.SCS.installApp) return window.top.SCS.installApp(); } catch (e) {}
    if (SCS.installed()) { SCS.dialog('alert', T2('SCS Management is already installed on this device. Open it from the home screen / app list.', 'SCS Management এই ডিভাইসে আগেই ইনস্টল করা আছে। হোম স্ক্রিন / অ্যাপের তালিকা থেকে খুলুন।')); return Promise.resolve(false); }
    if (INST.ev) {
      var ev = INST.ev; INST.ev = null;
      ev.prompt();
      return (ev.userChoice || Promise.resolve({})).then(function (c) { return c && c.outcome === 'accepted'; });
    }
    var ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var msg;
    if (ios && !/safari/i.test(ua) || (ios && /crios|fxios|edgios/i.test(ua))) {
      msg = T2('On iPhone / iPad the app is installed from Safari:\n\n1. Copy this page link.\n2. Open Safari and paste it.\n3. Tap Share (□↑) at the bottom.\n4. Tap "Add to Home Screen" → Add.', 'iPhone / iPad এ অ্যাপ Safari থেকে ইনস্টল হয়:\n\n১. এই পাতার লিংক কপি করুন।\n২. Safari খুলে লিংকটা পেস্ট করুন।\n৩. নিচে Share (□↑) চাপুন।\n৪. "Add to Home Screen" → Add চাপুন।');
    } else if (ios) {
      msg = T2('Install on iPhone / iPad:\n\n1. Tap Share (□↑) at the bottom of Safari.\n2. Scroll and tap "Add to Home Screen".\n3. Tap Add.\n\nThen open SCS from the home screen.', 'iPhone / iPad এ ইনস্টল:\n\n১. Safari র নিচে Share (□↑) চাপুন।\n২. একটু নিচে গিয়ে "Add to Home Screen" চাপুন।\n৩. Add চাপুন।\n\nতারপর হোম স্ক্রিন থেকে SCS খুলুন।');
    } else if (/android/i.test(ua)) {
      msg = T2('Install on Android:\n\n1. Tap the browser menu ( ⋮ ) at the top right.\n2. Tap "Install app" or "Add to Home screen".\n3. Tap Install / Add.\n\nIf you don\'t see it, open this page in Google Chrome and try again.', 'Android এ ইনস্টল:\n\n১. ব্রাউজারের উপরে ডানে মেনু ( ⋮ ) চাপুন।\n২. "Install app" বা "Add to Home screen" চাপুন।\n৩. Install / Add চাপুন।\n\nনা দেখালে পাতাটা Google Chrome এ খুলে আবার চেষ্টা করুন।');
    } else {
      msg = T2('Install on a computer:\n\nChrome / Edge: click the install icon (⊕ or 🖥↓) at the right end of the address bar, or menu ( ⋮ ) → "Install SCS Management".', 'কম্পিউটারে ইনস্টল:\n\nChrome / Edge: ঠিকানা লেখার ঘরের ডান পাশে ইনস্টলের চিহ্ন (⊕ বা 🖥↓) চাপুন, অথবা মেনু ( ⋮ ) → "Install SCS Management"।');
    }
    SCS.dialog('alert', msg);
    return Promise.resolve(false);
  };
  // ইনস্টলের জন্য service worker সব পাতায় আগেভাগে চালু
  if ('serviceWorker' in navigator && !/[?&]scs_test=1/.test(location.search)) {
    window.addEventListener('load', function () { try { navigator.serviceWorker.register(SCS.url('/sw.js'), { scope: SCS.base }).catch(function () {}); } catch (e) {} });
  }
  SCS.loadBranding = function () {
    if (!sb) return Promise.resolve(SCS.logo);
    return sb.from('sys_settings').select('value').eq('key', 'branding').maybeSingle().then(function (r) {
      var v = r && r.data && r.data.value || {};
      var url = v.logoUrl || SCS.DEFAULT_LOGO;
      if (url !== SCS.logo) { SCS.logo = url; ls('scsb_logo', url === SCS.DEFAULT_LOGO ? null : url); SCS.applyLogo(); document.dispatchEvent(new CustomEvent('scs:logo', { detail: url })); }
      // হোমের ব্যাকগ্রাউন্ড (Admin Console > Branding): বদলালে হোম পেজ একবার নতুন করে খোলে
      var bg = v.homeBg || 'auto', had = ls('scsb_bg') || 'auto';
      if (bg !== had) {
        ls('scsb_bg', bg === 'auto' ? null : bg);
        var saved = (ls('scsb_bg') || 'auto') === bg;   // সেভ না হলে (ব্রাউজারে স্টোরেজ বন্ধ) বারবার রিলোড নয়
        if (saved && window.SCS_BG && !window.__scsBgReloaded) { window.__scsBgReloaded = 1; setTimeout(function () { location.reload(); }, 50); }
      }
      return url;
    }, function () { return SCS.logo; });
  };

  /* ---------------- auth / account ---------------- */
  SCS.session = function () {
    if (!sb) return Promise.resolve(null);
    return sb.auth.getSession().then(function (r) { return r && r.data ? r.data.session : null; });
  };

  function auditTick(me) {
    try {
      if (!me.active || Date.now() - Number(localStorage.getItem('scs_audit_tick') || 0) < 216e5) return;
      localStorage.setItem('scs_audit_tick', Date.now());
      setTimeout(function () { sb.rpc('scs_audit_tick').then(function () {}, function () {}); }, 8000);
    } catch (e) {}
  }
  SCS.loadMe = function () {
    if (!sb) return Promise.reject(new Error('Supabase is not configured (assets/config.js)'));
    return SCS.session().then(function (session) {
      if (!session) return null;
      var uid = session.user.id;
      return Promise.all([
        SCS.q(sb.from('profiles').select('*').eq('id', uid).maybeSingle()),
        SCS.q(sb.from('app_access').select('app_key, role').eq('user_id', uid)),
        SCS.q(sb.from('apps').select('*').eq('active', true).order('sort_order'))
      ]).then(function (r) {
        var profile = r[0] || { id: uid, email: session.user.email, status: 'pending', is_super_admin: false, full_name: '', phone: '', photo_url: '' };
        var access = {};
        (r[1] || []).forEach(function (a) { access[a.app_key] = a.role; });
        var authEmail = profile.email || session.user.email || '';
        var me = {
          id: uid,
          email: SCS.realEmail(authEmail),            // শুধু মোবাইলে খোলা অ্যাকাউন্টে ফাঁকা
          authEmail: authEmail,                       // লগইনের ভেতরের ঠিকানা (পাসওয়ার্ড যাচাইয়ে লাগে)
          name: (profile.full_name || '').trim() || SCS.realEmail(authEmail) || profile.phone || '',
          photo: profile.photo_url || '',
          profile: profile,
          isSuper: !!profile.is_super_admin && profile.status === 'active',
          active: profile.status === 'active',
          complete: !!((profile.full_name || '').trim() && (profile.phone || '').trim() && profile.photo_url),
          access: access,
          apps: r[2] || [],
          session: session
        };
        SCS.me = me;
        auditTick(me);
        return me;
      });
    });
  };

  SCS.roleFor = function (me, appKey) {
    if (!me || !me.active) return null;
    if (me.isSuper) return 'admin';
    return me.access[appKey] || null;
  };

  /** হোম পেজের ভেতরে (জাতীয় সংগীত বাজার সময়) খোলা অ্যাপ হলে হোমের নিয়ন্ত্রণ, না হলে null */
  SCS.shell = function () { try { return window.top !== window && window.top.SCS_SHELL ? window.top.SCS_SHELL : null; } catch (e) { return null; } };
  // হোমের ভেতরে খোলা অ্যাপ: হোমের লিংকে ক্লিক -> অ্যাপ বন্ধ করে হোমে (হোমের ভেতরে আরেকটা হোম খোলে না)
  document.addEventListener('click', function (e) {
    var sh = SCS.shell(); if (!sh) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    var u = new URL(a.href, location.href), home = new URL(SCS.url('/'), location.href);
    if (u.origin === home.origin && (u.pathname === home.pathname || u.pathname === home.pathname + 'index.html')) { e.preventDefault(); sh.close(); }
  }, true);

  /* ---------------- 🎵 জাতীয় সংগীত — হোম পেজ ও সব অ্যাপে একই গান ----------------
   *  - হোম থেকে বাজালে অ্যাপ খুললেও থামে না (অ্যাপ হোমের ভেতরে খোলে)
   *  - অন্য পাতায় নিচে বামে ছোট 🎵 বাটন: চাপলে থামে (যেখানে ছিল মনে থাকে), আবার চাপলে সেখান থেকেই চলে
   *  - পাতা রিফ্রেশ করলেও যেখানে ছিল সেখান থেকে; ‹ চাপলে বাটনটা ভাঁজ হয়ে আরও ছোট হয় */
  SCS.music = (function () {
    var KEY = 'scs_music', FOLD = 'scs_music_fold', a = null, subs = [], mini = null;
    function ss(k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) { return null; } }
    function get() { try { return JSON.parse(ss(KEY) || 'null'); } catch (e) { return null; } }
    function src() { return SCS.url('/assets/Aamr%20sonar%20bangla%20ami%20tomay%20valobasi%20bangladesh%20er%20jatiyo%20sangit.mp3'); }
    function playing() { return !!a && !a.paused && !a.ended; }
    function live() { if (a) return playing() || (!a.ended && (a.currentTime || 0) > 0.5); var s = get(); return !!(s && s.live); }
    function save() {
      if (!a) return;
      ss(KEY, JSON.stringify({ on: playing(), t: a.currentTime || 0, at: Date.now(), live: playing() || (!a.ended && (a.currentTime || 0) > 0.5) }));
    }
    function fire() { paintMini(); subs.forEach(function (f) { try { f(); } catch (e) {} }); }
    function audio() {
      if (a) return a;
      a = new Audio(); a.preload = 'none'; a.src = src();
      ['play', 'pause', 'ended'].forEach(function (ev) { a.addEventListener(ev, function () { if (ev === 'ended') { try { a.currentTime = 0; } catch (e) {} } save(); fire(); }); });
      window.addEventListener('pagehide', save);
      setInterval(function () { if (playing()) save(); }, 2000);
      return a;
    }
    function play() {
      var au = audio(), s = get();
      var go = function () { return au.play(); };
      if (!(au.currentTime > 0) && s && s.live) {
        var pos = s.on ? s.t + (Date.now() - s.at) / 1000 : s.t;
        var seek = function () { try { au.currentTime = Math.max(0, pos); } catch (e) {} };
        au.preload = 'auto';
        if (au.readyState >= 1) seek(); else au.addEventListener('loadedmetadata', seek, { once: true });
      }
      return go();
    }
    function pause() { if (a) a.pause(); save(); fire(); }
    function toggle() { if (playing()) pause(); else play().catch(function (e) { SCS.toast ? SCS.toast(SCS.err(e)) : 0; }); }
    // পাতা খুললে: আগে বাজছিল -> সেখান থেকে চালু (ব্রাউজার না দিলে প্রথম ছোঁয়ায়)
    function resume() {
      var s = get(); if (!s || !s.live) return;
      if (s.on && Date.now() - s.at < 10 * 60000) {
        play().catch(function () {
          var once = function () { document.removeEventListener('pointerdown', once, true); if (!playing()) play().catch(function () {}); };
          document.addEventListener('pointerdown', once, true);
        });
      }
      fire();
    }
    function paintMini() {
      if (!mini) return;
      var show = mini._want() && live();
      mini.classList.toggle('hidden', !show);
      var p = playing(), fold = ss(FOLD) === '1';
      mini.classList.toggle('fold', fold);
      mini.querySelector('[data-mm]').innerHTML = fold ? '🎵' : '🎵 ' + (p ? '⏸' : '▶');
      mini.querySelector('[data-mm]').title = p ? T('Pause the national anthem', 'জাতীয় সংগীত থামান') : T('Play the national anthem (continues from where it stopped)', 'জাতীয় সংগীত চালান (যেখানে থেমেছিল সেখান থেকে)');
      mini.querySelector('[data-mf]').textContent = fold ? '›' : '‹';
      mini.classList.toggle('on', p);
    }
    /** নিচে বামে ছোট বাটন; want() = কখন দেখাবে */
    function addMini(want) {
      if (mini) { mini._want = want || mini._want; paintMini(); return mini; }
      var css = document.createElement('style');
      css.textContent = '#scsMini{position:fixed;left:8px;bottom:10px;z-index:2147483001;display:flex;align-items:center;border-radius:99px;background:#e91e63;color:#fff;box-shadow:0 5px 14px rgba(233,30,99,.4);opacity:.92;font:800 10.5px/1.2 system-ui,sans-serif;overflow:hidden}' +
        '#scsMini.hidden{display:none}#scsMini.on{animation:scsPulse 2s ease-in-out infinite}#scsMini button{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:4px 7px}' +
        '#scsMini [data-mf]{padding:4px 6px 4px 2px;opacity:.75;font-size:12px}#scsMini.fold [data-mm]{padding:4px 2px 4px 7px}' +
        '@keyframes scsPulse{50%{box-shadow:0 5px 18px rgba(233,30,99,.75)}}';
      document.head.appendChild(css);
      mini = document.createElement('div'); mini.id = 'scsMini'; mini.className = 'hidden';
      mini.innerHTML = '<button type="button" data-mm></button><button type="button" data-mf title="' + T('Fold / unfold', 'ছোট / বড় করুন') + '"></button>';
      mini._want = want || function () { return true; };
      mini.querySelector('[data-mm]').onclick = toggle;
      mini.querySelector('[data-mf]').onclick = function () { ss(FOLD, ss(FOLD) === '1' ? null : '1'); paintMini(); };
      (document.body || document.documentElement).appendChild(mini);
      paintMini();
      return mini;
    }
    return { playing: playing, live: live, play: play, pause: pause, toggle: toggle, resume: resume, addMini: addMini, paint: fire, onChange: function (f) { subs.push(f); } };
  })();
  // অ্যাপ বা অন্য পাতা সরাসরি খোলা (হোমের ভেতরে নয়), আর আগে গান বাজছিল/থামানো ছিল -> নিচে বামে ছোট 🎵 বাটন
  (function () {
    var start = function () {
      if (SCS.shell() || window.SCS_HOME_MUSIC) return;   // হোমের ভেতরের অ্যাপে হোমের বাটনই কাজ করে; হোম পেজ নিজে সামলায়
      try { if (window.top !== window) return; } catch (e) { return; }
      if (!SCS.music.live()) return;
      SCS.music.addMini(); SCS.music.resume();
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else setTimeout(start, 0);
  })();
  /** শর্ত মিলে যাওয়া হেডারের বাটন সবসময় লুকানো (অ্যাপের CSS টপকেও) */
  SCS.hideMatch = function (test) {
    function run() { [].forEach.call(document.querySelectorAll('header button, header a'), function (b) { if (test(b) && b.style.getPropertyValue('display') !== 'none') b.style.setProperty('display', 'none', 'important'); }); }
    var mo = new MutationObserver(function () { clearTimeout(mo._t); mo._t = setTimeout(run, 40); });
    function start() { run(); mo.observe(document.body, { childList: true, subtree: true }); }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  };
  /** ছোট নিশ্চিতকরণ পপআপ -> Promise<boolean> */
  SCS.confirmBox = function (title, text, okLabel, danger) {
    injectCss();
    return new Promise(function (resolve) {
      var w = document.createElement('div');
      w.className = 'scs-ui scs-cfm';
      w.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><div class="ic">' + (danger ? '⚠️' : '❔') + '</div><b>' + SCS.esc(title) + '</b>' +
        (text ? '<p>' + SCS.esc(text) + '</p>' : '') +
        '<div class="bt"><button type="button" data-no>' + T('Cancel', 'বাতিল') + '</button><button type="button" data-ok class="' + (danger ? 'd' : '') + '">' + SCS.esc(okLabel || T('OK', 'ঠিক আছে')) + '</button></div></div>';
      function done(v) { w.remove(); document.removeEventListener('keydown', onKey); resolve(v); }
      function onKey(e) { if (e.key === 'Escape') done(false); }
      w.addEventListener('click', function (e) { if (e.target === w || e.target.closest('[data-no]')) done(false); else if (e.target.closest('[data-ok]')) done(true); });
      document.addEventListener('keydown', onKey);
      document.body.appendChild(w);
      setTimeout(function () { var b = w.querySelector('[data-ok]'); if (b) b.focus(); }, 30);
    });
  };
  /** লগআউট: সবসময় আগে নিশ্চিত করতে বলে (force = true দিলে সরাসরি) */
  SCS.signOut = function (force) {
    if (force !== true) {
      return SCS.confirmBox(T('Log out?', 'লগআউট করবেন?'), T('You will be signed out of SCS Management and all apps on this device.', 'এই ডিভাইসে SCS Management ও সব অ্যাপ থেকে লগআউট হয়ে যাবেন।'), T('Log out', 'লগআউট'), true)
        .then(function (ok) { if (ok) return SCS.signOut(true); });
    }
    try {
      Object.keys(localStorage).forEach(function (k) {
        if (/^scs_/.test(k) && !/lang|theme/.test(k)) localStorage.removeItem(k);
      });
    } catch (e) {}
    /* v79: কোনো ধাপ আটকে গেলে বা সার্ভার সাড়া না দিলেও লগআউট শেষ হবে — লগইনের চাবি নিজে মুছে তবেই পাতা বদলায়
     * (আগে signOut আটকালে/ব্যর্থ হলে চাবি থেকে যেত, পাতা বদলে আবার লগইন দেখাত) */
    function lim(pr, ms) { return Promise.race([Promise.resolve(pr).catch(function () {}), new Promise(function (r) { setTimeout(r, ms); })]); }
    var p = Promise.resolve();
    try { if (SCS.push && SCS.push.forget) p = SCS.push.forget(); } catch (e) {}
    var win = SCS.shell() ? window.top : window;   // হোমের ভেতরে খোলা অ্যাপ থেকে লগআউট -> পুরো পেজ
    function wipe() {
      try { Object.keys(localStorage).forEach(function (k) { if (/^(scs-management-auth|sb-)/.test(k)) localStorage.removeItem(k); }); } catch (e) {}
      try { Object.keys(sessionStorage).forEach(function (k) { if (/^(scs-management-auth|sb-)/.test(k)) sessionStorage.removeItem(k); }); } catch (e) {}
    }
    function go() { wipe(); win.location.href = SCS.url('/'); }
    return lim(p, 1500)
      .then(function () { return sb ? lim(sb.auth.signOut({ scope: 'local' }), 2500) : null; })
      .then(go, go);
  };
  SCS.backToPortal = function () { location.href = SCS.url('/'); };

  SCS.accessToken = function () {
    return SCS.session().then(function (s) { return s ? s.access_token : ''; });
  };

  /**
   * সার্ভারের কাজ (SMS/ইমেইল কোড, পুশ, কাস্টমার SMS)।
   * প্রথমে Supabase Edge Function "scs-api" (যেকোনো হোস্টে চলে); না পেলে Netlify function।
   * config.js এ API: 'supabase' | 'netlify' দিয়ে নির্দিষ্ট করা যায় (ডিফল্ট 'auto')।
   */
  var FN_MAP = { 'password-reset': 'auth', push: 'push', 'send-sms': 'sms' };
  var apiMode = CFG.API || ls('scs_api_mode') || 'auto';
  function readResp(r, where) {
    return r.text().then(function (t) {
      var j = null; try { j = JSON.parse(t); } catch (e) {}
      var msg = (j && (j.error || j.message || j.msg)) || '';
      if (!r.ok) { var e = new Error(msg || ('Server error ' + r.status)); e.status = r.status; e.where = where; e.missing = r.status === 404 && /function was not found|not found/i.test(msg || 'not found') && !/Unknown function|No account|Order not found|Employee/i.test(msg); e.jwt = r.status === 401 && /jwt|authorization header/i.test(msg); throw e; }
      return j;
    });
  }
  /** সার্ভার ফাংশনের পুরো ঠিকানা
   *  config.js এর API_FUNCTION আগে; সেটা "পাওয়া যায়নি" হলে নিজে থেকে scs-api / smooth-endpoint চেষ্টা করে,
   *  যেটা কাজ করে সেটা মনে রাখে (নতুন Supabase প্রজেক্টে config.js না বদলালেও চলে) */
  var SLUG_KEY = 'scs_api_slug|' + String(CFG.SUPABASE_URL || '');
  function slugList() {
    var a = [ls(SLUG_KEY), CFG.API_FUNCTION, 'scs-api', 'smooth-endpoint'], out = [];
    a.forEach(function (s) { s = String(s || '').replace(/^\/+|\/+$/g, ''); if (s && out.indexOf(s) < 0) out.push(s); });
    return out;
  }
  SCS.apiUrl = function (slug) {
    return String(CFG.SUPABASE_URL || '').replace(/\/+$/, '') + '/functions/v1/' + (slug || slugList()[0]);
  };
  function callSupabase(name, body, opts, tok) {
    var anon = CFG.SUPABASE_ANON_KEY || '';
    var h = { 'Content-Type': 'application/json', apikey: anon };
    if (tok) h.Authorization = 'Bearer ' + tok; else if (/^eyJ/.test(anon)) h.Authorization = 'Bearer ' + anon;
    var list = slugList(), i = 0, first = null;
    function attempt() {
      var slug = list[i];
      var url = SCS.apiUrl(slug) + '?fn=' + (FN_MAP[name] || name);
      return fetch(url, { method: opts.method || 'POST', headers: h, body: opts.method === 'GET' ? undefined : JSON.stringify(body || {}) })
        .then(function (r) { return readResp(r, 'supabase'); })
        .then(function (j) {
          if (slug !== ls(SLUG_KEY)) { ls(SLUG_KEY, slug); ls('scs_site_saved', null); }   // কাজ করা ঠিকানা মনে রাখা (ডাটাবেসেও আবার সেভ হবে)
          return j;
        }, function (e) {
          if (!first) first = e;
          if ((e.missing || !e.status) && ++i < list.length) return attempt();   // নেই / CORS -> পরের নাম
          if (e.missing) { e.message = (e.message || '') + ' — ' + T('tried: ', 'চেষ্টা করা হয়েছে: ') + list.join(', '); }
          throw e.missing ? e : (first.missing ? e : first);
        });
    }
    return attempt();
  }
  function callNetlify(name, body, opts, tok) {
    var h = { 'Content-Type': 'application/json' };
    if (tok) h.Authorization = 'Bearer ' + tok;
    return fetch(SCS.url('/.netlify/functions/' + name), { method: opts.method || 'POST', headers: h, body: opts.method === 'GET' ? undefined : JSON.stringify(body || {}) })
      .then(function (r) { return readResp(r, 'netlify'); });
  }
  SCS.callFn = function (name, body, opts) {
    opts = opts || {};
    return (opts.anon ? Promise.resolve('') : SCS.accessToken()).then(function (tok) {
      if (apiMode === 'netlify') return callNetlify(name, body, opts, tok);
      return callSupabase(name, body, opts, tok).catch(function (e) {
        var netErr = !e.status;   // ফাংশন নেই / CORS / নেটওয়ার্ক
        if (apiMode === 'supabase' || !(e.missing || e.jwt || netErr)) throw e;
        return callNetlify(name, body, opts, tok).then(function (r) { apiMode = 'netlify'; ls('scs_api_mode', 'netlify'); return r; }, function (e2) {
          if (e.jwt) throw new Error(T('Server function "scs-api": turn OFF "Verify JWT" in Supabase → Edge Functions → scs-api → Settings.', 'সার্ভার ফাংশন "scs-api": Supabase → Edge Functions → scs-api → Settings এ "Verify JWT" বন্ধ করুন।'));
          if (e.missing || netErr) throw new Error(T('Server function not found in this Supabase project. In Supabase → Edge Functions create a function named "scs-api", paste supabase/functions/scs-api/index.ts and Deploy; turn OFF "Verify JWT". (Tried: ', 'এই Supabase প্রজেক্টে সার্ভার ফাংশন পাওয়া যায়নি। Supabase → Edge Functions এ "scs-api" নামে ফাংশন বানিয়ে supabase/functions/scs-api/index.ts পেস্ট করে Deploy করুন; "Verify JWT" বন্ধ রাখুন। (চেষ্টা করা হয়েছে: ') + slugList().join(', ') + ')');
          throw e2;
        });
      });
    });
  };

  /* ---------------- storage ---------------- */
  SCS.upload = function (path, blob, contentType) {
    return SCS.q(sb.storage.from('scs-files').upload(path, blob, { upsert: true, contentType: contentType || blob.type || 'application/octet-stream' })).then(function () { return path; });
  };
  SCS.download = function (path) { return SCS.q(sb.storage.from('scs-files').download(path)); };
  SCS.removeFile = function (path) { return SCS.q(sb.storage.from('scs-files').remove([path])); };
  SCS.signedUrl = function (path, secs) {
    return SCS.q(sb.storage.from('scs-files').createSignedUrl(path, secs || 600)).then(function (d) { return d.signedUrl; });
  };
  /** পাবলিক bucket (প্রোফাইল ছবি, লোগো) -> স্থায়ী URL */
  SCS.uploadPublic = function (path, blob, contentType, cacheSec) {
    return SCS.q(sb.storage.from('scs-public').upload(path, blob, { upsert: true, cacheControl: cacheSec || '31536000', contentType: contentType || blob.type || 'application/octet-stream' })).then(function () {
      return sb.storage.from('scs-public').getPublicUrl(path).data.publicUrl;
    });
  };
  SCS.blobToDataUrl = function (blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result)); };
      r.onerror = function () { rej(r.error); };
      r.readAsDataURL(blob);
    });
  };
  SCS.dataUrlToBlob = function (dataUrl) {
    var m = String(dataUrl || '').match(/^data:([^;]+);base64,(.*)$/);
    if (!m) throw new Error('Invalid data URL');
    var bin = atob(m[2]), arr = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: m[1] });
  };
  /** ছবি ছোট করে JPEG (প্রোফাইল ছবি, ডকুমেন্ট) */
  SCS.resizeImage = function (file, max, quality) {
    max = max || 1600; quality = quality || 0.85;
    if (!/^image\/(png|jpe?g|webp|gif|bmp)$/i.test(file.type)) return Promise.resolve(file);
    return new Promise(function (res) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var s = Math.min(1, max / Math.max(img.width, img.height));
        if (s === 1 && file.size < 600 * 1024) { URL.revokeObjectURL(url); res(file); return; }
        var c = document.createElement('canvas');
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { res(b || file); }, 'image/jpeg', quality);
      };
      img.onerror = function () { URL.revokeObjectURL(url); res(file); };
      img.src = url;
    });
  };

  /* ---------------- UI styles (namespaced) ---------------- */
  var cssDone = false;
  function injectCss() {
    if (cssDone) return; cssDone = true;
    var css = document.createElement('style');
    css.id = 'scs-ui-css';
    css.textContent =
      '.scs-ui,.scs-ui *{box-sizing:border-box;font-family:"Hind Siliguri","Inter",system-ui,-apple-system,sans-serif}' +
      '.scs-gear{position:relative;display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border-radius:12px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.18);color:#fff;cursor:pointer;flex:none;padding:0;transition:background .15s,transform .1s}' +
      '.scs-gear:hover{background:rgba(255,255,255,.3)}.scs-gear:active{transform:scale(.95)}' +
      '.scs-gear.dark{border-color:#e5e7eb;background:#f3f4f6;color:#111827}.scs-gear.dark:hover{background:#e5e7eb}' +
      '.scs-gear svg{width:19px;height:19px}' +
      // অ্যাকাউন্ট বাটন: গোল প্রোফাইল ছবি
      '.scs-acc{border-radius:50%!important;padding:0!important;overflow:hidden;background:linear-gradient(135deg,#f472b6,#e91e63)!important;border:2px solid rgba(255,255,255,.85)!important;color:#fff!important;font-weight:800;font-size:14px;box-shadow:0 2px 8px rgba(0,0,0,.18)}' +
      '.scs-acc img{width:100%;height:100%;object-fit:cover;display:block;border-radius:50%}.scs-acc span{line-height:1}' +
      '.scs-acc.dark{border-color:#e5e7eb!important}' +
      // সব অ্যাপে (মোবাইলেও) অ্যাকাউন্ট বাটন পুরো গোল — চারপাশে চৌকো বাক্স নয়
      'html body .scs-ui.scs-acc[data-scs-acc]:not(#_){border-radius:50%!important;padding:0!important;outline:0!important;box-shadow:0 1px 4px rgba(0,0,0,.16)!important;aspect-ratio:1/1;flex-shrink:0!important}' +
      'html body .scs-ui.scs-acc[data-scs-acc]:not(#_) img{border-radius:50%!important;width:100%!important;height:100%!important;max-width:none!important}' +
      '@media (max-width:640px){html body .scs-ui.scs-acc[data-scs-acc]:not(#_){width:29px!important;height:29px!important;min-width:29px!important;border-width:1.5px!important}}' +
      '.scs-gear .dot{position:absolute;top:-5px;right:-5px;min-width:18px;height:18px;padding:0 5px;border-radius:99px;background:#ef4444;color:#fff;font-size:10.5px;font-weight:800;line-height:18px;text-align:center;border:2px solid #fff;display:none}' +
      '.scs-gear .dot.on{display:block}' +
      '.scs-menu{position:fixed;z-index:2147483600;width:300px;max-width:calc(100vw - 16px);background:#fff;color:#111827;border:1px solid #e5e7eb;border-radius:18px;box-shadow:0 24px 60px rgba(15,23,42,.22);padding:8px;display:none;animation:scsPop .14s ease-out}' +
      '.scs-menu.open{display:block}' +
      '@keyframes scsPop{from{opacity:0;transform:translateY(-6px) scale(.98)}to{opacity:1;transform:none}}' +
      '.scs-menu .u{display:flex;gap:10px;align-items:center;padding:8px 8px 12px;border-bottom:1px solid #f1f5f9;margin-bottom:6px}' +
      '.scs-menu .u img,.scs-menu .u .ph{width:42px;height:42px;border-radius:50%;object-fit:cover;flex:none;background:#fce7f3;color:#be185d;display:flex;align-items:center;justify-content:center;font-weight:800}' +
      '.scs-menu .u b{display:block;font-size:14px;line-height:1.2}.scs-menu .u small{display:block;font-size:11.5px;color:#6b7280;word-break:break-all}' +
      '.scs-menu .r{display:inline-block;margin-top:4px;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;padding:2px 8px;border-radius:99px;background:#fce7f3;color:#be185d}' +
      '.scs-menu .it{display:flex;align-items:center;gap:10px;width:100%;text-align:left;padding:10px;border-radius:12px;font-size:13.5px;font-weight:600;color:#111827;text-decoration:none;background:none;border:0;cursor:pointer}' +
      '.scs-menu .it:hover{background:#f3f4f6}.scs-menu .it .ic{width:22px;text-align:center;font-size:15px}' +
      '.scs-menu .it .cnt{margin-left:auto;background:#ef4444;color:#fff;border-radius:99px;font-size:11px;font-weight:800;padding:1px 7px}' +
      '.scs-menu .it .sw{margin-left:auto;font-size:11px;font-weight:700;color:#6b7280}' +
      '.scs-menu .sep{height:1px;background:#f1f5f9;margin:6px 4px}' +
      '.scs-menu .lg{display:flex;gap:4px;margin:4px 6px 2px;background:#f3f4f6;border-radius:10px;padding:3px}' +
      '.scs-menu .lg button{flex:1;border:0;background:none;border-radius:8px;padding:6px;font-size:12px;font-weight:700;color:#6b7280;cursor:pointer}' +
      '.scs-menu .lg button.on{background:#fff;color:#e91e63;box-shadow:0 1px 3px rgba(0,0,0,.1)}' +
      '.scs-sheet{position:fixed;inset:0;z-index:2147483601;background:rgba(15,23,42,.55);backdrop-filter:blur(2px);display:flex;justify-content:flex-end}' +
      '.scs-sheet .pn{width:min(980px,100%);height:100%;background:#f5f5f7;display:flex;flex-direction:column;animation:scsSlide .18s ease-out;box-shadow:-20px 0 60px rgba(0,0,0,.2)}' +
      '.scs-sheet.narrow .pn{width:min(440px,100%)}' +
      '@keyframes scsSlide{from{transform:translateX(30px);opacity:.6}to{transform:none;opacity:1}}' +
      '.scs-sheet .hd{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#fff;border-bottom:1px solid #e5e7eb;color:#111827}' +
      '.scs-sheet .hd b{flex:1;font-size:16px}' +
      '.scs-sheet .hd button{border:0;background:#f3f4f6;border-radius:10px;padding:7px 11px;font-weight:700;font-size:12.5px;cursor:pointer;color:#111827}' +
      '.scs-sheet .bd{flex:1;overflow:auto}.scs-sheet iframe{width:100%;height:100%;border:0;display:block}' +
      '.scs-nt{display:flex;gap:10px;padding:12px 14px;border-bottom:1px solid #e5e7eb;background:#fff;color:#111827;text-decoration:none;cursor:pointer}' +
      '.scs-nt.new{background:#fff5f9}.scs-nt .b{width:8px;height:8px;border-radius:50%;background:#e91e63;margin-top:7px;flex:none;visibility:hidden}.scs-nt.new .b{visibility:visible}' +
      '.scs-nt h4{margin:0;font-size:14px}.scs-nt p{margin:2px 0 0;font-size:12.5px;color:#4b5563}.scs-nt small{font-size:11px;color:#9ca3af}' +
      '.scs-nt.task{cursor:default}.scs-nact{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}' +
      '.scs-nact a,.scs-nact button{border:0;border-radius:10px;padding:7px 11px;font-size:12px;font-weight:700;cursor:pointer;text-decoration:none;background:#f3f4f6;color:#111827;font-family:inherit}' +
      '.scs-nact a.o{background:#e91e63;color:#fff}' +
      '.scs-empty{padding:50px 16px;text-align:center;color:#6b7280;font-size:14px}' +
      '.scs-tip{margin:12px;padding:12px;border-radius:12px;background:#eff6ff;color:#1d4ed8;font-size:12.5px;line-height:1.55}' +
      '.scs-toast{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:2147483602;background:#111827;color:#fff;padding:11px 16px;border-radius:14px;font-size:13px;font-weight:600;box-shadow:0 14px 40px rgba(0,0,0,.3);max-width:92vw;cursor:pointer;animation:scsPop .16s ease-out}' +
      '.scs-pin{position:fixed;inset:0;z-index:2147483603;background:rgba(15,23,42,.6);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px}' +
      '.scs-pin .bx{width:100%;max-width:320px;background:#fff;color:#111827;border-radius:22px;padding:22px;text-align:center;box-shadow:0 30px 70px rgba(0,0,0,.3)}' +
      '.scs-pin h3{margin:6px 0 4px;font-size:17px}.scs-pin p{margin:0 0 14px;font-size:12.5px;color:#6b7280}' +
      '.scs-pin input{width:100%;text-align:center;font-size:24px;letter-spacing:10px;padding:10px;border:1px solid #e5e7eb;border-radius:14px;outline:none}' +
      '.scs-pin input:focus{border-color:#e91e63;box-shadow:0 0 0 3px rgba(233,30,99,.15)}' +
      '.scs-pin .er{color:#dc2626;font-size:12.5px;min-height:18px;margin-top:6px}' +
      '.scs-pin .bt{display:flex;gap:8px;margin-top:8px}.scs-pin .bt button{flex:1;border:0;border-radius:12px;padding:11px;font-weight:700;cursor:pointer}' +
      '.scs-pin .bt .c{background:#f3f4f6;color:#111827}.scs-pin .bt .o{background:#e91e63;color:#fff}' +
      '.scs-fab{position:fixed;right:12px;top:12px;z-index:2147483000;display:flex;gap:6px}.scs-fab .scs-gear{background:#111827;border-color:#111827;box-shadow:0 8px 24px rgba(0,0,0,.25)}' +
      'a.scs-gear{text-decoration:none}' +
      'img[data-scs-logo]:not([src]),img[data-scs-logo][src=""]{visibility:hidden}' +
      '@media (max-width:480px){header .scs-gear{width:32px;height:32px;border-radius:10px}header .scs-gear svg{width:17px;height:17px}}' +
      /* অ্যাপের টপ বার: সব অ্যাপে একই রকম সরু; মোবাইলে নাম ছোট হয়ে সব বাটন এক লাইনে */
      '.scs-hdr .scs-gear{width:32px;height:32px;border-radius:10px}.scs-hdr .scs-gear svg{width:17px;height:17px}' +
      '.scs-hrow{flex-wrap:nowrap!important;min-width:0;padding-top:5px!important;padding-bottom:5px!important;min-height:0!important}' +
      '.scs-hrow>:first-child{min-width:0!important;flex:0 1 auto!important;overflow:hidden}' +
      '.scs-hslot{flex-wrap:nowrap!important;flex:0 0 auto!important;align-items:center!important;gap:5px!important;margin-left:auto}' +
      '.scs-hslot>button,.scs-hslot>a{height:32px!important;min-height:0!important;flex:none!important;box-sizing:border-box}' +
      '@media (max-width:640px){' +
        '.scs-hrow{gap:6px!important;padding-left:8px!important;padding-right:8px!important}' +
        // অ্যাপের পুরো নাম দেখা যাবে: দরকারে ছোট অক্ষরে দুই লাইনে
        '.scs-hrow>:first-child *{white-space:normal!important;text-overflow:clip!important;overflow:visible!important;word-break:normal}' +
        '.scs-hrow>:first-child em,.scs-hrow>:first-child small,.scs-hrow>:first-child i:not(:only-child){display:none!important}' +
        '.scs-hrow>:first-child img{width:22px!important;height:22px!important}' +
        '.scs-hrow>:first-child img,.scs-hrow>:first-child i,.scs-hrow>:first-child [data-scs-logo]{flex:none!important;overflow:visible!important;text-overflow:clip!important}' +
        '.scs-hrow>:first-child h1,.scs-hrow>:first-child b,.scs-hrow>:first-child span,.scs-hrow>:first-child div{font-size:12px!important;line-height:1.12!important;letter-spacing:-.1px}' +
        // মোবাইলে: অ্যাপের নাম নিজের লাইনে (পুরো চওড়া, পরিষ্কার), বাটনগুলো তার নিচের লাইনে (দরকারে আঙুলে সরানো যায়)
        // মোবাইলে উপরে শুধু: অ্যাপের পুরো নাম + হোম + ⚙ (বাকি সব বাটন ⚙ মেনুর "আরও" অংশে)
        '.scs-hrow{flex-wrap:nowrap!important;height:auto!important;max-height:none!important}' +
        '.scs-hdr,.scs-hdr>*{height:auto!important;max-height:none!important;min-height:0!important}' +
        '.scs-hrow>:first-child{padding-top:3px!important;padding-bottom:3px!important;max-width:none!important;flex:1 1 auto!important;min-width:0!important;display:flex!important;align-items:center!important;gap:6px!important}' +
        '.scs-hrow>:first-child h1,.scs-hrow>:first-child b,.scs-hrow>:first-child span,.scs-hrow>:first-child div{font-size:14px!important;font-weight:800!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;max-width:100%}' +
        '.scs-hrow>:first-child img{width:26px!important;height:26px!important}' +
        '.scs-hslot{gap:4px!important;margin-left:auto!important;flex:0 0 auto!important}' +
        '.scs-hslot>:not([data-scs-home]):not([data-scs-gear]):not([data-scs-acc]){display:none!important}' +
        // কিছু অ্যাপের নিজের মোবাইল টপবার স্টাইল (#root header …) বেশি শক্তিশালী — সেগুলোর ওপরেও যেন খাটে
        '#root header .scs-hslot>:not([data-scs-home]):not([data-scs-gear]):not([data-scs-acc]),body header .scs-hslot>:not([data-scs-home]):not([data-scs-gear]):not([data-scs-acc]){display:none!important}' +
        '#root header .scs-hslot>[data-scs-acc],#root header .scs-hslot>[data-scs-home],#root header .scs-hslot>[data-scs-gear]{height:29px!important;width:29px!important;min-width:29px!important;padding:0!important}' +
        '.scs-hflat>.scs-hrow>:not(:first-child):not([data-scs-home]):not([data-scs-gear]):not([data-scs-acc]),.scs-hflat.scs-hrow>:not(:first-child):not([data-scs-home]):not([data-scs-gear]):not([data-scs-acc]){display:none!important}' +
        '.scs-hflat.scs-hrow{gap:6px!important;align-items:center!important}.scs-hflat.scs-hrow>[data-scs-home]{margin-left:auto!important}' +
        '.scs-hflat.scs-hrow>[data-scs-acc],.scs-hflat.scs-hrow>[data-scs-home],.scs-hflat.scs-hrow>[data-scs-gear]{width:32px!important;height:32px!important;min-height:32px!important;flex:0 0 32px!important;padding:0!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;border-radius:10px!important}' +
        '.scs-hflat.scs-hrow>[data-scs-home] svg,.scs-hflat.scs-hrow>[data-scs-gear] svg{width:17px!important;height:17px!important}' +
        '.scs-hflat.scs-hrow>:first-child{flex:1 1 auto!important;min-width:0!important;overflow:hidden}' +
        '.scs-hslot>button,.scs-hslot>a,.scs-hslot .scs-gear{height:29px!important;min-width:29px!important;width:auto;padding:0 6px!important;border-radius:9px!important;font-size:11.5px!important}' +
        '.scs-hslot .scs-gear{width:29px!important;padding:0!important}' +
        '.scs-hslot svg{width:15px!important;height:15px!important}' +
        '.scs-hslot>button:has(svg)>span:not(.dot):not(:has(svg)):not(:has(img)){display:none!important}' +
        // মেনু বার ভেঙে নিচে না নেমে এক লাইনে, আঙুল দিয়ে ডানে-বামে সরানো যায়
        '.scs-swipe{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;-webkit-overflow-scrolling:touch;scrollbar-width:none;scroll-snap-type:x proximity;grid-template-columns:none!important;max-width:100%}' +
        '.scs-swipe::-webkit-scrollbar{display:none}' +
        '.scs-swipe>*{flex:0 0 auto!important;scroll-snap-align:start;white-space:nowrap}' +
      '}' +
      /* নিশ্চিতকরণ পপআপ */
      '.scs-cfm{position:fixed;inset:0;z-index:2147483600;background:rgba(15,23,42,.55);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;animation:scsFade .15s ease}' +
      '.scs-cfm .bx{width:100%;max-width:340px;background:#fff;color:#0f172a;border-radius:18px;padding:20px 18px 16px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.3);font-family:inherit}' +
      '.scs-cfm .ic{font-size:30px;line-height:1;margin-bottom:6px}.scs-cfm b{display:block;font-size:17px;margin-bottom:4px}.scs-cfm p{margin:0 0 14px;font-size:13.5px;color:#475569;line-height:1.5}' +
      '.scs-cfm .bt{display:flex;gap:8px}.scs-cfm .bt button{flex:1;height:40px;border-radius:12px;border:1px solid #e2e8f0;background:#f8fafc;color:#0f172a;font-weight:700;font-size:14px;cursor:pointer}' +
      '.scs-cfm .bt button[data-ok]{background:#e91e63;border-color:#e91e63;color:#fff}.scs-cfm .bt button.d{background:#dc2626;border-color:#dc2626}' +
      '@keyframes scsFade{from{opacity:0}to{opacity:1}}' +
      '.scs-hd-logo{width:100%;height:100%;object-fit:contain;border-radius:inherit;background:#fff;padding:2px}' +
      '@media print{.scs-gear,.scs-menu,.scs-sheet,.scs-fab,.scs-toast{display:none!important}}';
    /* v30: রিপোর্ট প্রিন্টে টেবিলের একটা সারি দুই পাতায় ভাগ হবে না, প্রতি পাতায় হেডার আসবে
       (Quotation / Workspace / বিল ডকুমেন্টে নয় — সেখানে পাতা সাজাতে টেবিল ব্যবহার হয়) */
    if (!/\/apps\/(quotation|workspace|submit-workorder)\/|\/bill(-raw)?\.html/.test(location.pathname)) {
      css.textContent += '@media print{html body table tr,html body table td,html body table th{break-inside:avoid!important;page-break-inside:avoid!important}html body table thead{display:table-header-group!important}}';
    }
    document.head.appendChild(css);
  }

  var GEAR_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>';

  function toast(text, onClick) {
    injectCss();
    var d = document.createElement('div');
    d.className = 'scs-ui scs-toast'; d.textContent = text;
    d.onclick = function () { d.remove(); if (onClick) onClick(); };
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 6000);
  }
  SCS.toast = toast;

  /* ---------------- side sheet (activity log, notifications) ---------------- */
  function sheet(title, bodyHtml, narrow, extraBtn) {
    injectCss();
    var old = document.querySelector('.scs-sheet'); if (old) old.remove();
    var d = document.createElement('div');
    d.className = 'scs-ui scs-sheet' + (narrow ? ' narrow' : '');
    d.innerHTML = '<div class="pn"><div class="hd"><b>' + title + '</b>' + (extraBtn || '') + '<button type="button" data-x>✕ ' + T('Close', 'বন্ধ') + '</button></div><div class="bd">' + bodyHtml + '</div></div>';
    d.addEventListener('click', function (e) { if (e.target === d || e.target.closest('[data-x]')) d.remove(); });
    document.body.appendChild(d);
    return d;
  }
  SCS.sheet = sheet;

  SCS.openActivity = function (appKey) {
    sheet('🕘 ' + T('Activity Log', 'অ্যাক্টিভিটি লগ'), '<iframe src="' + SCS.url('/activity.html') + '?embed=1' + (appKey ? '&app=' + encodeURIComponent(appKey) : '') + '"></iframe>', false,
      '<button type="button" onclick="window.open(\'' + SCS.url('/activity.html') + (appKey ? '?app=' + encodeURIComponent(appKey) : '') + '\',\'_blank\')">↗ ' + T('Full page', 'পুরো পেজ') + '</button>');
  };

  /* ---------------- notifications ---------------- */
  var N = SCS.notif = { list: [], unread: 0, listeners: [] };
  N.onChange = function (fn) { N.listeners.push(fn); };
  function nEmit() { N.listeners.forEach(function (f) { try { f(N.unread, N.list); } catch (e) {} }); }
  N.load = function () {
    if (!sb || !SCS.me) return Promise.resolve([]);
    return SCS.q(sb.from('notifications').select('*').eq('user_id', SCS.me.id).order('id', { ascending: false }).limit(60)).then(function (rows) {
      N.list = rows || [];
      N.unread = N.list.filter(function (n) { return !n.read_at; }).length;
      nEmit();
      return N.list;
    }).catch(function () { return []; });
  };
  N.markAllRead = function () {
    if (!N.unread) return Promise.resolve();
    var now = new Date().toISOString();
    N.list.forEach(function (n) { if (!n.read_at) n.read_at = now; });
    N.unread = 0; nEmit();
    return SCS.q(sb.from('notifications').update({ read_at: now }).eq('user_id', SCS.me.id).is('read_at', null)).catch(function () {});
  };
  N.clearAll = function () {
    N.list = []; N.unread = 0; nEmit();
    return SCS.q(sb.from('notifications').delete().eq('user_id', SCS.me.id)).catch(function () {});
  };
  N.subscribe = function () {
    if (!sb || !SCS.me || !sb.channel || N._ch) return;
    try {
      N._ch = sb.channel('scs-ntf-' + SCS.me.id).on('postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + SCS.me.id },
        function (p) {
          var n = p.new; if (!n) return;
          N.list.unshift(n); N.unread++; nEmit();
          toast('🔔 ' + n.title + (n.body ? ' — ' + n.body : ''), function () { if (n.url) location.href = n.url; });
        }).subscribe();
    } catch (e) {}
  };
  N.open = function () {
    function render() {
      var d = document.querySelector('.scs-sheet .bd'); if (!d) return;
      var tip = '';
      if (SCS.push.supported() && SCS.push.permission() !== 'granted') tip = '<div class="scs-tip">🔔 ' + T('Turn on push notifications to get alerts on this phone/computer even when the app is closed.', 'অ্যাপ বন্ধ থাকলেও এই ফোন/কম্পিউটারে নোটিফিকেশন পেতে পুশ নোটিফিকেশন চালু করুন।') + ' <a href="#" data-push-on style="font-weight:800;color:#e91e63">' + T('Turn on', 'চালু করুন') + '</a></div>';
      d.innerHTML = (SCS.push.supported() ? '<div class="scs-tip" style="display:flex;align-items:center;justify-content:space-between;gap:10px"><span>🔔 ' + T('Push notifications on this device', 'এই ডিভাইসে পুশ নোটিফিকেশন') + '</span><button type="button" data-push-toggle style="border:0;border-radius:99px;padding:6px 14px;font-weight:800;cursor:pointer;background:#e5e7eb;color:#111827">…</button></div>' : tip) + (N.list.length ? N.list.map(function (n) {
        var href = SCS.esc(SCS.url(n.url || '/'));
        if (n.task) {   // কাজের নোটিফিকেশন: এখনই খুলুন / পরে মনে করিয়ে দিন
          var opts = N.snzOpen === n.id ? '<div class="scs-nact">' + [[15, T('15 min', '১৫ মিনিট')], [60, T('1 hour', '১ ঘণ্টা')], [180, T('3 hours', '৩ ঘণ্টা')], [-1, T('Tomorrow 9 AM', 'কাল সকাল ৯টা')]].map(function (o) {
            return '<button type="button" data-snzv="' + n.id + '|' + o[0] + '">' + o[1] + '</button>';
          }).join('') + '</div>' : '';
          return '<div class="scs-nt task' + (n.read_at ? '' : ' new') + '"><span class="b"></span><div style="flex:1;min-width:0"><h4>' + SCS.esc(n.title) + '</h4>' + (n.body ? '<p>' + SCS.esc(n.body) + '</p>' : '') + '<small>' + SCS.esc(SCS.ago(n.created_at)) + '</small>' +
            '<div class="scs-nact"><a class="o" href="' + href + '">✅ ' + T('Open & approve', 'খুলে অনুমোদন করুন') + '</a><button type="button" data-snz="' + n.id + '">⏰ ' + T('Remind me later', 'পরে মনে করিয়ে দিন') + '</button></div>' + opts + '</div></div>';
        }
        return '<a class="scs-nt' + (n.read_at ? '' : ' new') + '" href="' + href + '"><span class="b"></span><div><h4>' + SCS.esc(n.title) + '</h4>' + (n.body ? '<p>' + SCS.esc(n.body) + '</p>' : '') + '<small>' + SCS.esc(SCS.ago(n.created_at)) + '</small></div></a>';
      }).join('') : '<div class="scs-empty">' + T('No notifications yet.', 'এখনো কোনো নোটিফিকেশন নেই।') + '</div>');
      var sw = d.querySelector('[data-push-toggle]');
      if (sw) SCS.push.isOn().then(function (on) { sw.setAttribute('data-on', on ? '1' : ''); sw.textContent = on ? T('ON', 'চালু') : T('OFF', 'বন্ধ'); sw.style.background = on ? '#059669' : '#e5e7eb'; sw.style.color = on ? '#fff' : '#111827'; });
    }
    var s = sheet('🔔 ' + T('Notifications', 'নোটিফিকেশন'), '', true, '<button type="button" data-clear>' + T('Clear all', 'সব মুছুন') + '</button>');
    s.addEventListener('click', function (e) {
      if (e.target.closest('[data-clear]')) { N.clearAll().then(render); }
      var pt = e.target.closest('[data-push-toggle]');
      if (pt) { pt.disabled = true; (pt.getAttribute('data-on') ? SCS.push.disable().then(function () { toast(T('Push notifications turned off', 'পুশ নোটিফিকেশন বন্ধ হয়েছে')); }) : SCS.push.enable().then(function () { toast(T('Push notifications are on for this device.', 'এই ডিভাইসে পুশ নোটিফিকেশন চালু হয়েছে।')); })).catch(function (er) { alert(SCS.err(er)); }).then(render); }
      var sz = e.target.closest('[data-snz]');
      if (sz) { var id = Number(sz.getAttribute('data-snz')); N.snzOpen = N.snzOpen === id ? null : id; render(); }
      var sv = e.target.closest('[data-snzv]');
      if (sv) {
        var pr = sv.getAttribute('data-snzv').split('|'), mins = Number(pr[1]);
        if (mins < 0) { var t9 = new Date(); t9.setDate(t9.getDate() + 1); t9.setHours(9, 0, 0, 0); mins = Math.max(5, Math.round((t9 - Date.now()) / 60000)); }
        SCS.q(sb.rpc('scs_notif_snooze', { p_id: Number(pr[0]), p_minutes: mins })).then(function () {
          N.snzOpen = null; toast('⏰ ' + T('OK — I will remind you if it is still waiting.', 'ঠিক আছে — তখনো বাকি থাকলে আবার মনে করিয়ে দেব।')); render();
        }).catch(function (er) { alert(SCS.err(er)); });
      }
      if (e.target.closest('[data-push-on]')) { e.preventDefault(); SCS.push.enable().then(function () { toast(T('Push notifications are on for this device.', 'এই ডিভাইসে পুশ নোটিফিকেশন চালু হয়েছে।')); render(); }).catch(function (er) { alert(SCS.err(er)); }); }
    });
    render();
    N.load().then(function () { render(); setTimeout(N.markAllRead, 1500); });
  };

  /* ---------------- push (service worker) ---------------- */
  var P = SCS.push = {};
  P.supported = function () { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; };
  P.permission = function () { return 'Notification' in window ? Notification.permission : 'denied'; };
  P.isIOS = function () { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); };
  P.standalone = function () { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; };
  function urlB64ToUint8(b64) {
    var pad = '='.repeat((4 - b64.length % 4) % 4), raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
    var out = new Uint8Array(raw.length); for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out;
  }
  P.register = function () {
    if (!('serviceWorker' in navigator)) return Promise.resolve(null);
    return navigator.serviceWorker.register(SCS.url('/sw.js'), { scope: SCS.base }).catch(function () { return null; });
  };
  P.current = function () {
    if (!P.supported()) return Promise.resolve(null);
    return navigator.serviceWorker.getRegistration(SCS.base).then(function (reg) { return reg ? reg.pushManager.getSubscription() : null; }).catch(function () { return null; });
  };
  P.enable = function () {
    if (!P.supported()) {
      if (P.isIOS() && !P.standalone()) return Promise.reject(new Error(T('On iPhone/iPad: open this site in Safari → Share → "Add to Home Screen", open SCS from the home screen, then turn on notifications.', 'iPhone/iPad এ: Safari তে সাইটটি খুলে Share → "Add to Home Screen" দিন, হোম স্ক্রিন থেকে SCS খুলে তারপর নোটিফিকেশন চালু করুন।')));
      return Promise.reject(new Error(T('This browser does not support push notifications.', 'এই ব্রাউজারে পুশ নোটিফিকেশন সাপোর্ট করে না।')));
    }
    return Notification.requestPermission().then(function (perm) {
      if (perm !== 'granted') throw new Error(T('Notifications are blocked. Allow notifications for this site in your browser settings.', 'নোটিফিকেশন ব্লক করা আছে। ব্রাউজার সেটিংসে এই সাইটের নোটিফিকেশন Allow করুন।'));
      return P.register();
    }).then(function () { return navigator.serviceWorker.ready; }).then(function (reg) {
      return SCS.callFn('push', null, { method: 'GET', anon: true }).then(function (k) {
        return reg.pushManager.getSubscription().then(function (old) {
          return old || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(k.publicKey) });
        });
      });
    }).then(function (sub) {
      var j = sub.toJSON();
      return SCS.q(sb.from('push_subscriptions').upsert({ user_id: SCS.me.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, user_agent: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' }));
    });
  };
  P.disable = function () {
    return P.current().then(function (sub) {
      if (!sub) return;
      var ep = sub.endpoint;
      return sub.unsubscribe().catch(function () {}).then(function () { return SCS.q(sb.from('push_subscriptions').delete().eq('endpoint', ep)).catch(function () {}); });
    });
  };
  /** লগআউটের সময়: এই ডিভাইস আর এই অ্যাকাউন্টের নোটিফিকেশন পাবে না */
  P.forget = function () { return SCS.me ? P.disable() : Promise.resolve(); };
  P.isOn = function () { return P.current().then(function (s) { return !!s && P.permission() === 'granted'; }); };
  P.test = function () { return SCS.callFn('push', { test: true }); };
  /** জমে থাকা নোটিফিকেশন পুশ করা (নতুন অর্ডার ইত্যাদির পর) */
  P.dispatch = function () { return SCS.callFn('push', { dispatch: true }).catch(function () {}); };

  /* ---------------- admin PIN ---------------- */
  SCS.adminPin = null;
  SCS.adminUnlocked = false;
  SCS.loadAdminPin = function (appKey) {
    if (!sb || SCS.role !== 'admin') return Promise.resolve(null);
    return sb.from('app_pins').select('pin').eq('app_key', appKey).maybeSingle().then(function (r) {
      SCS.adminPin = r && r.data && r.data.pin ? String(r.data.pin) : '2026';
      window.SCS_ADMIN_PIN = SCS.adminPin;
      return SCS.adminPin;
    }, function () { SCS.adminPin = '2026'; window.SCS_ADMIN_PIN = SCS.adminPin; return SCS.adminPin; });
  };
  /** অ্যাডমিন পিন সঠিক কি না (শুধু Admin রোলের জন্য) */
  /** v43: Super Admin — অ্যাডমিনে সরাসরি ঢোকে, পিন / লগইন পর্দা আসে না। অন্য অ্যাপ Admin দের পিন লাগে */
  SCS.superDirect = function () { return !!(SCS.me && SCS.me.isSuper && SCS.role === 'admin' && SCS.adminPin); };
  SCS.checkAdminPin = function (pin) {
    var ok = SCS.role === 'admin' && SCS.adminPin != null && String(pin == null ? '' : pin) === SCS.adminPin;
    if (ok) SCS.adminUnlocked = true;
    return ok;
  };
  window.SCS_CHECK_ADMIN_PIN = SCS.checkAdminPin;
  /** পিন চাওয়ার নিজস্ব পপআপ -> Promise<boolean> */
  SCS.askAdminPin = function () {
    injectCss();
    if (SCS.role !== 'admin') {
      alert(T('Admin access is required. Ask the SCS Management admin to make you an Admin of this app.', 'এই কাজের জন্য Admin অ্যাক্সেস লাগবে। SCS Management অ্যাডমিনের কাছে অনুমতি চান।'));
      return Promise.resolve(false);
    }
    if (SCS.adminUnlocked || SCS.superDirect()) return Promise.resolve(true);
    return new Promise(function (res) {
      var d = document.createElement('div');
      d.className = 'scs-ui scs-pin';
      d.innerHTML = '<div class="bx"><div style="font-size:30px">🔐</div><h3>' + T('Admin PIN', 'অ্যাডমিন পিন') + '</h3><p>' + T('Enter the admin PIN to continue.', 'চালিয়ে যেতে অ্যাডমিন পিন দিন।') + '</p>' +
        '<input type="password" inputmode="numeric" autocomplete="off" maxlength="12" /><div class="er"></div>' +
        '<div class="bt"><button type="button" class="c">' + T('Cancel', 'বাতিল') + '</button><button type="button" class="o">' + T('Unlock', 'খুলুন') + '</button></div></div>';
      document.body.appendChild(d);
      var inp = d.querySelector('input');
      function done(v) { d.remove(); res(v); }
      function go() { if (SCS.checkAdminPin(inp.value)) done(true); else { d.querySelector('.er').textContent = T('Wrong PIN', 'ভুল পিন'); inp.value = ''; inp.focus(); } }
      d.querySelector('.o').onclick = go;
      d.querySelector('.c').onclick = function () { done(false); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') go(); if (e.key === 'Escape') done(false); });
      setTimeout(function () { inp.focus(); }, 30);
    });
  };

  /* ---------------- full-screen notice ---------------- */
  function notice(title, body, buttons) {
    var d = document.createElement('div');
    d.id = 'scs-notice';
    d.setAttribute('style', 'position:fixed;inset:0;z-index:2147483646;background:#f5f5f7;display:flex;align-items:center;justify-content:center;padding:20px;font-family:"Hind Siliguri",system-ui,sans-serif');
    d.innerHTML = '<div style="max-width:440px;width:100%;background:#fff;border:1px solid #e5e7eb;border-radius:22px;padding:28px;box-shadow:0 20px 50px rgba(0,0,0,.08);text-align:center;color:#1f2937">' +
      '<img data-scs-logo alt="SCS" style="width:72px;height:72px;object-fit:contain;margin:0 auto 10px;display:block" />' +
      '<h2 style="margin:0 0 8px;font-size:19px">' + title + '</h2><p style="margin:0 0 18px;font-size:14px;color:#4b5563;line-height:1.6">' + body + '</p>' +
      (buttons || '<a href="' + SCS.url('/') + '" style="display:inline-block;background:#e91e63;color:#fff;text-decoration:none;padding:10px 18px;border-radius:12px;font-weight:700">' + T('Go to SCS Management', 'SCS Management এ যান') + '</a>') +
      '</div>';
    document.body.appendChild(d);
    SCS.applyLogo(d);
  }
  SCS.notice = notice;

  /* ---------------- settings (gear) menu ---------------- */
  /**
   * opts: { appKey, appName, role, dark (gear style for light headers) }
   * returns the gear button element
   */
  SCS.makeGear = function (opts) {
    injectCss();
    opts = opts || {};
    var me = SCS.me;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scs-ui scs-gear' + (opts.dark ? ' dark' : '');
    btn.setAttribute('data-scs-gear', '1');
    btn.title = T('Settings', 'সেটিংস');
    btn.innerHTML = GEAR_SVG + '<span class="dot"></span>';
    var menu = document.querySelector('.scs-menu');
    if (!menu) {
      menu = document.createElement('div');
      menu.className = 'scs-ui scs-menu';
      document.body.appendChild(menu);
      document.addEventListener('click', function (e) {
        if (!menu.contains(e.target) && !e.target.closest('[data-scs-gear]')) menu.classList.remove('open');
      });
      window.addEventListener('resize', function () { menu.classList.remove('open'); });
    }
    function paintDot() {
      document.querySelectorAll('[data-scs-gear] .dot').forEach(function (dot) {
        dot.textContent = N.unread > 99 ? '99+' : String(N.unread);
        dot.classList.toggle('on', N.unread > 0);
      });
    }
    N.onChange(paintDot);
    paintDot();

    function renderMenu() {
      var ph = me.photo ? '<img src="' + SCS.esc(me.photo) + '" alt="" />' : '<span class="ph">' + SCS.esc(me.name.charAt(0).toUpperCase()) + '</span>';
      var roleTxt = opts.appKey ? (opts.appName || opts.appKey) + ' · ' + (opts.role === 'admin' ? 'Admin' : 'User') : (me.isSuper ? 'Super Admin' : T('Member', 'সদস্য'));
      var h = '<div class="u">' + ph + '<div style="min-width:0"><b>' + SCS.esc(me.name) + '</b><small>' + SCS.esc(me.email) + (me.profile.employee_id ? ' · ' + SCS.esc(me.profile.employee_id) : '') + '</small><span class="r">' + SCS.esc(roleTxt) + '</span></div></div>';
      if (window.innerWidth <= 640) h += '<button type="button" class="it" data-m="notif"><span class="ic">🔔</span>' + T('Notifications', 'নোটিফিকেশন') + (N.unread ? '<span class="cnt">' + N.unread + '</span>' : '') + '</button>';
      // 📲 অ্যাপ ইনস্টল সবসময় দেখায় (ইনস্টল করা থাকলে চাপলে সেটা জানায়)
      h += '<button type="button" class="it" data-m="install"><span class="ic">📲</span>' + (SCS.installed() ? T('App installed on this device', 'এই ডিভাইসে অ্যাপ ইনস্টল করা আছে') : T('Install the app on this device', 'এই ডিভাইসে অ্যাপ ইনস্টল করুন')) + '</button>';
      if (me.active) h += '<button type="button" class="it" data-m="activity"><span class="ic">🕘</span>' + T('Activity Log', 'অ্যাক্টিভিটি লগ') + '</button>';
      if (opts.appKey && opts.role === 'admin' && opts.onAdmin) h += '<button type="button" class="it" data-m="admin"><span class="ic">🔐</span>' + T('Admin panel', 'অ্যাডমিন প্যানেল') + '</button>';
      // ব্যাকআপ · রিস্টোর · রিসেট এখানে নেই (যে কেউ ঢুকে মুছে ফেলতে না পারে) — শুধু Admin Console → Master Backup এ, অ্যাপ বাছাই করে
      // ব্যাকআপ · রিস্টোর · রিসেট এখানে নেই: প্রতিটা অ্যাপের নিজের Admin এর ভেতরে, আর সব অ্যাপ একসাথে Admin Console > Backup এ
      // অ্যাপের নিজের সেটিং/লগ বাটন (উপরে আলাদা আইকন না রেখে এই মেনুতেই)
      (SCS.gearExtras || []).forEach(function (x, i) {
        if (x.show && !x.show()) return;
        h += '<button type="button" class="it" data-m="x' + i + '"><span class="ic">' + (x.icon || '•') + '</span>' + SCS.esc(typeof x.label === 'function' ? x.label() : x.label) + '</button>';
      });
      // মোবাইলে টপবার থেকে সরানো অ্যাপের বাটন (নাইট মোড, সিঙ্ক, সার্চ…) এখানে
      menu._more = mobileMore();
      if (menu._more.length) {
        h += '<div class="sep"></div><div style="font-size:10.5px;font-weight:800;color:#94a3b8;text-transform:uppercase;letter-spacing:.5px;padding:2px 10px">' + T('More', 'আরও') + '</div>';
        menu._more.forEach(function (m, i) { h += '<button type="button" class="it" data-m="mo' + i + '"><span class="ic">' + m.icon + '</span>' + SCS.esc(m.label) + '</button>'; });
      }
      h += '<div class="sep"></div>';
      h += '<a class="it" href="' + SCS.url('/profile.html') + '"><span class="ic">👤</span>' + T('My profile', 'আমার প্রোফাইল') + '</a>';
      if (opts.appKey) h += '<a class="it" href="' + SCS.url('/') + '"><span class="ic">🏠</span>SCS Management</a>';
      if (me.isSuper) h += '<a class="it" href="' + SCS.url('/admin.html') + '"><span class="ic">🛡️</span>' + T('Admin Console', 'অ্যাডমিন কনসোল') + '</a>';
      if (opts.showLang !== false) h += '<div class="lg"><button type="button" data-lang="en" class="' + (SCS.lang === 'en' ? 'on' : '') + '">English</button><button type="button" data-lang="bn" class="' + (SCS.lang === 'bn' ? 'on' : '') + '">বাংলা</button></div>';
      h += '<div class="sep"></div><button type="button" class="it" data-m="out"><span class="ic">↩</span>' + T('Logout', 'লগআউট') + '</button>';
      menu.innerHTML = h;
      P.isOn().then(function (on) { var s = menu.querySelector('[data-pushsw]'); if (s) { s.textContent = on ? T('ON', 'চালু') : T('OFF', 'বন্ধ'); s.style.color = on ? '#059669' : '#6b7280'; } });
    }
    function place() {
      var r = btn.getBoundingClientRect();
      var w = Math.min(300, window.innerWidth - 16);
      var left = Math.min(Math.max(8, r.right - w), window.innerWidth - w - 8);
      menu.style.left = left + 'px';
      menu.style.top = Math.min(r.bottom + 8, window.innerHeight - 100) + 'px';
      menu.style.maxHeight = (window.innerHeight - r.bottom - 20) + 'px';
      menu.style.overflow = 'auto';
    }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.classList.contains('open') && menu._owner === btn) { menu.classList.remove('open'); return; }
      menu._owner = btn; menu._opts = opts; renderMenu(); place(); menu.classList.add('open');
    });
    if (!menu._wired) {
      menu._wired = true;
      menu.addEventListener('click', function (e) {
        var o = menu._opts || {};
        var lg = e.target.closest('[data-lang]');
        if (lg) {
          SCS.setLang(lg.getAttribute('data-lang'));
          if (o.onLang) o.onLang(SCS.lang); else if (o.appKey) location.reload();
          menu.classList.remove('open'); return;
        }
        var m = e.target.closest('[data-m]'); if (!m) return;
        var k = m.getAttribute('data-m');
        menu.classList.remove('open');
        if (/^x\d+$/.test(k)) { var ex = (SCS.gearExtras || [])[+k.slice(1)]; if (ex && ex.run) ex.run(); return; }
        if (/^mo\d+$/.test(k)) { var mo = (menu._more || [])[+k.slice(2)]; if (mo && mo.el) mo.el.click(); return; }
        if (k === 'notif') N.open();
        if (k === 'activity') SCS.openActivity(o.appKey || '');
        if (k === 'admin' && o.onAdmin) o.onAdmin();
        if (k === 'backup') SCS.openBackup(o.appKey || '');
        if (k === 'out') SCS.signOut();
        if (k === 'install') SCS.installApp();
        if (k === 'push') {
          P.isOn().then(function (on) {
            if (on) {
              if (confirm(T('Push notifications are ON for this device.\n\nOK = send a test notification\nCancel = keep as is', 'এই ডিভাইসে পুশ নোটিফিকেশন চালু আছে।\n\nOK = টেস্ট নোটিফিকেশন পাঠান\nCancel = যেমন আছে'))) {
                P.test().then(function (r) { toast(r && r.sent ? T('Test notification sent', 'টেস্ট নোটিফিকেশন পাঠানো হয়েছে') : T('Sent, but no device received it. Turn it off and on again.', 'পাঠানো হয়েছে, কিন্তু কোনো ডিভাইস পায়নি। বন্ধ করে আবার চালু করুন।')); }).catch(function (er) { alert(SCS.err(er)); });
              } else if (confirm(T('Turn OFF push notifications on this device?', 'এই ডিভাইসে পুশ নোটিফিকেশন বন্ধ করবেন?'))) {
                P.disable().then(function () { toast(T('Push notifications turned off', 'পুশ নোটিফিকেশন বন্ধ হয়েছে')); });
              }
            } else {
              P.enable().then(function () { toast(T('Push notifications are on for this device.', 'এই ডিভাইসে পুশ নোটিফিকেশন চালু হয়েছে।')); }).catch(function (er) { alert(SCS.err(er)); });
            }
          });
        }
      });
    }
    return btn;
  };

  /** v35: কম্পিউটারে টপ বারে সবসময় নোটিফিকেশন (মোবাইলে ⚙ এর ভেতরে) */
  SCS.makeBell = function (dark) {
    injectCss();
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'scs-ui scs-gear' + (dark ? ' dark' : ''); b.setAttribute('data-scs-bell', '1');
    b.title = T('Notifications', 'নোটিফিকেশন');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg><span class="dot"></span>';
    b.addEventListener('click', function (e) { e.stopPropagation(); N.open(); });
    var paint = function () { var d = b.querySelector('.dot'); d.textContent = N.unread > 99 ? '99+' : String(N.unread); d.classList.toggle('on', N.unread > 0); };
    N.onChange(paint); paint();
    if (!document.getElementById('scs-bell-css')) { var s = document.createElement('style'); s.id = 'scs-bell-css'; s.textContent = '@media (max-width:640px){[data-scs-bell]{display:none!important}}'; document.head.appendChild(s); }
    return b;
  };

  /** টপ বারের হোম বাটন — SCS Management হোম পেজ (অন্য অ্যাপে যাওয়ার জন্য) */
  SCS.makeHome = function (dark) {
    injectCss();
    var a = document.createElement('a');
    a.href = SCS.url('/');
    a.className = 'scs-ui scs-gear' + (dark ? ' dark' : '');
    a.setAttribute('data-scs-home', '1');
    a.title = T('SCS Management home — switch apps', 'SCS Management হোম — অন্য অ্যাপে যান');
    a.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h5v-6h4v6h5V9.5"/></svg>';
    // হোম পেজের ভেতরে খোলা থাকলে (গান বাজার সময়): হোম বাটন = অ্যাপ বন্ধ করে হোমে ফেরা (গান চলতে থাকে)
    a.addEventListener('click', function (e) { var sh = SCS.shell(); if (sh) { e.preventDefault(); sh.close(); } });
    return a;
  };

  /** টপ বারের অ্যাকাউন্ট বাটন — প্রোফাইল ছবি (না থাকলে নামের প্রথম অক্ষর); চাপলে প্রোফাইল */
  SCS.makeAccount = function (dark) {
    injectCss();
    var me = SCS.me || {}, a = document.createElement('a');
    a.href = SCS.url('/profile.html');
    a.className = 'scs-ui scs-gear scs-acc' + (dark ? ' dark' : '');
    a.setAttribute('data-scs-acc', '1');
    a.title = T('My profile', 'আমার প্রোফাইল') + (me.name ? ' — ' + me.name : '');
    a.setAttribute('aria-label', a.title);
    var paint = function () {
      var m = SCS.me || {};
      a.innerHTML = m.photo ? '<img src="' + SCS.esc(m.photo) + '" alt="" />' : '<span>' + SCS.esc(String(m.name || '?').trim().charAt(0).toUpperCase() || '?') + '</span>';
    };
    paint();
    if (!SCS.me && SCS.ready) SCS.ready.then(paint).catch(function () {});
    return a;
  };

  /** মোবাইলে টপবার থেকে লুকানো অ্যাপের বাটনগুলো (⚙ মেনুর "আরও" অংশের জন্য) */
  function mobileMore() {
    if (window.innerWidth > 640) return [];
    var out = [], seen = {};
    document.querySelectorAll('.scs-hslot > *, .scs-hflat > .scs-hrow > *, .scs-hflat.scs-hrow > *').forEach(function (el) {
      if (el.matches('[data-scs-home],[data-scs-gear],[data-scs-acc]') || (el.parentNode.classList.contains('scs-hrow') && el === el.parentNode.firstElementChild)) return;
      var cands = el.matches('button,a,[data-a],[onclick]') ? [el] : [].slice.call(el.querySelectorAll('button,a,[data-a],[onclick]'));
      cands.forEach(function (b) {
        if (b.closest('[data-scs-home],[data-scs-gear],[data-scs-acc]')) return;
        if (b.style.getPropertyValue('display') === 'none' || (el !== b && el.style.getPropertyValue('display') === 'none')) return;   // আগেই ⚙ মেনুতে নেওয়া বাটন
        var lbl = String(b.getAttribute('title') || b.getAttribute('aria-label') || b.textContent || '').replace(/\s+/g, ' ').trim();
        if (!lbl || lbl.length > 40) return;
        if (/log ?out|sign ?out|লগআউট|^EN$|^বাং|^বাংলা$|language|ভাষা/i.test(lbl)) return;   // ⚙ মেনুতে আগে থেকেই আছে
        if (seen[lbl]) return; seen[lbl] = 1;
        var icon = /dark|night|light|theme|মোড|থিম/i.test(lbl) ? '🌙' : /sync|refresh|সিঙ্ক|রিফ্রেশ/i.test(lbl) ? '🔄' : /search|সার্চ|খুঁজ/i.test(lbl) ? '🔍' : /online|অনলাইন/i.test(lbl) ? '🟢' : /print|প্রিন্ট/i.test(lbl) ? '🖨' : /edit|এডিট/i.test(lbl) ? '✎' : '•';
        out.push({ el: b, label: lbl, icon: icon });
      });
    });
    return out;
  }

  /** টপ বারের Recent activity বাটন — ক্লিক করলে অ্যাক্টিভিটি লগ খোলে */
  SCS.makeActivityBtn = function (appKey, dark) {
    injectCss();
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'scs-ui scs-gear' + (dark ? ' dark' : '');
    b.setAttribute('data-scs-activity', '1');
    b.title = T('Recent activity', 'সাম্প্রতিক অ্যাক্টিভিটি');
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4h4"/><path d="M12 7v5l3 2"/></svg>';
    b.addEventListener('click', function (e) { e.stopPropagation(); SCS.openActivity(appKey || ''); });
    return b;
  };

  /* ---------------- রিয়েল-টাইম: ডাটাবেসে কিছু বদলালে সাথে সাথে অ্যাপ আপডেট ---------------- */
  // প্রতিটা অ্যাপের কোন টেবিল দেখতে হবে (নতুন অ্যাপে bootApp(..., { live: [...] }) দিয়ে দেওয়া যায়)
  SCS.LIVE_TABLES = {
    'chemical-order': ['chem_orders', 'chem_products', 'chem_sellers', 'chem_settings'],
    'attendance': ['att_records', 'att_employees', 'att_settings'],
    'monthly-report': ['mr_month_data', 'mr_settings', 'chem_orders', 'att_monthly_summary']
  };
  /** tables বদলালে onChange (একসাথে অনেক বদলালে একবারই); অ্যাপ লুকানো থাকলে ফিরে এলে */
  SCS.live = function (tables, onChange) {
    if (!sb || !tables || !tables.length) return null;
    var t = null, pending = false;
    function fire() {
      if (document.hidden) { pending = true; return; }
      clearTimeout(t); t = setTimeout(function () { try { onChange(); } catch (e) { console.warn(e); } }, 350);
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden && pending) { pending = false; fire(); } });
    try {
      var ch = sb.channel('scs-live-' + SCS.shortId());
      tables.forEach(function (tb) { ch = ch.on('postgres_changes', { event: '*', schema: 'public', table: tb }, fire); });
      ch.subscribe();
      return ch;
    } catch (e) { return null; }
  };
  /** পুরনো অ্যাপগুলো "পেজে ফিরে এলে নতুন ডাটা আনে" — সেই সংকেত দিয়ে সাথে সাথে রিফ্রেশ করানো */
  SCS.liveNudge = function () { document.dispatchEvent(new Event('visibilitychange')); };

  /** নোটিফিকেশন চালু করা (লোড, লাইভ, পুশ ডিসপ্যাচ) */
  SCS.startNotifications = function () {
    if (!SCS.me || !SCS.me.active) return;
    N.load();
    N.subscribe();
    P.register();
    setTimeout(P.dispatch, 4000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') N.load(); });
  };

  /* ---------------- app header integration ---------------- */
  function visible(el) { return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)); }
  /* লোগো শুধু Admin Console থেকে: অ্যাপের ভেতরের সব লোগো = Admin Console এর লোগো, আর অ্যাপের নিজের "লোগো সেটআপ" লুকানো */
  var LOGO_SETUP = '#logourl,#logofile,#logobg,#logobgc,#logodata,#logoinfo,#logoprev,#logoFile,#logoPrev,#adLogo,[onclick^="saveLogo"],[onclick^="pickLogo"],[data-a="lclr"],[data-a="lprev"],[data-act="logodel"]';
  function isLogoBit(el) { return el.matches(LOGO_SETUP) || /logo/i.test((el.id || '') + ' ' + (el.name || '')); }
  function brandApp() {
    if (!document.body) return;
    // ১) সব লোগো ছবি -> Admin Console এর লোগো
    [].forEach.call(document.querySelectorAll('img:not([data-scs-logo])'), function (img) {
      if (img.closest('.scs-ui')) return;
      var k = (img.getAttribute('alt') || '') + ' ' + (img.className && img.className.baseVal == null ? img.className : '') + ' ' + (img.id || '');
      if (img.hasAttribute('data-logo') || /logo|লোগো/i.test(k)) { img.setAttribute('data-scs-logo', '1'); img.style.objectFit = 'contain'; }
    });
    [].forEach.call(document.querySelectorAll('img[data-scs-logo]'), function (img) { if (SCS.logo && img.getAttribute('src') !== SCS.logo && !img.closest('.scs-ui')) img.setAttribute('src', SCS.logo); });
    // ২) অ্যাপের নিজের লোগো সেটআপ লুকানো (যতটুকু শুধু লোগোর, ততটুকুই)
    [].forEach.call(document.querySelectorAll(LOGO_SETUP), function (el) {
      if (el.closest('[data-scs-nologo]')) return;
      var cur = el;
      while (cur.parentElement && cur.parentElement !== document.body && !/^(MAIN|FORM|SECTION)$/.test(cur.parentElement.tagName) && cur.parentElement.id !== 'root') {
        var p = cur.parentElement;
        var other = [].some.call(p.querySelectorAll('input,textarea,select,button'), function (i) { return !isLogoBit(i) && !i.closest(LOGO_SETUP) && i.type !== 'hidden'; });
        if (other) break;
        cur = p;
      }
      if (cur.style.getPropertyValue('display') !== 'none') cur.style.setProperty('display', 'none', 'important');
      cur.setAttribute('data-scs-nologo', '1');
      // ঠিক আগের শিরোনামটা শুধু লোগোর হলে সেটাও
      var prev = cur.previousElementSibling;
      if (prev && !prev.querySelector('input,textarea,select,button') && /logo|লোগো/i.test(prev.textContent) && prev.textContent.length < 80) prev.style.setProperty('display', 'none', 'important');
    });
  }
  SCS.brandApp = brandApp;
  /** অ্যাপের টপ বারে সেটিংস আইকন + লোগো বসানো (React রি-রেন্ডার হলেও আবার বসে) */
  function mountInHeader(appKey, role, opts) {
    opts = opts || {};
    var appInfo = (SCS.me.apps || []).filter(function (a) { return a.key === appKey; })[0] || { name: appKey };
    var gear = null, tries = 0, fab = null;
    function findHeader() {
      var hs = [].slice.call(document.querySelectorAll(opts.header || 'header'));
      for (var i = 0; i < hs.length; i++) if (visible(hs[i]) && !hs[i].closest('#scs-notice')) return hs[i];
      return null;
    }
    function rightSlot(h) {
      var sel = opts.slot || window.SCS_HEADER_SLOT;
      if (sel) { var s = h.querySelector(sel); if (s) return s; }
      // হেডারের ভেতরের সারি (একটাই র‍্যাপার থাকলে তার ভেতরে) -> ডান দিকের বাটনের গ্রুপ
      var row = h;
      while (row && row.children.length === 1) row = row.firstElementChild;
      if (!row || row === h && !h.children.length) return null;
      return row.lastElementChild && row.lastElementChild !== row.firstElementChild ? row.lastElementChild : row;
    }
    function swapLogo(h) {
      h.querySelectorAll('img[alt="SCS Logo"]:not([data-scs-logo])').forEach(function (img) { img.setAttribute('data-scs-logo', '1'); img.style.objectFit = 'contain'; });
      [].slice.call(h.querySelectorAll('div,span')).forEach(function (el) {
        if (el.children.length === 0 && el.textContent.trim() === 'SCS' && el.offsetWidth < 70 && !el.querySelector('img')) {
          el.innerHTML = '<img data-scs-logo alt="SCS" class="scs-hd-logo" />';
          el.style.padding = '0'; el.style.overflow = 'hidden';
        }
      });
      SCS.applyLogo(h);
    }
    function ensure() {
      var h = findHeader();
      if (!h) {
        if (++tries > 40 && !fab) {   // হেডার না পেলে ভাসমান বাটন
          fab = document.createElement('div'); fab.className = 'scs-ui scs-fab';
          gear = SCS.makeGear({ appKey: appKey, appName: appInfo.name, role: role, onAdmin: opts.onAdmin });
          fab.appendChild(SCS.makeHome(false)); fab.appendChild(gear); fab.appendChild(SCS.makeAccount(false)); document.body.appendChild(fab);
        }
        return;
      }
      swapLogo(h);
      if (h.querySelector('[data-scs-gear]')) return;
      var slot = rightSlot(h); if (!slot) return;
      if (fab) { fab.remove(); fab = null; }
      gear = SCS.makeGear({ appKey: appKey, appName: appInfo.name, role: role, dark: !!opts.darkGear, onAdmin: opts.onAdmin });
      var home = SCS.makeHome(!!opts.darkGear);
      if (/^(BUTTON|A|INPUT|SELECT|IMG|LABEL)$/.test(slot.tagName)) {
        // সমতল হেডার (ডানে আলাদা গ্রুপ নেই, যেমন Quotation/Workspace): বাটনের ভেতরে নয় —
        // ফাঁকা জায়গার (spacer) ঠিক পরে, ডানের সব বাটনের আগে: Home, Settings, তারপর বাকিগুলো
        var row = slot.parentElement, kids = [].slice.call(row.children), at = -1;
        kids.forEach(function (c, i) { if (!c.querySelector('button,a,input') && !/^(BUTTON|A)$/.test(c.tagName) && parseFloat(getComputedStyle(c).flexGrow) > 0) at = i; });
        var before = at >= 0 ? kids[at + 1] : kids.filter(function (c, i) { return i > 0 && /^(BUTTON|A)$/.test(c.tagName); })[0] || slot;
        row.insertBefore(gear, before); row.insertBefore(home, gear); row.insertBefore(SCS.makeBell(!!opts.darkGear), gear); row.appendChild(SCS.makeAccount(!!opts.darkGear));   // অ্যাকাউন্ট সবসময় একদম ডানে
        h.classList.add('scs-hdr', 'scs-hflat'); row.classList.add('scs-hrow');
      } else {
        slot.insertBefore(gear, slot.firstChild);
        slot.insertBefore(home, gear);
        slot.insertBefore(SCS.makeBell(!!opts.darkGear), gear);
        slot.appendChild(SCS.makeAccount(!!opts.darkGear));   // অ্যাকাউন্ট সবসময় একদম ডানে
        // সব অ্যাপের টপ বার একই রকম সরু, মোবাইলে এক লাইনে (CSS: .scs-hdr / .scs-hrow / .scs-hslot)
        h.classList.add('scs-hdr'); slot.classList.add('scs-hslot');
        if (slot.parentElement && slot.parentElement !== h.parentElement) slot.parentElement.classList.add('scs-hrow');
      }
      document.documentElement.classList.add('scs-has-hdr');
    }
    var HSEL = opts.header || 'header', lastH = null;
    var mo = new MutationObserver(function (ms) {
      // v40: অ্যাপ হেডার নতুন করে আঁকলে আইকনগুলো পর্দায় আসার আগেই আবার বসে (হেডার কাঁপে না)
      // v99 (দ্রুত): শুধু হেডারের সাথে সম্পর্কিত বদলে সাথে সাথে মাপা হয়; বাকি সব বদলে একটু পরে একবার
      var hit = !lastH || !lastH.isConnected;
      for (var i = 0; i < ms.length && !hit; i++) {
        var t = ms[i].target;
        if (t.nodeType === 1 && (t === document.body || lastH === t || lastH.contains(t))) { hit = true; break; }
        for (var j = 0; j < ms[i].addedNodes.length; j++) { var n = ms[i].addedNodes[j]; if (n.nodeType === 1 && (n.matches(HSEL) || n.querySelector(HSEL))) { hit = true; break; } }
      }
      /* হেডার আগের মতোই আছে আর আইকনও আছে — মাপার দরকার নেই */
      if (hit && lastH && lastH.isConnected && lastH.querySelector('[data-scs-gear]')) hit = false;
      if (hit) { var h = findHeader(); lastH = h; if (h && !h.querySelector('[data-scs-gear]')) { ensure(); brandApp(); } }
      clearTimeout(mo._t); mo._t = setTimeout(function () { ensure(); brandApp(); }, hit ? 60 : 400);
    });
    mo.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'src'] });
    brandApp();
    var okN = 0;   /* v99: হেডারে আইকন বসে গেলে কয়েকবার মিলিয়ে থামে (আগে ১৫ সেকেন্ড চলত) */
    var iv = setInterval(function () { ensure(); var h0 = findHeader(); okN = h0 && h0.querySelector('[data-scs-gear]') ? okN + 1 : 0; if (tries > 60 || okN >= 4) clearInterval(iv); }, 250);
    ensure();
  }

  /* ---------------- অ্যাপের নিজের সেটিংস বাটন -> SCS গিয়ার মেনু (শুধু সেই অ্যাপের পেজে) ---------------- */
  /** sel = অ্যাপের বাটনের CSS selector; বাটনটা লুকিয়ে গিয়ার মেনুতে একটা লাইন যোগ হয় */
  SCS.absorbButton = function (sel, icon, label) {
    sel = sel.split(',').map(function (s) { return s.trim() + ':not([data-scs-gear])'; }).join(',');   // SCS এর নিজের গিয়ার বাদ
    var st = document.createElement('style');
    st.textContent = sel + '{display:none!important}';
    (document.head || document.documentElement).appendChild(st);
    // অ্যাপের CSS (যেমন Tailwind এর লেয়ার) টপকে গেলেও লুকানো থাকে: সরাসরি এলিমেন্টে
    function hideNow() { [].forEach.call(document.querySelectorAll(sel), function (b) { if (b.style.getPropertyValue('display') !== 'none') b.style.setProperty('display', 'none', 'important'); }); }
    var hmo = new MutationObserver(function () { clearTimeout(hmo._t); hmo._t = setTimeout(hideNow, 30); });
    function startHide() { hideNow(); hmo.observe(document.body, { childList: true, subtree: true }); }
    if (document.body) startHide(); else document.addEventListener('DOMContentLoaded', startHide);
    SCS.gearExtras = SCS.gearExtras || [];
    SCS.gearExtras.push({
      icon: icon || '⚙️', label: label,
      show: function () { return !!document.querySelector(sel); },
      run: function () { var b = document.querySelector(sel); if (b) b.click(); }
    });
  };

  /** শর্ত মিলে যাওয়া বাটন (যেমন হেডারের Sync) লুকিয়ে গিয়ার মেনুতে — অ্যাপের বাটন selector না জানলেও */
  SCS.absorbMatch = function (test, icon, label) {
    function find() { return [].filter.call(document.querySelectorAll('header button, header a'), function (b) { return !b.closest('[data-scs-gear]') && !b.classList.contains('scs-gear') && test(b); }); }
    function hideNow() { find().forEach(function (b) { if (b.style.getPropertyValue('display') !== 'none') b.style.setProperty('display', 'none', 'important'); b.__scsAbs = 1; }); }
    var mo = new MutationObserver(function () { hideNow(); });   // v40: দেখা যাওয়ার আগেই লুকায়
    function start() { hideNow(); mo.observe(document.body, { childList: true, subtree: true }); }
    if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
    SCS.gearExtras = SCS.gearExtras || [];
    SCS.gearExtras.push({ icon: icon, label: label, show: function () { return find().length > 0; }, run: function () { var b = find()[0]; if (b) b.click(); } });
  };
  /* রিয়েল-টাইম থাকায় হেডারের Sync বাটন দরকার নেই -> গিয়ার মেনুতে "Refresh data" */
  function syncToGear() {
    if (syncToGear.on) return; syncToGear.on = true;
    SCS.absorbMatch(function (b) {
      var s = ((b.getAttribute('title') || '') + ' ' + (b.getAttribute('onclick') || '') + ' ' + (b.getAttribute('data-act') || '') + ' ' + (b.getAttribute('data-a') || '') + ' ' + (b.id || '') + ' ' + (b.textContent || '')).trim();
      return /(^|\W)(sync|syncnow|syncall|triggersync|hsync)|সিঙ্ক/i.test(s);
    }, '🔄', function () { return SCS.lang === 'bn' ? 'ডাটা রিফ্রেশ (সিঙ্ক)' : 'Refresh data (sync)'; });
  }

  /* ---------------- মেনু বার: মোবাইলে সোয়াইপ + রিলোডে আগের ট্যাব ---------------- */
  function navWatch(appKey) {
    var KEY = 'scs_tab_' + appKey, restored = false, t = null;
    var mobile = window.matchMedia ? window.matchMedia('(max-width: 640px)') : { matches: false };
    function items(el) { return [].slice.call(el.children).filter(function (c) { return /^(BUTTON|A)$/.test(c.tagName) && c.offsetWidth; }); }
    // পপআপ/মোডাল (fixed) বা কিপ্যাডের ভেতরের বাটন মেনু নয়
    function inOverlay(el) {
      for (var x = el; x && x !== document.body; x = x.parentElement) {
        var ps = getComputedStyle(x).position;
        if (ps === 'fixed' || x.getAttribute('role') === 'dialog' || x.getAttribute('aria-modal') === 'true') return true;
      }
      return false;
    }
    function looksLikeKeypad(k) {
      var short = k.filter(function (c) { return (c.textContent || '').trim().length <= 2; }).length;
      return short >= Math.ceil(k.length / 2);
    }
    var known = [], navMiss = 0;
    function navs() {
      // আগে পাওয়া মেনু এখনো পেজে থাকলে আবার খোঁজার দরকার নেই (দ্রুত)
      known = known.filter(function (el) { return document.body.contains(el) && items(el).length >= 3; });
      if (known.length) return known;
      /* v100 (দ্রুত): কয়েকবার খুঁজেও মেনু না পেলে (যেমন মেনু হেডারের ভিতরে) আর প্রতিবার সব বাটন ঘাঁটা হয় না */
      if (navMiss >= 6) return known;
      var hdr = document.querySelector('header.scs-hdr') || document.querySelector('header');
      var hb = hdr ? hdr.getBoundingClientRect().bottom : 0;
      var seen = [], out = [];
      [].forEach.call(document.querySelectorAll('button,a'), function (b) { var p = b.parentElement; if (p && seen.indexOf(p) < 0) seen.push(p); });
      seen.forEach(function (el) {
        if (out.length >= 2 || el.closest('header') || el.closest('.scs-ui')) return;
        var k = items(el); if (k.length < 3 || looksLikeKeypad(k)) return;
        var r = el.getBoundingClientRect();
        if (r.top < hb - 4 || r.top >= hb + 220 || el.querySelector('input,select,textarea') || inOverlay(el)) return;
        out.push(el);
      });
      known = out;
      navMiss = out.length ? 0 : navMiss + 1;
      return out;
    }
    function label(b) { return (b.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40); }
    function run() {
      var list = navs();
      list.forEach(function (el) {
        var k = items(el);
        // মোবাইলে একাধিক লাইনে ভাঙলে -> এক লাইনে সোয়াইপ
        if (mobile.matches) {
          var tops = {}; k.forEach(function (c) { tops[Math.round(c.getBoundingClientRect().top)] = 1; });
          if (Object.keys(tops).length > 1 || el.classList.contains('scs-swipe')) el.classList.add('scs-swipe');
        }
        if (!el.__scsTab) {
          el.__scsTab = true;
          el.addEventListener('click', function (e) {
            var b = e.target.closest('button,a'); if (!b || b.parentElement !== el) return;
            try { sessionStorage.setItem(KEY, label(b)); } catch (x) {}
          });
        }
      });
      // রিলোডের পর আগের ট্যাবে (অ্যাডমিন/লগআউট ট্যাব বাদ)
      if (!restored && list.length) {
        restored = true;
        var want = ''; try { want = sessionStorage.getItem(KEY) || ''; } catch (x) {}
        if (want && !/admin|অ্যাডমিন|প্রশাসক|logout|লগআউট|^all \d|export|এক্সপোর্ট/i.test(want)) {
          var b = items(list[0]).filter(function (c) { return label(c) === want; })[0];
          if (b && !b.classList.contains('active') && b.getAttribute('aria-current') !== 'page') setTimeout(function () { b.click(); }, 80);
        }
      }
    }
    if (navWatch.on) return; navWatch.on = true;
    injectCss();
    // হালকা: পেজ বদলালে সর্বোচ্চ প্রতি ৬০০ms এ একবার (টাইপ করার সময় ধীর হয় না)
    var last = 0;
    function schedule() {
      clearTimeout(t);
      var wait = Math.max(250, 600 - (Date.now() - last));
      t = setTimeout(function () { last = Date.now(); run(); }, wait);
    }
    var mo = new MutationObserver(schedule);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', schedule);
    setTimeout(run, 400);
  }

  /* ---------------- কোম্পানির লাইব্রেরি পিকার (📚): অ্যাপের সেটিংসে সিল/সিগনেচার/লোগো/প্যাড ---------------- */
  var LIB_RE = /(seal|signature|\bsign\b|\bsig\b|\bsignat|logo|letter\s*head|\bpad\b|সিল|স্বাক্ষর|সিগনেচার|লোগো|প্যাড)/i;
  function libKind(s) {
    s = String(s || '');
    if (/seal|সিল/i.test(s)) return 'seal';
    if (/sign|sig\b|স্বাক্ষর|সিগনেচার/i.test(s)) return 'signature';
    if (/logo|লোগো/i.test(s)) return 'logo';
    if (/pad|letter\s*head|প্যাড/i.test(s)) return 'pad';
    return '';
  }
  function fieldText(el) {
    var lab = el.id ? document.querySelector('label[for="' + el.id + '"]') : null;
    var s = [el.placeholder, el.getAttribute('aria-label'), el.title, el.name, el.id, el.className, lab && lab.textContent, el.closest('label') && el.closest('label').textContent].join(' ');
    var p = el.parentElement;
    for (var i = 0; i < 2 && p; i++, p = p.parentElement) { var tx = (p.textContent || '').trim(); if (tx.length < 160) s += ' ' + tx; }
    // ঘরের ঠিক আগের লেবেল/শিরোনাম (যেমন Workspace: <label>Seal image link</label><div><input></div>)
    for (var x = el, k = 0; x && k < 3; x = x.parentElement, k++) {
      var pv = x.previousElementSibling;
      if (pv && !pv.querySelector('input,select,textarea')) { var pt = (pv.textContent || '').trim(); if (pt && pt.length < 120) { s += ' ' + pt; break; } }
    }
    return s;
  }
  function setVal(el, v) {
    var d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
    if (d && d.set) d.set.call(el, v); else el.value = v;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  /* লাইব্রেরির তালিকা একবার আনা হয় (৫ মিনিট মনে রাখা) আর ছবিগুলো আগেই ব্রাউজারে লোড — বাছাই সাথে সাথে */
  var libRows = null, libAt = 0;
  SCS.libList = function (fresh) {
    if (!fresh && libRows && Date.now() - libAt < 300000) return Promise.resolve(libRows);
    return SCS.q(sb.from('brand_assets').select('*').order('kind').order('sort_order').order('created_at')).then(function (rows) {
      libRows = rows || []; libAt = Date.now();
      setTimeout(function () { libRows.forEach(function (a) { var im = new Image(); im.src = a.url; }); }, 9000);   // আগেই ক্যাশে
      return libRows;
    });
  };
  var LIB_KINDS = [['', 'All', 'সব'], ['pad', 'Pad / Letterhead', 'প্যাড / লেটারহেড'], ['seal', 'Seal', 'সিল'], ['signature', 'Signature', 'সিগনেচার'], ['logo', 'Logo', 'লোগো'], ['other', 'Other', 'অন্যান্য']];
  /* v36: ডকুমেন্টস লাইব্রেরির ছবি অ্যাপে বসানোর জন্য ছোট করা data URL (শিটের ঘরের সীমার মধ্যে) */
  SCS.assetData = function (url, maxLen) {
    maxLen = maxLen || 40000;
    return new Promise(function (ok, no) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = function () {
        try {
          var w = im.naturalWidth || 420, h = im.naturalHeight || 180, k = Math.min(1, 460 / w, 220 / h), out = '';
          for (var i = 0; i < 8; i++, k *= 0.8) {
            var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
            c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
            out = c.toDataURL('image/png'); if (out.length <= maxLen) return ok(out);
          }
          no(new Error(T('This picture is too large.', 'ছবিটা অনেক বড়।')));
        } catch (e) { no(e); }
      };
      im.onerror = function () { no(new Error(T('The picture could not be loaded.', 'ছবিটা আনা গেল না।'))); };
      im.src = url + (/^data:/.test(url) ? '' : (url.indexOf('?') < 0 ? '?' : '&') + 'cors=1');
    });
  };
  SCS.pickAsset = function (kind) {
    injectCss();
    return SCS.libList().then(function (all) {
      var rows = all.filter(function (a) { return !/pdf/i.test(a.mime || '') && !/\.pdf(\?|$)/i.test(a.url || ''); });   // ছবির ঘরে শুধু ছবি
      return new Promise(function (resolve) {
        var w = document.createElement('div'); w.className = 'scs-ui scs-cfm'; w.style.zIndex = '2147483600';
        var cur = kind && rows.some(function (a) { return a.kind === kind; }) ? kind : '';
        function list() { return rows.filter(function (a) { return !cur || a.kind === cur; }); }
        function draw() {
          var l = list();
          w.innerHTML = '<div class="bx" style="max-width:560px;text-align:left"><b>📚 ' + T('Company library', 'কোম্পানির লাইব্রেরি') + '</b>' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">' + LIB_KINDS.filter(function (k) { return !k[0] || rows.some(function (a) { return a.kind === k[0]; }); }).map(function (k) {
              return '<button type="button" data-kind="' + k[0] + '" style="border:1px solid ' + (cur === k[0] ? '#e91e63;background:#e91e63;color:#fff' : '#e2e8f0;background:#fff;color:#0f172a') + ';border-radius:999px;padding:4px 11px;font-size:12px;font-weight:700;cursor:pointer">' + T(k[1], k[2]) + '</button>';
            }).join('') + '</div>' +
            (l.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px;max-height:56vh;overflow:auto;margin:10px 0">' + l.map(function (a, i) {
              return '<button type="button" data-pick="' + i + '" style="border:1px solid #e2e8f0;border-radius:12px;background:#fff;padding:6px;cursor:pointer;text-align:center">' +
                '<img src="' + SCS.esc(a.url) + '" alt="" loading="eager" style="height:84px;width:100%;object-fit:contain;display:block"><div style="font-size:11.5px;font-weight:700;margin-top:4px;color:#0f172a">' + SCS.esc(a.title) + '</div></button>';
            }).join('') + '</div>' : '<p>' + T('The library is empty. Upload in SCS Management → Admin Console → Asset Configure.', 'লাইব্রেরি খালি। SCS Management → Admin Console → Asset Configure এ আপলোড করুন।') + '</p>') +
            '<div class="bt"><button type="button" data-no>' + T('Cancel', 'বাতিল') + '</button></div></div>';
        }
        draw();
        w.addEventListener('click', function (e) {
          var kb = e.target.closest('[data-kind]');
          if (kb) { cur = kb.getAttribute('data-kind'); draw(); return; }
          var b = e.target.closest('[data-pick]');
          if (b) { var a = list()[+b.getAttribute('data-pick')]; w.remove(); resolve(a); return; }
          if (e.target === w || e.target.closest('[data-no]')) { w.remove(); resolve(null); }
        });
        document.body.appendChild(w);
      });
    });
  };
  /* ---------------- Asset Configure: যেসব অ্যাপ ছবির কপি রাখে ----------------
   * অ্যাপ আগের মতোই ছবিটা (data URL) নিজের ডাটায় রাখে, তাই লোড হতে বাড়তি সময় লাগে না।
   * শুধু লেখা থাকে কোন কপিটা লাইব্রেরির কোন ফাইল থেকে বানানো (SCS_ASSET_LINKS)।
   * Admin Console এ Replace হলে অ্যাপ খোলার পর পেছনে একবার নতুন কপি বানিয়ে পুরনোটার জায়গায় বসে। */
  var PICKED = {};
  function fileKey(f) { return f ? f.name + '|' + f.size + '|' + f.lastModified : ''; }
  /** ফাইলটা লাইব্রেরি থেকে বাছা হলে তার লিংক, না হলে '' */
  SCS.assetOf = function (f) { return PICKED[fileKey(f)] || ''; };
  function imgHash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36) + ':' + s.length; }
  function assetPath(url) { var m = String(url || '').split('?')[0].match(/\/scs-public\/(brand\/.+)$/); return m ? decodeURIComponent(m[1]) : ''; }
  function assetVers(url) {
    var i = String(url).indexOf('/scs-public/');
    return fetch(url.slice(0, i) + '/scs-public/brand/versions.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
      if (r.ok) return r.json();
      if (r.status === 400 || r.status === 404) return {};
      throw new Error('versions ' + r.status);
    });
  }
  /** লাইব্রেরির ছবি থেকে অ্যাপের মাপে কপি। spec = { w, h, max, jpeg, clear (সিগনেচার: কাগজের রং বাদ) } */
  SCS.assetCopy = function (url, spec, ver) {
    return new Promise(function (ok, no) {
      var im = new Image(); im.crossOrigin = 'anonymous';
      im.onerror = function () { no(new Error(T('The picture could not be loaded.', 'ছবিটা আনা গেল না।'))); };
      im.onload = function () {
        try {
          var iw = im.naturalWidth || 420, ih = im.naturalHeight || 180, k = Math.min(1, 1700 / iw, 2400 / ih);
          var w = Math.max(1, Math.round(iw * k)), h = Math.max(1, Math.round(ih * k));
          var c = document.createElement('canvas'); c.width = w; c.height = h;
          var g = c.getContext('2d'); g.drawImage(im, 0, 0, w, h);
          var x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
          if (spec.clear) {
            var img = g.getImageData(0, 0, w, h), p = img.data, i, clear = 0, hist = new Array(256).fill(0);
            for (i = 0; i < p.length; i += 4) { if (p[i + 3] < 30) clear++; else hist[Math.round(0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2])]++; }
            if (clear < w * h * 0.05) {
              var need = (w * h - clear) * 0.25, sum = 0, bg = 255;
              for (i = 255; i >= 0; i--) { sum += hist[i]; if (sum >= need) { bg = i; break; } }
              if (bg > 100) for (i = 0; i < p.length; i += 4) {
                var l = 0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2], cut = bg - 40;
                if (l >= cut) p[i + 3] = 0; else if (l > cut - 30) p[i + 3] = Math.round(p[i + 3] * (cut - l) / 30);
              }
            }
            var a0 = w, b0 = h, a1 = -1, b1 = -1, ink = 0;
            for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (p[(y * w + x) * 4 + 3] > 60) { ink++; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y; }
            if (ink > 20) { g.putImageData(img, 0, 0); x0 = Math.max(0, a0 - 4); y0 = Math.max(0, b0 - 4); x1 = Math.min(w - 1, a1 + 4); y1 = Math.min(h - 1, b1 + 4); }
          }
          var cw = x1 - x0 + 1, ch = y1 - y0 + 1, s = Math.min(1, (spec.w || 460) / cw, (spec.h || 220) / ch), out = '';
          for (var n = 0; n < 16; n++, s *= 0.85) {
            var o = document.createElement('canvas'); o.width = Math.max(1, Math.round(cw * s)); o.height = Math.max(1, Math.round(ch * s));
            var q = o.getContext('2d');
            if (spec.jpeg) { q.fillStyle = '#fff'; q.fillRect(0, 0, o.width, o.height); }
            q.drawImage(c, x0, y0, cw, ch, 0, 0, o.width, o.height);
            out = spec.jpeg ? o.toDataURL('image/jpeg', 0.82) : o.toDataURL('image/png');
            if (out.length <= (spec.max || 45000)) return ok(out);
          }
          no(new Error(T('This picture is too large.', 'ছবিটা অনেক বড়।')));
        } catch (e) { no(e); }
      };
      im.src = /^(blob|data):/.test(url) ? url : url + (url.indexOf('?') < 0 ? '?' : '&') + 'cors=1' + (ver ? '&scsv=' + ver : '');
    });
  };
  function gasRun(fn, args) {
    return new Promise(function (ok, no) {
      if (!(window.google && google.script && google.script.run)) return no(new Error('no engine'));
      var r = google.script.run.withSuccessHandler(ok).withFailureHandler(no);
      r[fn].apply(r, args || []);
    });
  }
  /** অ্যাপ যে কপিটা বানাল সেটা লাইব্রেরির কোন ফাইলের — লিখে রাখা */
  SCS.linkImage = function (url, data, spec) {
    var path = assetPath(url);
    if (!path || !/^data:image\//.test(data || '')) return Promise.resolve(false);
    return assetVers(url).catch(function () { return {}; }).then(function (v) {
      return gasRun('scsAssetLink', [{ u: String(url).split('?')[0], h: imgHash(data), v: v[path] || 0, s: spec || {} }]);
    }).catch(function (e) { console.warn('asset link', e); return false; });
  };
  /** Replace হয়ে থাকলে কপিগুলো নতুন করে বানানো (অ্যাপ খোলার পর পেছনে) */
  SCS.syncAssets = function () {
    return gasRun('scsAssetLinks').then(function (links) {
      if (!links || !links.length) return 0;
      return assetVers(links[0].u).then(function (v) {
        return links.reduce(function (chain, l) {
          var ver = v[assetPath(l.u)] || 0;
          if (!ver || ver === l.v) return chain;
          return chain.then(function (n) {
            return SCS.assetCopy(l.u, l.s || {}, ver).then(function (data) {
              return gasRun('scsAssetApply', [l.h, data, imgHash(data), ver]).then(function (c) { return n + (c || 0); });
            }).catch(function (e) { console.warn('asset refresh', e); return n; });
          });
        }, Promise.resolve(0));
      }).then(function (n) {
        if (n) SCS.toast && SCS.toast(T('A company picture was updated. Reload to see it.', 'কোম্পানির একটা ছবি বদলেছে। দেখতে রিলোড দিন।'));
        return n;
      });
    }).catch(function () { return 0; });
  };
  function libWatch() {
    if (libWatch.on) return; libWatch.on = true;
    setTimeout(SCS.syncAssets, 6000);
    function scan() {
      [].forEach.call(document.querySelectorAll('input:not([data-scs-lib])'), function (el) {
        var type = (el.type || 'text').toLowerCase();
        if (type !== 'text' && type !== 'url' && !(type === 'file' && /image/.test(el.accept || 'image'))) return;
        if (el.closest('.scs-ui') || !el.offsetParent && type !== 'file') return;
        var txt = fieldText(el);
        if (type !== 'file' && /folder|ফোল্ডার/i.test((el.placeholder || '') + ' ' + (el.value || '') + ' ' + (el.id || ''))) return;   // ফোল্ডারের লিংক ছবি নয়
        var imgLink = type !== 'file' && (/drive\.google\.com\/(file|uc|open|thumbnail)/i.test(el.placeholder || '') || (/drive\.google|drive link|ড্রাইভ/i.test(txt) && /image|ছবি|url|link|লিংক/i.test(txt)));
        if (!LIB_RE.test(txt) && !imgLink) return;
        // v43: পাশে আগে থেকেই "Documents" বাটন থাকলে আরেকটা 📚 নয়
        for (var up = el.parentElement, u = 0; up && u < 2; up = up.parentElement, u++) { if ([].some.call(up.querySelectorAll('button'), function (x) { return /^[^A-Za-z\u0980-\u09FF]*(documents|ডকুমেন্টস)$/i.test((x.textContent || '').trim()); })) return; }
        if (type !== 'file' && /(^|\W)(name|title|নাম)(\W|$)/i.test((el.placeholder || '') + ' ' + (el.getAttribute('aria-label') || '')) && !imgLink) return;   // নামের ঘর নয়
        el.setAttribute('data-scs-lib', '1');
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'scs-ui'; b.textContent = '📚';
        b.title = T('Pick from the company library', 'কোম্পানির লাইব্রেরি থেকে বাছুন');
        b.style.cssText = 'margin-left:4px;padding:4px 8px;border-radius:9px;border:1px solid #fbcfe8;background:#fdf2f8;cursor:pointer;font-size:14px;line-height:1;vertical-align:middle';
        var anchor = type === 'file' ? (el.closest('label') || el) : el;
        if (type === 'file' && getComputedStyle(anchor).display === 'none') anchor = anchor.parentElement || anchor;
        anchor.insertAdjacentElement('afterend', b);
        b.onclick = function (e) {
          e.preventDefault(); e.stopPropagation();
          SCS.pickAsset(libKind(txt)).then(function (a) {
            if (!a) return;
            if (type !== 'file') {
              setVal(el, a.url);
              // পাশেই অ্যাপের "Load / লোড / Apply" বাটন থাকলে সেটাও চাপা (ছবি সাথে সাথে দেখায়)
              var row = el.parentElement, lb = row && [].filter.call(row.querySelectorAll('button'), function (x) { return x !== b && !x.classList.contains('scs-ui') && /^(load|লোড|apply|প্রয়োগ|set|preview)\b/i.test((x.textContent || '').trim()); })[0];
              if (lb) setTimeout(function () { lb.click(); }, 30);
              return;
            }
            // ফাইল চাওয়া ঘর: লাইব্রেরির ছবিটাই ফাইল হিসেবে বসানো
            fetch(a.url).then(function (r) { return r.blob(); }).then(function (bl) {
              var f = new File([bl], (a.title || 'image').replace(/[^\w.-]+/g, '_') + '.' + ((bl.type.split('/')[1] || 'png').replace('jpeg', 'jpg')), { type: bl.type || 'image/png' });
              PICKED[fileKey(f)] = a.url;
              var dt = new DataTransfer(); dt.items.add(f); el.files = dt.files;
              el.dispatchEvent(new Event('change', { bubbles: true }));
            }).catch(function (er) { alert(SCS.err(er)); });
          });
        };
      });
    }
    var t = null;
    new MutationObserver(function () { clearTimeout(t); t = setTimeout(scan, 350); }).observe(document.body, { childList: true, subtree: true });
    setTimeout(scan, 600);
  }

  SCS._navWatch = function (k) {   // লোকাল টেস্ট মোডের জন্য
    navWatch(k); syncToGear(); libWatch();
    try { if (!SCS.me) SCS.me = { apps: [], profile: {}, test: true }; mountInHeader(k, 'admin', {}); } catch (e) { console.warn(e); }
  };

  /* ---------------- app boot ---------------- */
  /**
   * SCS.bootApp('app-key', ['app.js'], { header: 'css selector', darkGear: false, onAdmin: fn })
   * window.SCS_ROLE = 'admin' | 'user'; window.SCS_ADMIN_PIN (শুধু Admin রোলে)
   */
  SCS.bootApp = function (appKey, scripts, opts) {
    SCS.app = appKey;
    opts = opts || {};
    SCS._delGuard = opts.delGuard !== false;   // ডিলিটের আগে নিশ্চিতকরণ (সব অ্যাপে)
    if (!configured) {
      notice(T('Supabase setup pending', 'Supabase সেটআপ বাকি'), T('Add your Supabase URL and anon key in <code>assets/config.js</code>.', '<code>assets/config.js</code> ফাইলে আপনার Supabase URL ও anon key বসান।'), ' ');
      readyReject(new Error('Not configured'));
      return;
    }
    SCS.loadBranding();
    SCS.loadMe().then(function (me) {
      if (!me) { location.replace(SCS.url('/') + '?next=' + encodeURIComponent(location.pathname + location.search)); return; }
      if (me.profile.status === 'disabled') { notice(T('Account disabled', 'অ্যাকাউন্ট বন্ধ'), T('Your account has been disabled by the admin.', 'আপনার অ্যাকাউন্টটি অ্যাডমিন বন্ধ করে রেখেছেন।')); return; }
      if (!me.complete || me.profile.must_change_pw) { location.replace(SCS.url('/profile.html') + '?next=' + encodeURIComponent(location.pathname + location.search)); return; }
      if (!me.active) { notice(T('Waiting for approval', 'অনুমোদনের অপেক্ষায়'), T('Your account has not been approved yet. You can open the app after the admin approves it.', 'আপনার অ্যাকাউন্ট এখনো অ্যাডমিন অনুমোদন দেননি। অনুমোদনের পর অ্যাপে ঢুকতে পারবেন।')); return; }
      var role = SCS.roleFor(me, appKey);
      if (!role) { notice(T('No access', 'অ্যাক্সেস নেই'), T('Your account does not have access to this app. Ask the admin for access.', 'এই অ্যাপে কাজ করার অনুমতি আপনার অ্যাকাউন্টে নেই। অ্যাডমিনের কাছে অ্যাক্সেস চান।')); return; }
      SCS.role = role;
      window.SCS_ROLE = role;
      var emp = me.profile.employee_id || '';
      window.SCS_EMP_ID = emp;
      return SCS.loadAdminPin(appKey).then(function () {
        readyResolve(me);
        mountInHeader(appKey, role, opts);
        try { if (opts.navWatch !== false) navWatch(appKey); } catch (e) {}
        try { syncToGear(); } catch (e) {}
        try { libWatch(); SCS.libList().catch(function () {}); } catch (e) {}   // লাইব্রেরি পিকার: সবার জন্য (তালিকা আগেই আনা)
        SCS.startNotifications();
        sb.auth.onAuthStateChange(function (ev) { if (ev === 'SIGNED_OUT') location.href = SCS.url('/'); });
        var chain = Promise.resolve();
        (scripts || []).forEach(function (src) { chain = chain.then(function () { return SCS.loadScript(src); }); });
        var liveTables = opts.live || SCS.LIVE_TABLES[appKey];
        if (liveTables) chain.then(function () { SCS.live(liveTables, opts.onLive || SCS.liveNudge); });
        chain.catch(function (e) { notice(T('Could not load', 'লোড হয়নি'), SCS.esc(e.message)); });
      });
    }).catch(function (e) {
      notice(T('Connection problem', 'সংযোগ সমস্যা'), SCS.esc(SCS.err(e)), '<button onclick="location.reload()" style="background:#e91e63;color:#fff;border:0;padding:10px 18px;border-radius:12px;font-weight:700;cursor:pointer">' + T('Try again', 'আবার চেষ্টা করুন') + '</button>');
      readyReject(e);
    });
  };

  /* ---------------- portal pages (index, admin, activity, profile) ---------------- */
  /** পোর্টাল পেজের হেডারে লোগো, ভাষা ও সেটিংস মেনু */
  SCS.portalHeader = function (me, slot) {
    SCS.applyLogo();
    if (!me || !slot) return;
    // উপরে: অ্যাকাউন্ট (প্রোফাইল ছবি) · হোম (হোম পেজে নয়) · ⚙ — অ্যাক্টিভিটি লগ ⚙ মেনুর ভেতরে
    var onHome = /\/(index\.html)?$/.test(location.pathname);
    // পুরনো "🏠 Home" লেখা বাটন বাদ — এখন উপরে হোমের আইকন
    [].forEach.call(slot.querySelectorAll('a.chip'), function (c) { if (/^(\.\/|\/|index\.html)?$/.test(c.getAttribute('href') || '') || /🏠/.test(c.textContent)) c.remove(); });
    if (!onHome && !slot.querySelector('[data-scs-home]')) slot.appendChild(SCS.makeHome(false));
    // সাইটের ঠিকানা ডাটাবেসে (সার্ভার থেকে পুশ নোটিফিকেশন / রিমাইন্ডারের জন্য)
    var siteNow = SCS.siteUrl().replace(/\/$/, '');
    var savedKey = siteNow + '|' + SCS.apiUrl();   // সার্ভার ফাংশনের ঠিকানা বদলালেও আবার সেভ হয়
    if (me.isSuper && !/^(localhost|127\.|\[::1\])/.test(location.hostname) && ls('scs_site_saved') !== savedKey) {
      // site = ওয়েবসাইটের ঠিকানা; api = Supabase সার্ভার ফাংশন (ডাটাবেস এখান দিয়ে পুশ নোটিফিকেশন / Drive ব্যাকআপ পাঠায়)
      sb.from('sys_settings').upsert([
        { key: 'site', value: { url: siteNow } },
        { key: 'api', value: { url: SCS.apiUrl(), anon: CFG.SUPABASE_ANON_KEY || '' } }
      ]).then(function (r) { if (r && !r.error) ls('scs_site_saved', savedKey); });
    }
    var g = SCS.makeGear({ onLang: function () { location.reload(); } });
    if (!slot.querySelector('[data-scs-bell]')) slot.appendChild(SCS.makeBell(false));
    slot.appendChild(g);
    if (!slot.querySelector('[data-scs-acc]')) slot.appendChild(SCS.makeAccount(false));   // অ্যাকাউন্ট সবসময় একদম ডানে
    SCS.startNotifications();
  };

  /* ---------------- ব্রাউজারের alert / confirm / prompt নেই — সব পেজের ভেতরের সুন্দর পপআপে ----------------
   *  alert -> পর্দার মাঝে বার্তা (OK)। confirm / prompt -> পেজের ভেতরে প্রশ্ন; "হ্যাঁ" চাপলে যে বাটন/ঘর থেকে প্রশ্নটা এসেছিল
   *  সেটা আবার চালানো হয় আর এবার উত্তর "হ্যাঁ"/লেখা যায় — তাই অ্যাপের কোড না বদলেই সব জায়গায় কাজ করে
   *  (Android অ্যাপের WebView এও, যেখানে ব্রাউজারের অ্যালার্ট আসে না) */
  (function () {
    var LAST = null, OK = null;
    ['click', 'change', 'keydown', 'submit'].forEach(function (t) {
      document.addEventListener(t, function (e) { if (e.isTrusted) LAST = { type: t, target: e.target, key: e.key, at: Date.now(), form: e.target && e.target.form }; }, true);
    });
    function replay(ev) {
      if (!ev || !ev.target || !document.contains(ev.target)) return false;
      var t = ev.target;
      if (ev.type === 'click') { if (typeof t.click === 'function') t.click(); else t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); }
      else if (ev.type === 'change') t.dispatchEvent(new Event('change', { bubbles: true }));
      else if (ev.type === 'keydown') t.dispatchEvent(new KeyboardEvent('keydown', { key: ev.key, bubbles: true, cancelable: true }));
      else if (ev.type === 'submit') { var f = t.closest ? t.closest('form') : null; if (f && f.requestSubmit) f.requestSubmit(); else return false; }
      return true;
    }
    function dlgCss() {
      if (document.getElementById('scs-dlg-css')) return;
      var s = document.createElement('style'); s.id = 'scs-dlg-css';
      s.textContent = '.scs-dlg{position:fixed;inset:0;z-index:2147483646;background:rgba(15,23,42,.5);backdrop-filter:blur(2px);display:flex;align-items:center;justify-content:center;padding:16px;animation:scsDf .12s ease-out}' +
        '@keyframes scsDf{from{opacity:0}}.scs-dlg .bx{width:100%;max-width:400px;background:#fff;color:#0f172a;border-radius:20px;padding:20px;box-shadow:0 30px 70px rgba(0,0,0,.3);font:14px/1.55 "Hind Siliguri","Inter",system-ui,sans-serif;animation:scsDp .14s ease-out}' +
        '@keyframes scsDp{from{transform:translateY(8px) scale(.98)}}.scs-dlg .ic{font-size:26px;margin-bottom:6px}.scs-dlg .tx{white-space:pre-wrap;word-break:break-word;max-height:55vh;overflow:auto}' +
        '.scs-dlg input{width:100%;box-sizing:border-box;margin-top:12px;padding:10px 12px;border:1px solid #d9dde5;border-radius:12px;font:inherit;outline:none}.scs-dlg input:focus{border-color:#e91e63;box-shadow:0 0 0 3px rgba(233,30,99,.14)}' +
        '.scs-dlg .bt{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}.scs-dlg .bt button{border:0;border-radius:12px;padding:10px 18px;font:inherit;font-weight:700;cursor:pointer}' +
        '.scs-dlg .bt .n{background:#f1f5f9;color:#0f172a}.scs-dlg .bt .y{background:#e91e63;color:#fff}';
      (document.head || document.documentElement).appendChild(s);
    }
    /** পেজের ভেতরের প্রশ্ন/বার্তা: kind = alert | confirm | prompt; ফেরত Promise (true/false/লেখা/null) */
    SCS.dialog = function (kind, msg, def) {
      dlgCss();
      return new Promise(function (res) {
        var d = document.createElement('div'); d.className = 'scs-dlg';
        var ico = kind === 'alert' ? (/error|fail|wrong|ভুল|হয়নি|সমস্যা|❌|⚠/i.test(String(msg)) ? '⚠️' : 'ℹ️') : kind === 'prompt' ? '✏️' : '❓';
        d.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><div class="ic">' + ico + '</div><div class="tx"></div>' + (kind === 'prompt' ? '<input type="text">' : '') +
          '<div class="bt">' + (kind === 'alert' ? '' : '<button type="button" class="n">' + T('Cancel', 'বাতিল') + '</button>') + '<button type="button" class="y">' + (kind === 'alert' ? 'OK' : T('Yes, continue', 'হ্যাঁ, চালিয়ে যান')) + '</button></div></div>';
        d.querySelector('.tx').textContent = String(msg == null ? '' : msg);
        var inp = d.querySelector('input'); if (inp) inp.value = def == null ? '' : String(def);
        var done = function (v) { d.remove(); document.removeEventListener('keydown', key, true); res(v); };
        var yes = function () { done(kind === 'prompt' ? inp.value : true); }, no = function () { done(kind === 'prompt' ? null : kind === 'alert' ? true : false); };
        var key = function (e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); no(); } else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); yes(); } };
        d.querySelector('.y').onclick = yes; if (d.querySelector('.n')) d.querySelector('.n').onclick = no;
        d.addEventListener('mousedown', function (e) { if (e.target === d && kind === 'alert') no(); });
        document.addEventListener('keydown', key, true);
        (document.body || document.documentElement).appendChild(d);
        setTimeout(function () { (inp || d.querySelector('.y')).focus(); if (inp) inp.select(); }, 30);
      });
    };
    SCS.dialogCss = dlgCss;   // নিজের পপআপ বানাতে (.scs-dlg .bx .bt …)
    window.alert = function (msg) { SCS.dialog('alert', msg); };
    /* 🗑 ডিলিটের আগে সবসময় নিশ্চিতকরণ (সব অ্যাপে — আগে পিন এই কাজ করত)
     *  ডিলিট বাটন চাপলে আগে প্রশ্ন; "হ্যাঁ" দিলে তবেই বাটন কাজ করে। অ্যাপ নিজেও প্রশ্ন করলে সেটা আর দ্বিতীয়বার চাইতে হয় না */
    var DEL = { ok: null, until: 0, auto: 0 };
    var DEL_TXT = /(^|[^a-z])(delete|remove|trash)([^a-z]|$)|ডিলিট|মুছুন|মুছে ফেল|মুছবেন|🗑/i;
    var DEL_ACT = /^(del|delete|rm|remove|trash)([-_:A-Z]|$)|(del|rm|remove|delete|trash)$/i;
    var DLG_SEL = '.scs-ui,.scs-dlg,.scs-cfm,[role=dialog],[role=alertdialog],dialog,#modal,.modal,[class*="modal"],[class*="Modal"],[data-a=mbox],[aria-modal]';
    function delBtn(t) {
      if (!SCS._delGuard || !t || !t.closest) return null;
      var b = t.closest('button,a[href],[role=button],[data-a],[data-act],[onclick]'); if (!b || b.disabled) return null;
      if (b.closest(DLG_SEL)) return null;                  // প্রশ্নের পপআপের ভেতরের বাটন নিজেই নিশ্চিতকরণ
      var ttl = ((b.getAttribute('title') || '') + ' ' + (b.getAttribute('aria-label') || '')).trim();
      var txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
      // বাটনে নিজের লেখা থাকলে শুধু সেটাই দেখা হয় (টুলটিপে "edit or delete" থাকলেও "এন্ট্রি হিস্টোরি" বাটন ডিলিট নয়)
      var lbl = /[a-zঀ-৿]{2}/i.test(txt) && txt.length <= 40 ? txt : ttl;
      if (/history|হিস্ট|log\b|লগ|view|দেখুন|দেখান|open|খুলুন|filter|ফিল্টার|select all|সব বাছাই/i.test(lbl)) return null;
      var act = (b.getAttribute('data-a') || b.getAttribute('data-act') || '').trim();
      var onc = String(b.getAttribute('onclick') || '');
      // মেনু / ট্যাব বদলানো ডিলিট নয়; অর্ডার ডিলিটের পাতা নিজেই ৪ বার নিশ্চিত করে
      if (/^(admTab|atab|tab|nav)$/i.test(act) || b.hasAttribute('data-scsdel') || b.getAttribute('role') === 'tab') return null;
      if (DEL_TXT.test(lbl) || (act && DEL_ACT.test(act)) || /\b(delete|remove|del)\w*\s*\(/i.test(onc) ||
          b.querySelector('svg[class*="trash"],.lucide-trash,.lucide-trash-2,[data-lucide*="trash"],i[class*="trash"]')) return b;
      return null;
    }
    document.addEventListener('click', function (e) {
      var b = delBtn(e.target); if (!b) return;
      if (DEL.ok === b && Date.now() < DEL.until) { DEL.ok = null; DEL.auto = Date.now() + 3000; autoAccept(); return; }
      e.preventDefault(); e.stopImmediatePropagation();
      SCS.confirmBox(T('Delete this?', 'ডিলিট করবেন?'),
        T('Are you sure? If it was a mistake, it can be restored from ⚙ → Activity Log.', 'আপনি কি নিশ্চিত? ভুল হলে ⚙ → অ্যাক্টিভিটি লগ থেকে ফেরানো যাবে।'),
        T('Yes, delete', 'হ্যাঁ, ডিলিট করুন'), true).then(function (ok) {
          if (!ok || !document.contains(b)) return;
          DEL.ok = b; DEL.until = Date.now() + 3000; b.click();
        });
    }, true);
    // নিশ্চিত করার পর অ্যাপ নিজের প্রশ্নের পপআপ দেখালে সেটায় নিজে থেকেই "হ্যাঁ/ডিলিট" চাপা (একবারই জিজ্ঞেস)
    function autoAccept() {
      var seen = [].slice.call(document.querySelectorAll('button'));
      var iv = setInterval(function () {
        if (Date.now() > DEL.auto) { clearInterval(iv); return; }
        var cand = [].filter.call(document.querySelectorAll('button'), function (x) {
          if (seen.indexOf(x) >= 0 || !x.offsetParent || x.disabled || x.closest('.scs-ui,.scs-cfm')) return false;
          var box = x.closest(DLG_SEL) || x.closest('[class*="fixed"]'); if (!box) return false;
          var bt = (x.textContent || '').replace(/\s+/g, ' ').trim();
          return bt.length < 30 && /^\W*(yes|হ্যাঁ|delete|ডিলিট|মুছুন|মুছে ফেলুন|remove|confirm|নিশ্চিত)/i.test(bt) && /\?|？|করবেন|নিশ্চিত|sure|confirm/i.test(box.textContent || '');
        });
        if (cand.length) { clearInterval(iv); DEL.auto = 0; cand[cand.length - 1].click(); }
      }, 90);
    }
    function ask(kind, msg, def) {
      var m = String(msg == null ? '' : msg);
      if (kind === 'confirm' && DEL.auto > Date.now()) { DEL.auto = 0; return true; }   // ডিলিট আগেই নিশ্চিত করা হয়েছে
      if (OK && OK.msg === m && OK.kind === kind && Date.now() < OK.until) { var v = OK.value; OK = null; return v; }
      var ev = LAST && Date.now() - LAST.at < 30000 ? LAST : null;
      SCS.dialog(kind, m, def).then(function (v) {
        if (kind === 'confirm' ? v !== true : v === null) return;
        OK = { kind: kind, msg: m, value: v, until: Date.now() + 15000 };
        if (!replay(ev)) { OK = null; SCS.toast && SCS.toast(T('Please press the button again.', 'বাটনটা আবার চাপুন।')); }
      });
      return kind === 'confirm' ? false : null;
    }
    window.confirm = function (msg) { return ask('confirm', msg); };
    window.prompt = function (msg, def) { return ask('prompt', msg, def); };
  })();

  /* ---------------- ছবি বাছাই: ফাইল বা ক্যামেরা → ক্রপ (বর্গ) → JPEG ----------------
   *  SCS.photoPicker({ size: 640, round: true }) -> Promise<Blob|null>  (বাতিল করলে null) */
  SCS.photoPicker = function (o) {
    o = o || {}; var SIZE = o.size || 640;
    if (SCS.dialogCss) SCS.dialogCss();
    if (!document.getElementById('scs-crop-css')) {
      var cs = document.createElement('style'); cs.id = 'scs-crop-css';
      cs.textContent = '.scs-crop .bx{max-width:420px}.scs-crop .pick{display:flex;gap:10px;margin-top:6px}.scs-crop .pick button{flex:1;border:1px solid #e5e7eb;background:#f8fafc;border-radius:16px;padding:18px 8px;font:inherit;font-weight:700;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:6px;color:#0f172a}' +
        '.scs-crop .pick button span{font-size:28px}.scs-crop .pick button:hover{border-color:#e91e63;background:#fff5f9}' +
        '.scs-crop .stage{position:relative;width:100%;aspect-ratio:1;max-width:340px;margin:8px auto 0;border-radius:16px;overflow:hidden;background:#0f172a;touch-action:none;cursor:grab;user-select:none}' +
        '.scs-crop .stage img,.scs-crop .stage video{position:absolute;left:0;top:0;transform-origin:0 0;max-width:none;pointer-events:none}' +
        '.scs-crop .stage video{width:100%;height:100%;object-fit:cover;transform:scaleX(-1);transform-origin:50% 50%;display:block}' +
        '.scs-crop .stage .wait{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#cbd5e1;font-size:13px}' +
        '.scs-crop .flip{position:absolute;right:8px;bottom:8px;z-index:2;border:0;border-radius:999px;width:38px;height:38px;background:rgba(15,23,42,.6);color:#fff;font-size:18px;cursor:pointer}' +
        '.scs-crop .ring{position:absolute;inset:0;pointer-events:none;box-shadow:0 0 0 9999px rgba(15,23,42,.45),inset 0 0 0 2px rgba(255,255,255,.75);border-radius:50%}.scs-crop .ring.sq{border-radius:0;box-shadow:inset 0 0 0 2px rgba(255,255,255,.7)}' +
        '.scs-crop input[type=range]{width:100%;margin-top:12px;accent-color:#e91e63}.scs-crop .hint{font-size:12px;color:#64748b;text-align:center;margin-top:6px}';
      document.head.appendChild(cs);
    }
    return new Promise(function (resolve) {
      var d = document.createElement('div'); d.className = 'scs-dlg scs-crop';
      var stream = null, done = function (v) { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); d.remove(); resolve(v); };
      var file = document.createElement('input'); file.type = 'file'; file.accept = 'image/*'; file.style.display = 'none'; d.appendChild(file);
      var cam = document.createElement('input'); cam.type = 'file'; cam.accept = 'image/*'; cam.setAttribute('capture', 'user'); cam.style.display = 'none'; d.appendChild(cam);
      function box(html) { var b = d.querySelector('.bx'); if (!b) { b = document.createElement('div'); b.className = 'bx'; d.appendChild(b); } b.innerHTML = html; return b; }
      function home() {
        box('<b style="font-size:16px">' + T('Profile photo', 'প্রোফাইল ছবি') + '</b><div class="pick"><button type="button" data-k="file"><span>🖼</span>' + T('Choose a photo', 'ছবি বাছুন') + '</button><button type="button" data-k="cam"><span>📷</span>' + T('Take a photo', 'ক্যামেরায় তুলুন') + '</button></div>' +
          '<div class="bt"><button type="button" class="n" data-k="x">' + T('Cancel', 'বাতিল') + '</button></div>');
      }
      function fromFile(f) {
        if (!f || !/^image\//.test(f.type)) return;
        var u = URL.createObjectURL(f), im = new Image();
        im.onload = function () { crop(im); }; im.onerror = function () { SCS.toast && SCS.toast(T('This image cannot be opened', 'ছবিটা খোলা গেল না')); home(); };
        im.src = u;
      }
      file.onchange = function () { fromFile(file.files[0]); file.value = ''; };
      cam.onchange = function () { fromFile(cam.files[0]); cam.value = ''; };
      var facing = 'user';
      function camera() {
        if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) || !window.isSecureContext) { cam.click(); return; }   // ফোনের ক্যামেরা অ্যাপ
        if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
        var b = box('<b style="font-size:16px">📷 ' + T('Take a photo', 'ছবি তুলুন') + '</b><div class="stage" style="cursor:default"><div class="wait">' + T('Starting camera…', 'ক্যামেরা চালু হচ্ছে…') + '</div><video autoplay playsinline muted></video><div class="ring"></div><button type="button" class="flip" data-k="flip" title="' + T('Switch camera', 'ক্যামেরা বদলান') + '">🔄</button></div>' +
          '<div class="hint">' + T('Keep your face inside the circle', 'মুখ গোল দাগের ভেতরে রাখুন') + '</div><div class="bt"><button type="button" class="n" data-k="back">' + T('Back', 'পেছনে') + '</button><button type="button" class="y" data-k="snap" disabled style="opacity:.5">📸 ' + T('Capture', 'ছবি তুলুন') + '</button></div>');
        var v = b.querySelector('video'), sn = b.querySelector('[data-k="snap"]');
        // iPhone Safari: muted + playsinline প্রপার্টি হিসেবেও লাগে, নইলে লাইভ ছবি কালো থাকে
        v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
        v.style.transform = facing === 'user' ? 'scaleX(-1)' : 'none';
        var ready = function () { if (!v.videoWidth) return; var w = b.querySelector('.wait'); if (w) w.remove(); sn.disabled = false; sn.style.opacity = ''; };
        v.addEventListener('loadedmetadata', function () { var p = v.play(); if (p && p.catch) p.catch(function () {}); ready(); });
        v.addEventListener('playing', ready);
        var want = { video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false };
        navigator.mediaDevices.getUserMedia(want).catch(function () { return navigator.mediaDevices.getUserMedia({ video: true, audio: false }); }).then(function (s) {
          if (!d.isConnected || !b.contains(v)) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s;
          if ('srcObject' in v) v.srcObject = s; else v.src = URL.createObjectURL(s);
          var p = v.play(); if (p && p.catch) p.catch(function () {});
        }).catch(function () { cam.click(); home(); });
      }
      function snap() {
        var v = d.querySelector('video'); if (!v || !v.videoWidth) return;
        var c = document.createElement('canvas'); c.width = v.videoWidth; c.height = v.videoHeight;
        var x = c.getContext('2d'); if (facing === 'user') { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(v, 0, 0);   // সেলফি = আয়নার মতো
        if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
        var im = new Image(); im.onload = function () { crop(im); }; im.src = c.toDataURL('image/jpeg', 0.92);
      }
      function crop(im) {
        var b = box('<b style="font-size:16px">✂️ ' + T('Adjust the photo', 'ছবি ঠিক করুন') + '</b><div class="stage"><img alt=""><div class="ring' + (o.round === false ? ' sq' : '') + '"></div></div>' +
          '<input type="range" min="1" max="4" step="0.01" value="1"><div class="hint">' + T('Drag to move · slider / two fingers to zoom', 'টেনে সরান · স্লাইডার / দুই আঙুলে বড়-ছোট') + '</div>' +
          '<div class="bt"><button type="button" class="n" data-k="back">' + T('Back', 'পেছনে') + '</button><button type="button" class="y" data-k="save">✓ ' + T('Use this photo', 'এই ছবি দিন') + '</button></div>');
        var st = b.querySelector('.stage'), img = b.querySelector('img'), rg = b.querySelector('input[type=range]');
        img.src = im.src;
        var W = st.clientWidth, base = Math.max(W / im.naturalWidth, W / im.naturalHeight), z = 1, px = 0, py = 0;
        function clamp() { var s = base * z, w = im.naturalWidth * s, h = im.naturalHeight * s; px = Math.min(0, Math.max(W - w, px)); py = Math.min(0, Math.max(W - h, py)); }
        function draw() { clamp(); img.style.transform = 'translate(' + px + 'px,' + py + 'px) scale(' + (base * z) + ')'; }
        px = (W - im.naturalWidth * base) / 2; py = (W - im.naturalHeight * base) / 2; draw();
        function zoomTo(nz, cx, cy) { nz = Math.max(1, Math.min(4, nz)); var s0 = base * z, s1 = base * nz; px = cx - (cx - px) * s1 / s0; py = cy - (cy - py) * s1 / s0; z = nz; rg.value = z; draw(); }
        rg.oninput = function () { zoomTo(Number(rg.value), W / 2, W / 2); };
        st.addEventListener('wheel', function (e) { e.preventDefault(); var r = st.getBoundingClientRect(); zoomTo(z * (e.deltaY < 0 ? 1.08 : 0.92), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
        var pts = {}, last = null, pinch = null;
        st.addEventListener('pointerdown', function (e) { st.setPointerCapture(e.pointerId); pts[e.pointerId] = { x: e.clientX, y: e.clientY }; last = { x: e.clientX, y: e.clientY }; pinch = null; });
        st.addEventListener('pointermove', function (e) {
          if (!pts[e.pointerId]) return; pts[e.pointerId] = { x: e.clientX, y: e.clientY };
          var ids = Object.keys(pts);
          if (ids.length >= 2) {
            var a = pts[ids[0]], c = pts[ids[1]], dist = Math.hypot(a.x - c.x, a.y - c.y), r = st.getBoundingClientRect();
            if (pinch) zoomTo(z * dist / pinch, (a.x + c.x) / 2 - r.left, (a.y + c.y) / 2 - r.top);
            pinch = dist; return;
          }
          if (last) { px += e.clientX - last.x; py += e.clientY - last.y; last = { x: e.clientX, y: e.clientY }; draw(); }
        });
        var up = function (e) { delete pts[e.pointerId]; pinch = null; var ids = Object.keys(pts); last = ids.length ? pts[ids[0]] : null; };
        st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
        b._save = function () {
          var c = document.createElement('canvas'); c.width = c.height = SIZE;
          var s = base * z, k = SIZE / W, x = c.getContext('2d');
          x.fillStyle = '#fff'; x.fillRect(0, 0, SIZE, SIZE);
          x.drawImage(im, -px / s, -py / s, W / s, W / s, 0, 0, SIZE, SIZE * 1); void k;
          c.toBlob(function (bl) { done(bl); }, 'image/jpeg', 0.9);
        };
      }
      d.addEventListener('click', function (e) {
        var k = (e.target.closest('[data-k]') || {}).getAttribute ? e.target.closest('[data-k]').getAttribute('data-k') : '';
        if (k === 'x') done(null);
        else if (k === 'file') file.click();
        else if (k === 'cam') camera();
        else if (k === 'snap') snap();
        else if (k === 'flip') { facing = facing === 'user' ? 'environment' : 'user'; camera(); }
        else if (k === 'back') { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } home(); }
        else if (k === 'save') { var b = d.querySelector('.bx'); if (b && b._save) b._save(); }
      });
      document.body.appendChild(d); home();
    });
  };

  /* ---------------- প্রিন্ট — সব অ্যাপে একটাই কমান্ড (Android অ্যাপের জন্য) ----------------
   *  সাধারণ ব্রাউজারে কিছুই বদলায় না। Android অ্যাপের WebView এ "SCSAndroid" নামে JavascriptInterface থাকলে:
   *   - window.print(), লুকানো ফ্রেমের print(), নতুন উইন্ডোর print() — সব এখানে আসে, পেজের পুরো HTML
   *     SCSAndroid.print(html, title, baseUrl) এ যায় → Android এর নিজের প্রিন্ট ডায়ালগ খোলে
   *   - PDF/Word ইত্যাদি ডাউনলোড (blob/data লিংক) → SCSAndroid.saveFile(base64, name, mime)
   *  Android কোড: android-print-bridge.md দেখুন। */
  (function () {
    var BR = function () { return window.SCSAndroid || (window.top !== window && (function () { try { return window.top.SCSAndroid; } catch (e) { return null; } })()) || null; };
    SCS.isAndroidApp = function () { return !!BR(); };
    function blobToDataUrl(b) { return new Promise(function (res) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { res(''); }; r.readAsDataURL(b); }); }
    /** blob: ছবি অন্য WebView এ খোলে না — data: এ বদলে দেওয়া; ক্যানভাস -> ছবি */
    function portableHtml(doc) {
      var root = doc.documentElement.cloneNode(true);
      var live = doc.querySelectorAll('canvas'), cl = root.querySelectorAll('canvas');
      for (var i = 0; i < cl.length; i++) { try { var im = doc.createElement('img'); im.src = live[i].toDataURL('image/png'); im.style.cssText = live[i].style.cssText; im.width = live[i].width; cl[i].parentNode.replaceChild(im, cl[i]); } catch (e) {} }
      root.querySelectorAll('script').forEach(function (s) { s.remove(); });
      var jobs = [].map.call(root.querySelectorAll('img[src^="blob:"]'), function (im) {
        return fetch(im.getAttribute('src')).then(function (r) { return r.blob(); }).then(blobToDataUrl).then(function (d) { if (d) im.setAttribute('src', d); }).catch(function () {});
      });
      return Promise.all(jobs).then(function () { return '<!DOCTYPE html>' + root.outerHTML; });
    }
    SCS.print = function (win) {
      win = win || window;
      var br = BR(); if (!br) { win.__scsNativePrint ? win.__scsNativePrint() : win.print(); return; }
      var d = win.document, title = d.title || document.title || 'SCS';
      portableHtml(d).then(function (html) {
        try { br.print(html, title, d.baseURI || location.href); } catch (e) { alert('Print failed: ' + e.message); }
        try { win.dispatchEvent(new Event('afterprint')); if (typeof win.onafterprint === 'function') win.onafterprint(); } catch (e) {}
      });
    };
    function hook(win) {
      try {
        if (!win || win.__scsPrintHooked) return;
        win.__scsPrintHooked = true;
        win.__scsNativePrint = win.print.bind(win);
        win.print = function () { if (BR()) SCS.print(win); else win.__scsNativePrint(); };
      } catch (e) {}
    }
    hook(window);
    // লুকানো ফ্রেম দিয়ে প্রিন্ট (Quotation, Leave …)
    try {
      new MutationObserver(function (ms) {
        if (!BR()) return;
        ms.forEach(function (m) { [].forEach.call(m.addedNodes, function (n) {
          if (n.tagName === 'IFRAME') { hook(n.contentWindow); n.addEventListener('load', function () { n.contentWindow.__scsPrintHooked = false; hook(n.contentWindow); }); }
        }); });
      }).observe(document.documentElement, { childList: true, subtree: true });
    } catch (e) {}
    // নতুন উইন্ডো খুলে প্রিন্ট (Chemical Order, Projects …): Android এ নতুন উইন্ডো হয় না, তাই লুকানো ফ্রেম দেওয়া হয়
    var _open = window.open;
    window.open = function (url) {
      if (!BR() || (url && !/^(about:blank)?$/.test(String(url)))) return _open.apply(window, arguments);
      var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:1200px;border:0';
      document.body.appendChild(fr); var w = fr.contentWindow; hook(w);
      w.close = function () { setTimeout(function () { fr.remove(); }, 0); };
      return w;
    };
    // ডাউনলোড (blob: / data: লিংক) -> Android এ ফাইল সেভ
    document.addEventListener('click', function (e) {
      var br = BR(); if (!br || !br.saveFile) return;
      var a = e.target.closest && e.target.closest('a[download]'); if (!a) return;
      var href = a.getAttribute('href') || ''; if (!/^(blob:|data:)/.test(href)) return;
      e.preventDefault(); e.stopPropagation();
      fetch(href).then(function (r) { return r.blob(); }).then(function (b) {
        return blobToDataUrl(b).then(function (d) { br.saveFile(String(d).replace(/^data:[^,]*,/, ''), a.getAttribute('download') || 'file', b.type || 'application/octet-stream'); });
      }).catch(function (er) { alert('Download failed: ' + er.message); });
    }, true);
  })();

  /* ---------------- অ্যাপ খোলার স্ক্রিন ----------------
   *  অ্যাপগুলোর নিজের পিন-লগইন স্ক্রিন বাদ দেওয়া হয়েছে (SCS অ্যাকাউন্টই লগইন)।
   *  অ্যাপ চালু হওয়ার সময়টুকু এই স্ক্রিন দেখায়; সমস্যা হলে কারণ আর "আবার চেষ্টা করুন"। */
  var START = { err: '' };
  function startCss() {
    if (document.getElementById('scs-start-css')) return;
    var s = document.createElement('style'); s.id = 'scs-start-css';
    s.textContent = '.scs-start{min-height:100vh;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px 16px;background:#f5f5f7;font-family:"Hind Siliguri","Inter",system-ui,-apple-system,sans-serif;color:#111827;box-sizing:border-box}' +
      'html.dark .scs-start,body.dark .scs-start{background:#020617;color:#e5e7eb}' +
      '.scs-start .c{width:100%;max-width:340px;text-align:center}' +
      '.scs-start img{width:68px;height:68px;object-fit:contain;border-radius:20px;background:#fff;box-shadow:0 12px 32px rgba(15,23,42,.12);padding:9px;box-sizing:border-box}' +
      '.scs-start b{display:block;margin:14px 0 4px;font-size:17px;font-weight:800;letter-spacing:-.2px}' +
      '.scs-start p{margin:0;font-size:13px;color:#6b7280}' +
      '.scs-start .sp{width:30px;height:30px;margin:18px auto 0;border-radius:50%;border:3px solid #fbcfe8;border-top-color:#e91e63;animation:scsSpin .8s linear infinite}' +
      '@keyframes scsSpin{to{transform:rotate(360deg)}}' +
      '.scs-start .er{margin:16px 0 0;padding:10px 12px;border-radius:12px;background:#fef2f2;color:#b91c1c;font-size:13px;line-height:1.5;word-break:break-word}' +
      '.scs-start .bt{display:flex;gap:8px;justify-content:center;margin-top:14px;flex-wrap:wrap}' +
      '.scs-start .bt a,.scs-start .bt button{border:0;border-radius:12px;padding:10px 16px;font-weight:700;font-size:13px;cursor:pointer;text-decoration:none;background:#e91e63;color:#fff;font-family:inherit}' +
      '.scs-start .bt a{background:#e5e7eb;color:#111827}';
    (document.head || document.documentElement).appendChild(s);
  }
  SCS.startHTML = function (err) {
    startCss();
    err = err != null && err !== '' ? String(err) : START.err;
    var name = String(document.title || 'SCS').replace(/\s*[·|–-]\s*SCS.*$/i, '') || 'SCS';
    var h = '<div class="scs-start" data-scs-start-box><div class="c"><img src="' + SCS.url('/assets/icon-192.png') + '" alt="" /><b>' + SCS.esc(name) + '</b>';
    if (err) {
      h += '<p>' + T('The app could not open.', 'অ্যাপটা খোলা গেল না।') + '</p><div class="er">⚠️ ' + SCS.esc(err) + '</div>' +
        '<div class="bt"><button type="button" onclick="location.reload()">↻ ' + T('Try again', 'আবার চেষ্টা করুন') + '</button><a href="' + SCS.url('/') + '">🏠 ' + T('Home', 'হোম') + '</a></div>';
    } else {
      h += '<p>' + T('Opening…', 'খুলছে…') + '</p><div class="sp"></div>';
    }
    return h + '</div></div>';
  };
  /** HTML এ <div data-scs-start></div> থাকলে সেখানে খোলার স্ক্রিন বসে */
  SCS.fillStart = function () {
    document.querySelectorAll('[data-scs-start]').forEach(function (el) { el.innerHTML = SCS.startHTML(); });
  };
  SCS.startError = function (msg) {
    START.err = String(msg || T('Unknown error', 'অজানা সমস্যা'));
    SCS.fillStart();
  };
  /** সেশন হারালে: অ্যাপ নতুন করে খোলা (২০ সেকেন্ডে একবারের বেশি নয় — না হলে কারণ দেখায়) */
  SCS.reloadApp = function (why) {
    var k = 'scs_reload_at_' + location.pathname, last = Number(ls(k) || 0);
    if (Date.now() - last > 20000) { ls(k, String(Date.now())); location.reload(); return; }
    SCS.startError(why || T('Your session could not be restored.', 'সেশন আবার চালু করা গেল না।'));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', SCS.fillStart); else SCS.fillStart();

  /* অ্যাপগুলোর নিজের ব্যাকআপ · রিস্টোর · রিসেট যেমন ছিল তেমনই থাকে (Apps Script এর JSON ফাইল সেখানেই রিস্টোর হয়) */

  /* ---------------- ব্যাকআপ · রিস্টোর · রিসেট (সব অ্যাপে একই) — assets/scs-backup.js ---------------- */
  SCS.BACKUP_V = '202612090700';
  SCS.openBackup = function (appKey, tab) {
    var go = function () { return window.SCSBackup.open(appKey || '', tab); };
    if (window.SCSBackup) return Promise.resolve(go());
    return SCS.loadScript(SCS.url('/assets/scs-backup.js?v=' + SCS.BACKUP_V)).then(go)
      .catch(function (e) { alert(T('Could not open Backup: ', 'ব্যাকআপ খোলা গেল না: ') + SCS.err(e)); });
  };

  window.SCS = SCS;
})();

/* v36: Admin Console এর ভেতরে অ্যাপের শুধু অ্যাডমিন অংশ (?scs_embed=admin) বা রিপোর্ট সেটআপ (?scs_setup=…)
 * অ্যাপের অ্যাডমিন নিজে থেকে খোলে (Admin রোলে কোনো পিন লাগে না), অ্যাপের উপরের বার / মেনু / ফুটার লুকানো থাকে */
(function () {
  var q = location.search, admin = /[?&]scs_embed=admin\b/.test(q), setup = /[?&]scs_setup=/.test(q);
  if ((!admin && !setup) || window.top === window) return;
  var APP = (location.pathname.match(/\/apps\/([^/]+)\//) || [])[1] || '';
  var st = document.createElement('style');
  st.textContent = '[data-scs-console-hide],.scs-gear,[data-scs-bell]{display:none!important}footer{display:none!important}' +
    'html.scs-console-wait body{visibility:hidden}.navbar{display:none!important}' +
    'html.scs-console-wait::after{content:"\\23F3  Loading…";position:fixed;left:0;right:0;top:40%;text-align:center;font:700 15px system-ui,sans-serif;color:#64748b}' +
    'html.scs-console-setup .fixed.inset-0{background:#f1f5f9!important;backdrop-filter:none!important}' +
    // সেটআপ মোডে শুধু সেটআপের পপআপ দেখা যায় — পেছনের রিপোর্ট / ড্যাশবোর্ড নয়
    'html.scs-console-setup .scs-gear-wrap,html.scs-console-setup.scs-has-hdr body header .scs-hslot>div.scs-gear-wrap,html.scs-console-setup.scs-has-hdr #root header .scs-hslot>div.scs-gear-wrap{display:contents!important}' +
    'html.scs-console-setup body *{visibility:hidden}html.scs-console-setup .fixed,html.scs-console-setup .fixed *,html.scs-console-setup .scs-ui,html.scs-console-setup .scs-ui *,html.scs-console-setup .scs-dlg,html.scs-console-setup .scs-dlg *{visibility:visible}';
  (document.head || document.documentElement).appendChild(st);
  var html = document.documentElement;
  html.classList.add('scs-console-wait');
  if (setup) html.classList.add('scs-console-setup');
  var done = function () { html.classList.remove('scs-console-wait'); };
  if (setup) setTimeout(done, 30000);
  /* v65: অ্যাডমিন অংশ খোলা না গেলে পুরো অ্যাপ দেখানো হয় না — শুধু একটা বার্তা */
  var fail = function () { st.textContent += 'html.scs-console-wait::after{content:"\\26A0  The admin part did not open. Press the reload button above."!important;padding:0 16px}'; };

  var ADMIN = /^[^A-Za-zঀ-৿]*(admin|admin panel|অ্যাডমিন|এডমিন|অ্যাডমিন প্যানেল|প্রশাসক)[^A-Za-zঀ-৿]*$/i;
  function clean(e) { return (e.textContent || '').replace(/\s+/g, ' ').trim(); }
  function navButtons() {
    return [].filter.call(document.querySelectorAll('button,a,[role=tab]'), function (b) {
      if (b.closest('.scs-ui')) return false;
      return b.matches('[data-v="admin"],[data-t="admin"],[data-view="Admin"],#navAdmin') || ADMIN.test(clean(b));
    });
  }
  function ready() {
    if (APP === 'central-store' || APP === 'daily-expense' || APP === 'chemical-order' || APP === 'leave') {
      var H = window.SCS_GAS_HOST;
      if (!H || !H.ready || !H.calls) return false;
    }
    if (APP === 'daily-expense') { try { /* global S */ if (!S.boot) return false; } catch (e) {} }   // ডাটা আসার আগে অ্যাডমিন খুললে অনেক কিছু ফাঁকা থাকত
    if (APP === 'quotation' || APP === 'workspace' || APP === 'submit-workorder') { try { if (!S.cfg) return false; } catch (e) {} }   // সেটিং আসার আগে খুললে অ্যাডমিন পাতা অর্ধেক আঁকা হতো
    return !!navButtons().length;
  }
  function openAdmin() {
    try {
      if (APP === 'central-store' && typeof window.go === 'function') return window.go('admin'), true;
      if (APP === 'chemical-order' && typeof window.openAdmin === 'function') return window.openAdmin(), true;
      if (APP === 'daily-expense' && typeof window.openAdminPin === 'function') return window.openAdminPin(), true;
      if (APP === 'leave' && typeof window.openApprover === 'function') return window.openApprover(), true;
      if (APP === 'requisition' && typeof window.switchTab === 'function') return window.switchTab('admin'), true;
    } catch (e) { console.warn(e); }
    if (APP === 'quotation' || APP === 'workspace' || APP === 'submit-workorder') { try { if (window.SCS && SCS.superDirect && SCS.superDirect()) { /* global S */ S.admin = true; S.adminPin = SCS.adminPin; } } catch (e) {} }
    /* অ্যাডমিন রোল না থাকলে অ্যাপ নিজের পিন চাইবে */
    var b = navButtons()[0]; if (!b) return false; b.click(); return true;
  }

  /* অ্যাপের নিজের উপরের বার আর মেনু লুকানো */
  function hideChrome() {
    if (!document.body.offsetWidth) return;   // ফ্রেম আড়ালে থাকলে মাপ ভুল আসে — তখন কিছু লুকানো হয় না
    /* v38: প্রতিবার নতুন করে বিচার — লোড হওয়ার সময় ছোট থাকা কোনো অংশ ভুল করে স্থায়ীভাবে লুকিয়ে থাকবে না */
    [].forEach.call(document.querySelectorAll('[data-scs-console-hide]'), function (el) { el.removeAttribute('data-scs-console-hide'); });
    [].forEach.call(document.querySelectorAll('header,.apphead'),function (h) { if (!h.closest('main') && h.offsetHeight < 200) h.setAttribute('data-scs-console-hide', '1'); });
    navButtons().forEach(function (b) {
      if (b.matches('[data-view="Admin"]') && b.closest('nav')) { b.closest('nav').setAttribute('data-scs-console-hide', '1'); return; }
      var el = b.parentElement, top = null;
      for (var i = 0; el && el !== document.body && i < 6; i++, el = el.parentElement) {
        if (el.hasAttribute('data-scs-console-hide')) return;
        var n = el.querySelectorAll('button,a,[role=tab]').length;
        if (el.offsetHeight > 150 || n > 24) break;
        if (n >= 3 && /dashboard|ড্যাশবোর্ড|home|হোম/i.test(el.textContent || '')) top = el;
      }
      if (top) top.setAttribute('data-scs-console-hide', '1');
    });
  }

  /* অ্যাডমিন পাতা সত্যিই পর্দায় এসেছে কি না (না আসা পর্যন্ত ড্যাশবোর্ড দেখানো হয় না) */
  function shown() {
    try {
      if (APP === 'central-store') return S.view === 'admin' && !!S.adminOn;
      if (APP === 'daily-expense') return S.page === 'admin';
      if (APP === 'chemical-order') return S.tab === 'admin';
      if (APP === 'leave') return state.view === 'approver';
      if (APP === 'requisition') return state.currentTab === 'admin';
    } catch (e) { return null; }   // অ্যাপের ভেতরের অবস্থা বাইরে থেকে দেখা না গেলে
    return null;
  }
  /* সেটআপ মোড: অ্যাপ তৈরি হয়ে পপআপ পর্দায় এসেছে কি না */
  function popupUp() {
    var H = window.SCS_GAS_HOST;
    if (H && (!H.ready || !H.calls)) return false;
    return [].some.call(document.querySelectorAll('.fixed.inset-0'), function (p) { return p.offsetHeight > 0 && p.querySelector('input,select,table,textarea'); });
  }
  var opened = false, n = 0, openedAt = 0, found = 0, tries = 0, popAt = 0, t0 = Date.now();
  var iv = setInterval(function () {
    if (!document.body) return;
    n++;
    var now = Date.now(), age = now - t0;
    if (admin && !opened) {
      if (ready() && ++found >= 2) { opened = openAdmin(); openedAt = now; }
      if (!opened) { if (age > 90000) { fail(); clearInterval(iv); } return; }
    }
    if (!setup && n % 3 === 0) hideChrome();
    if (setup) { if (!popAt && popupUp()) popAt = now; if ((popAt && now - popAt > 300 && age > 1200) || age > 8000) done(); }
    if (admin) {
      var s = shown(), w = now - openedAt;
      if (s === true ? w >= 250 : s === null ? w >= 700 : w >= 15000) { hideChrome(); done(); }
      if (s === false && w > 5000 && tries < 3) { tries++; opened = openAdmin(); openedAt = now; }   // অ্যাপ ড্যাশবোর্ডে ফিরে গেলে আবার খোলা
    }
    if (age > (admin ? 110000 : 45000)) { clearInterval(iv); done(); if (!setup) setInterval(hideChrome, 1000); }
  }, 150);
})();
/* v43: Admin বাটন শুধু যাঁর অ্যাপের Admin অনুমতি আছে (বা Super Admin) তিনি দেখেন; অন্যদের কাছে লুকানো।
 * অ্যাপ Admin ঢুকতে অ্যাডমিন পিন দেন; Super Admin সরাসরি ঢোকেন (SCS.superDirect) */
(function () {
  var APP = (location.pathname.match(/\/apps\/([^/]+)\//) || [])[1] || '';
  if (!APP || window.top !== window) return;
  var ADMIN = /^[^A-Za-z\u0980-\u09FF]*(admin|admin panel|অ্যাডমিন|এডমিন|প্রশাসক|অ্যাডমিন প্যানেল)[^A-Za-z\u0980-\u09FF]*$/i;
  var NAV = '[data-view="Admin"],[data-v="admin"][data-a="nav"],[data-v="admin"][data-act="go"],#navAdmin';
  var CK = 'scs_isadmin_' + APP, last = null;
  /* অ্যাকাউন্টের তথ্য আসার আগে এই ডিভাইসে আগেরবারের উত্তর ধরা হয়, যাতে বাটন এসে আবার মিলিয়ে না যায় */
  function isAdmin() {
    var S0 = window.SCS;
    if (S0 && S0.role) { var v = S0.role === 'admin'; if (v !== last) { last = v; try { localStorage.setItem(CK, v ? '1' : '0'); } catch (e) {} } return v; }
    try { return localStorage.getItem(CK) === '1'; } catch (e) { return false; }
  }
  var hidden = 0;
  function apply() {
    var ok = isAdmin();
    if (ok && !hidden) return;   /* v99: অ্যাডমিন হলে লুকানোর কিছু নেই — প্রতিবার সব বাটন ঘাঁটা হয় না */
    [].forEach.call(document.querySelectorAll('button, a.pill, [role="tab"]'), function (b) {
      if (ok) { if (b.__scsNoAdm) { b.style.removeProperty('display'); b.__scsNoAdm = 0; hidden--; } return; }
      var tx = b.textContent; if (tx.length > 40 && !b.matches(NAV)) return;
      if (!b.matches(NAV) && !ADMIN.test(tx.replace(/\s+/g, ' ').trim())) return;
      if (b.closest('.scs-ui')) return;
      if (b.style.getPropertyValue('display') !== 'none') { b.style.setProperty('display', 'none', 'important'); if (!b.__scsNoAdm) { b.__scsNoAdm = 1; hidden++; } }
    });
    if (ok) hidden = 0;
  }
  var due = false;
  function soon() { if (due) return; due = true; Promise.resolve().then(function () { due = false; apply(); }); }   // পর্দায় আঁকার আগেই
  function watch() { apply(); new MutationObserver(soon).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['style'] }); }
  if (document.body) watch(); else document.addEventListener('DOMContentLoaded', watch);
  setInterval(apply, 900);
  /* Chemical Order, Attendance, Requisition: Super Admin ⚙ থেকে Admin Console এর অ্যাপ অ্যাডমিনেও যেতে পারেন (v36) */
  if (APP !== 'chemical-order' && APP !== 'attendance' && APP !== 'requisition') return;
  var iv = setInterval(function () {
    var S0 = window.SCS; if (!S0 || !S0.me) return;
    clearInterval(iv); if (!S0.me.isSuper) return;
    S0.gearExtras = S0.gearExtras || [];
    S0.gearExtras.push({ icon: '🛠', label: function () { return S0.lang === 'bn' ? 'অ্যাপ অ্যাডমিন (অ্যাডমিন কনসোল)' : 'App admin (Admin Console)'; }, run: function () { location.href = S0.url('/admin.html') + '#report:' + APP; } });
  }, 700);
})();

/* v43: অ্যাপের ভেতরের অ্যাডমিন সেটিংস — গোছানো রূপ: উপরে হেডার, বাঁয়ে সেটিংস মেনু, ডানে বাছাই করা সেটিং (মোবাইলে মেনু দুই কলামে) */
(function () {
  var APP = (location.pathname.match(/\/apps\/([^/]+)\//) || [])[1] || '';
  if (!APP) return;
  var css = document.createElement('style');
  css.textContent =
    '#adminBody.scs-adm{display:grid;grid-template-columns:270px minmax(0,1fr);grid-template-areas:"hd hd" "menu body" "menu foot";grid-template-rows:auto auto 1fr;gap:14px;align-items:start}' +
    '#adminBody.scs-adm>.row:first-child{justify-content:space-between!important;grid-area:hd;background:#0f172a;color:#fff;border-radius:18px;padding:14px 18px;margin:0;flex-wrap:wrap;gap:10px;align-items:center}#adminBody.scs-adm>.row:first-child .h1{display:flex!important;gap:9px;align-items:center;color:#fff;-webkit-text-fill-color:#fff;margin:0 auto 0 0;font-size:19px}#adminBody.scs-adm>.row:first-child .h1 svg{width:22px;height:22px}' +
    '#adminBody.scs-adm>.admtabs{grid-area:menu;display:flex;flex-direction:column;gap:3px;overflow:visible;margin:0;padding:10px;border:1px solid rgba(148,163,184,.35);border-radius:18px;background:rgba(148,163,184,.07);position:sticky;top:8px;cursor:default;max-height:calc(100vh - 24px);overflow-y:auto}' +
    '#adminBody.scs-adm>.admtabs .admtab{width:100%;flex:none;height:auto!important;min-height:38px;justify-content:flex-start;text-align:left;white-space:normal;line-height:1.3;border-radius:11px;padding:10px 12px;box-shadow:none;border-color:transparent}' +
    '#adminBody.scs-adm>.admtabs .admtab:not(.on){background:transparent}#adminBody.scs-adm>.admtabs .admtab:not(.on):hover{background:rgba(233,30,99,.09)}' +
    '#adminBody.scs-adm>.admgrid{grid-area:body;margin:0;min-width:0}#adminBody.scs-adm>.admgrid>.card{margin-top:0}#adminBody.scs-adm>.admgrid .card h3{padding-bottom:10px;margin-bottom:12px;border-bottom:1px solid rgba(148,163,184,.3)}' +
    '#adminBody.scs-adm>.btns{grid-area:foot;justify-content:flex-end;margin:0}' +
    '@media (max-width:860px){#adminBody.scs-adm{grid-template-columns:minmax(0,1fr);grid-template-areas:"hd" "menu" "body" "foot";grid-template-rows:none}#adminBody.scs-adm>.admtabs{display:grid;grid-template-columns:1fr 1fr;position:static;max-height:none}#adminBody.scs-adm>.admtabs .admtab{font-size:12px;padding:9px 10px;border-color:rgba(148,163,184,.35)}}' +
    /* অ্যাপের পুরনো পিন বদলানোর ঘর আর কাজ করে না (পিন Admin Console এ), তাই দেখানো হয় না */
    '#adminBody .admtab[data-admtab="Security (PIN)"],#adminBody .admgrid>[data-tab="Security (PIN)"]{display:none!important}' +
    '.scs-admhd{display:flex;gap:12px;align-items:center;background:#0f172a;color:#fff;border-radius:18px;padding:13px 18px;margin:0 0 12px}.scs-admhd i{font-style:normal;font-size:20px;width:40px;height:40px;border-radius:12px;background:rgba(233,30,99,.25);display:flex;align-items:center;justify-content:center}.scs-admhd b{display:block;font-size:17px}.scs-admhd small{display:block;opacity:.75;font-size:12px}';
  function skin() {
    var a = document.getElementById('adminBody');
    if (a && a.querySelector(':scope > .admtabs')) {
      if (!a.classList.contains('scs-adm')) a.classList.add('scs-adm');
      var sec = a.querySelector('.admtab.on[data-admtab="Security (PIN)"]');
      if (sec) { var other = a.querySelector('.admtab:not([data-admtab="Security (PIN)"])'); if (other) other.click(); }
    }
    if (APP === 'chemical-order') {
      var v = document.getElementById('viewAdmin');
      if (v && v.children.length && !v.querySelector(':scope > .scs-admhd')) {
        var h = document.createElement('div'); h.className = 'scs-admhd';
        v.insertBefore(h, v.firstChild);
      }
      var hd = v && v.querySelector(':scope > .scs-admhd');
      if (hd) {
        var bn = window.SCS && SCS.lang === 'bn', k = bn ? 'bn' : 'en';
        if (hd.getAttribute('data-l') !== k) { hd.setAttribute('data-l', k); hd.innerHTML = '<i>🛡️</i><span><b>' + (bn ? 'অ্যাডমিন কন্ট্রোল ও সেটিংস' : 'Admin Control & System Settings') + '</b><small>' + (bn ? 'এসএমএস, অর্ডার, প্রোডাক্ট, পিডিএফ ও লেটারহেড' : 'SMS, orders, products, PDF & letterhead') + '</small></span>'; }
      }
    }
  }
  function start() {
    document.head.appendChild(css); skin();
    var due = false;
    new MutationObserver(function () { if (due) return; due = true; Promise.resolve().then(function () { due = false; skin(); }); }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

/* =====================================================================
 *  v60: রিফ্রেশ দিলে ঠিক আগের জায়গায় — একই পাতা/ট্যাব, খোলা বিল বা ডকুমেন্ট, স্ক্রল
 *  শুধু রিফ্রেশে (reload); অ্যাপ নতুন করে খুললে আগের মতোই প্রথম পাতা। ব্রাউজার ট্যাব অনুযায়ী মনে রাখা।
 * ===================================================================== */
(function () {
  var APP = (location.pathname.match(/\/apps\/([^/]+)\/(?:index\.html)?$/) || [])[1];
  if (!APP || window.__scsPlace) return;
  window.__scsPlace = 1;
  var KEY = 'scs_place_' + APP, type = '', saved = null, touched = false, restoring = false;
  try { type = performance.getEntriesByType('navigation')[0].type; } catch (e) {}
  if (type === 'reload' || type === 'back_forward') { try { saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {} }
  restoring = !!saved;
  var mark = function (e) { if (e.isTrusted) touched = true; };
  window.addEventListener('pointerdown', mark, true);
  window.addEventListener('keydown', mark, true);

  var el = function (id) { return document.getElementById(id); };
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var every = function (ms, tries, f) { var n = 0, iv = setInterval(function () { var done = false; try { done = f(); } catch (e) {} if (done || ++n >= tries) clearInterval(iv); }, ms); };

  /* মেনু-বাটনে চাপ মনে রাখা — যেসব অ্যাপের পাতার অবস্থা বাইরে থেকে পড়া যায় না।
     বাটন চেনা হয় তার data-… দিয়ে (ভাষা বদলালেও মেলে), না থাকলে লেখা দিয়ে। কোনো কাজের বাটন কখনো নয়। */
  function byClick() {
    var last = null, ATTR = ['data-tab', 'data-act', 'data-a', 'data-v', 'data-t', 'data-view', 'data-nav', 'data-page', 'data-id'];
    var SKIP = /^(admin|adm|approver|settings|gear|logout|lang|theme|new|add)$|new|add|create|save|delete|log ?out|sign|back|print|export|download|upload|sync|refresh|admin|নতুন|যোগ|সেভ|ডিলিট|লগ ?আউট|ফিরে|প্রিন্ট|ডাউনলোড|আপলোড|রিফ্রেশ|অ্যাডমিন|এডমিন/i;
    var idOf = function (b) {
      var a = ATTR.filter(function (n) { return b.hasAttribute(n); }).map(function (n) { return n + '=' + b.getAttribute(n); });
      return a.length ? a.join('|') : 'text=' + (b.textContent || '').replace(/[0-9০-৯]+/g, '').replace(/\s+/g, ' ').trim();
    };
    var isTab = function (b) {
      if (!b || b.closest('.scs-ui')) return false;
      var go = /^(go|tab)$/.test(b.getAttribute('data-act') || '') || b.getAttribute('data-a') === 'nav' || b.hasAttribute('data-tab');
      return go || !!b.closest('nav,[role=tablist],.tabs,.nav,.tabbar,.bottom-nav');
    };
    var find = function (id) { return [].filter.call(document.querySelectorAll('button,[role=tab]'), function (b) { return isTab(b) && idOf(b) === id; }); };
    document.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('button,[role=tab]'); if (!e.isTrusted || !isTab(b)) return;
      var id = idOf(b), skip = id.split('|').some(function (x) { return SKIP.test(x.slice(x.indexOf('=') + 1)); });
      if (!skip && id.length > 5 && id.length <= 120) last = id;
    }, true);
    return {
      get: function () { return last; },
      ready: function (v) { return find(v).length > 0; },
      set: function (v) { last = v; var all = find(v), b = all.filter(function (x) { return x.getClientRects().length; })[0] || all[0]; if (b) b.click(); },
      once: true
    };
  }

  /* প্রতিটি অ্যাপ: কোন পাতায় আছি (get) আর সেখানে ফেরা (set) */
  var P = {
    'daily-expense': { get: function () { return S.page; }, set: function (v) { if (v !== 'admin') go(v); } },
    'requisition': { get: function () { return state.isAuthenticated === false ? null : state.currentTab; }, set: function (v) { switchTab(v); } },
    'leave': { get: function () { return state.view; }, set: function (v) { if (v !== 'approver') setView(v); } },
    'worker-attendance': { get: function () { return S.screen === 'app' ? S.tab : null; }, set: function (v) { if (v !== 'admin' && S.screen === 'app') { S.tab = v; render(); } } },

    'product-purchase': { get: function () { return window.SCSPP.place(); }, ready: function () { return !!window.SCSPP && window.SCSPP.ready(); }, set: function (p) { if (window.SCSPP) window.SCSPP.restore(p); }, once: true },
    'scanned-docs': { get: function () { return window.SCSSD.place(); }, ready: function () { return !!window.SCSSD && window.SCSSD.ready(); }, set: function (p) { if (window.SCSSD) window.SCSSD.restore(p); }, once: true },

    /* Quotation, Workspace: খোলা ডকুমেন্ট (দেখা/এডিট), ফোল্ডার, আর পাতার কোথায় ছিলাম */
    'quotation': null, 'workspace': null, 'submit-workorder': null,

    /* Projects: প্রজেক্টের পাতা + বিল ও মেজারমেন্টের খোলা ট্যাবগুলো */
    'projects': {
      get: function () {
        var J = window.SCS_PJ, S = J.S, BT = J.BT(), billWin = J.billWin;
        if (!S.role) return null;
        var p = { view: S.view, pid: S.pid, co: S.co, setTab: S.setTab, bill: null };
        if (S.billOpen && BT.tabs.length) {
          var tabs = BT.tabs.map(function (tb) {
            var o = { main: !!tb.main, docId: tb.docId || '', ro: tb.scsRo !== false, top: 0, view: '' }, w = billWin(tb.id);
            try {
              o.view = w.S.view;
              if (w.S.view === 'Builder' && w.S.doc) { o.docId = w.S.doc.id; o.ro = !!w.S.ro || w.S.doc.status === 'Final'; tb.scsRo = o.ro; var st = w.document.getElementById('stage'); o.top = st ? st.scrollTop : 0; }
              /* a hidden tab cannot tell where it is scrolled: keep what was last seen */
              if (tb.id !== BT.act || tb.scsWait != null) o.top = tb.scsWait != null ? tb.scsWait : tb.scsTop || 0; else tb.scsTop = o.top;
            } catch (e) {}
            return o;
          });
          p.bill = { all: !!BT.all, act: Math.max(0, BT.tabs.map(function (x) { return x.id; }).indexOf(BT.act)), tabs: tabs };
        }
        return p;
      },
      ready: function (p) { var J = window.SCS_PJ; return !!J && !!J.S.role && (!p.pid || !!J.proj(p.pid)); },
      set: function (p) {
        var J = window.SCS_PJ, S = J.S, billWin = J.billWin, showBillTab = J.showBillTab;
        S.pid = p.pid || ''; S.co = p.co || ''; S.setTab = p.setTab || S.setTab;
        S.view = p.view === 'admin' ? 'dash' : p.view; J.render();
        if (!p.bill) return;
        J.openBill('', p.bill.all);
        every(300, 100, function () {
          var w = billWin('btm'); if (!w || !w.S || !w.S.list) return false;
          var ids = ['btm'], main = p.bill.tabs[0];
          if (main && main.view === 'Archive') setTimeout(function () { try { w.showView('Archive'); } catch (e) {} }, 800);
          /* one file at a time, each on screen while it draws (a hidden page measures wrong) */
          var open = function (i) {
            if (!S.billOpen) return;
            var t = p.bill.tabs[i];
            if (!t) { showBillTab(ids[p.bill.act] || 'btm'); watchScroll(); return; }
            if (t.main || !t.docId) return open(i + 1);
            window.SCSBillTab({ openId: t.docId, mode: t.ro ? 'view' : 'edit' });
            var tabs = J.BT().tabs, tb = tabs[tabs.length - 1]; tb.scsWait = t.top; tb.scsRo = t.ro; ids[i] = tb.id;
            every(300, 40, function () {
              var bw = billWin(tb.id);
              if (bw && bw.S && bw.S.view === 'Builder' && bw.document.querySelector('#stage .page')) { setTimeout(function () { open(i + 1); }, 500); return true; }
              return false;
            });
            /* a file that cannot be opened must not hold back the rest */
            setTimeout(function () { var bw = billWin(tb.id); if (!(bw && bw.S && bw.S.view === 'Builder')) open(i + 1); }, 12500);
          };
          /* each file goes back to its page once it is on screen */
          var watchScroll = function () {
            every(400, 150, function () {
              var left = 0;
              var BT = J.BT();
              BT.tabs.forEach(function (tb) {
                if (tb.scsWait == null) return;
                left++;
                var bw = billWin(tb.id); if (tb.id !== BT.act || !bw || !bw.S || bw.S.view !== 'Builder' || !bw.document.querySelector('#stage .page')) return;
                var st = bw.document.getElementById('stage'); st.scrollTop = tb.scsWait;
                if (Math.abs(st.scrollTop - tb.scsWait) < 3) { tb.scsTop = tb.scsWait; tb.scsWait = null; }
              });
              return !left;
            });
          };
          open(1);
          return true;
        });
      },
      once: true
    }
  };
  var docApp = {
    get: function () {
      var a = el('app'); if (!a || a.classList.contains('hide')) return null;
      var st = el('stage'), b = S.view === 'Builder' && S.doc;
      return { view: S.view, co: CV.co || null, pj: CV.pj || '', doc: b ? S.doc.id : null, ro: !!S.ro, top: b && st ? st.scrollTop : 0 };
    },
    ready: function () { var a = el('app'); return !!a && !a.classList.contains('hide') && !!S.list; },
    set: function (p) {
      var wait = 0;
      every(400, 60, function () {
        if (touched) return true;
        if (p.doc) {
          if (S.view === 'Builder' && S.doc && S.doc.id === p.doc) {
            if (!document.querySelector('#stage .page')) return false;
            if (p.ro === false && S.ro && S.doc.status !== 'Final') editCurrent();
            setTimeout(function () { var st = el('stage'); if (st) st.scrollTop = p.top; }, 500);
            return true;
          }
          /* the app's own memory did not reopen it: open it here */
          if (++wait === 8) openDoc(p.doc, p.ro ? 'view' : 'edit');
          return false;
        }
        if (p.view === 'Companies' && S.view === 'Companies') { CV.co = p.co; CV._last = p.co; CV.pj = p.pj; renderCompanies(); return true; }
        if (p.view && p.view !== 'Builder' && p.view !== 'NewQ' && p.view !== 'Admin' && S.view !== p.view) { showView(p.view); return false; }
        return S.view === p.view;
      });
    },
    once: true
  };
  P.quotation = P.workspace = P['submit-workorder'] = docApp;
  var H = P[APP] || byClick();

  function current() { try { return H.get(); } catch (e) { return null; } }
  function keep() {
    if (restoring) return;
    var v = current(); if (v == null) return;
    try { sessionStorage.setItem(KEY, JSON.stringify({ p: v, y: Math.round(window.scrollY) })); } catch (e) {}
  }
  setInterval(keep, 1000);
  window.addEventListener('pagehide', keep);
  if (!saved || saved.p == null) { restoring = false; return; }

  /* অ্যাপ চালু হয়ে ডাটা আসা পর্যন্ত অপেক্ষা, তারপর আগের জায়গা */
  var quiet = 0;
  function finish() {
    var tries = 0;
    every(300, 20, function () {
      if (touched || !saved.y) { restoring = false; return true; }
      window.scrollTo(0, saved.y);
      if (Math.abs(window.scrollY - saved.y) < 3 || ++tries >= 19) { restoring = false; return true; }
      return false;
    });
  }
  every(300, 100, function () {
    if (touched) { restoring = false; return true; }
    var G = window.SCS_GAS_HOST, ok = !G || (G.ready && G.calls > 0);
    try { if (ok) ok = H.ready ? H.ready(saved.p) : H.get() != null; } catch (e) { ok = false; }
    if (!ok) { quiet = 0; return false; }
    if (++quiet < 3) return false;
    try { if (!same(current(), saved.p)) H.set(saved.p); } catch (e) { console.warn('place', e); }
    /* অ্যাপ চালুর শেষ ধাপে আবার প্রথম পাতায় নিলে আরেকবার */
    setTimeout(function () { try { if (!touched && !H.once && !same(current(), saved.p)) H.set(saved.p); } catch (e) {} finish(); }, 1800);
    return true;
  });
  setTimeout(function () { restoring = false; }, 45000);
})();

/* =====================================================================
 *  v71: আবছা লেখা স্পষ্ট করা (সব পেজে)
 *  - সাদা / খুব হালকা বা খুব গাঢ় পটভূমিতে যে লেখা আবছা, সেটার রঙ একই রেখে গাঢ় (ডার্ক মোডে উজ্জ্বল) করা হয়
 *  - রঙিন বোতাম / ব্যাজ, গ্রেডিয়েন্ট, ডকুমেন্টের পাতা (এডিটর) আর বন্ধ (disabled) বোতাম ছোঁয় না
 * ===================================================================== */
(function () {
  if (window.__scsClear || !window.MutationObserver || !document.documentElement) return;
  window.__scsClear = 1;
  var base = document.createElement('style');
  base.textContent =
    ':root{--ink2:#1e293b;--ink3:#334155;--muted:#334155}' +
    ':root.dark,html.dark body,body.dark,[data-theme="dark"]{--ink2:#e2e8f0;--ink3:#cbd5e1;--muted:#cbd5e1}' +
    'input::placeholder,textarea::placeholder{color:#64748b!important;opacity:1!important}';
  var sheet = document.createElement('style');
  var SKIP = '#stage,.paper,[contenteditable="true"],svg,[data-scs-noclear],.scs-noclear';
  var cache = {}, made = {}, seq = 0, queue = [], busy = false, cv, cx;

  function rgba(s) {
    if (cache[s]) return cache[s];
    var m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s\/]+([\d.]+%?))?\s*\)$/.exec(s), out;
    if (m) out = [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : (String(m[4]).slice(-1) === '%' ? parseFloat(m[4]) / 100 : +m[4])];
    else {   // oklch() / lab() / color() — ব্রাউজারকে দিয়েই RGB বানিয়ে নেওয়া
      if (!cv) { cv = document.createElement('canvas'); cv.width = cv.height = 1; cx = cv.getContext('2d', { willReadFrequently: true }); }
      cx.clearRect(0, 0, 1, 1); cx.fillStyle = 'rgba(0,0,0,0)'; cx.fillStyle = s; cx.fillRect(0, 0, 1, 1);
      var d = cx.getImageData(0, 0, 1, 1).data;
      out = [d[0], d[1], d[2], d[3] / 255];
    }
    return (cache[s] = out);
  }
  function lum(c) {
    var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function mix(a, b, t) { return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)]; }
  function backOf(el, bgs) {
    for (var n = el; n && n.nodeType === 1; n = n.parentElement) {
      if (bgs.has(n)) return bgs.get(n);
      var s = getComputedStyle(n);
      if (s.backgroundImage && s.backgroundImage !== 'none') {   // গ্রেডিয়েন্ট: সব রঙ গাঢ় বা সব রঙ হালকা হলে সেটাই পটভূমি
        var stops = (s.backgroundImage.match(/(?:rgba?|oklch|oklab|lab|lch|color)\([^()]*\)/g) || []).map(rgba).filter(function (x) { return x[3] > 0.5; });
        if (stops.length && s.backgroundImage.indexOf('url(') < 0 && (stops.every(function (x) { return lum(x) < 0.09; }) || stops.every(function (x) { return lum(x) > 0.7; }))) { bgs.set(n, stops[0]); return stops[0]; }
        return null;
      }
      var c = rgba(s.backgroundColor);
      if (c[3] > 0.5) { var v = c[3] >= 0.98 ? c : mix([255, 255, 255], c, c[3]); bgs.set(n, v); return v; }
    }
    return [255, 255, 255];
  }
  function hasText(el) {
    var tag = el.tagName;
    if (tag === 'INPUT') return !/^(checkbox|radio|range|color|file|hidden|image)$/.test(el.type);
    if (tag === 'SELECT' || tag === 'TEXTAREA') return true;
    for (var c = el.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 && /\S/.test(c.nodeValue)) return true;
    return false;
  }
  function ruleFor(color) {
    if (!made[color]) {
      made[color] = 'scs-ink' + (++seq);
      sheet.textContent += '.' + made[color] + ':not(:hover){color:' + color + '!important;-webkit-text-fill-color:' + color + '!important}';
    }
    return made[color];
  }
  function strip(el) {
    if (!el.classList) return;
    for (var i = el.classList.length - 1; i >= 0; i--) if (/^scs-ink\d+$|^scs-solid$/.test(el.classList[i])) el.classList.remove(el.classList[i]);
  }
  function judge(el, bgs) {
    if (!el.isConnected || !el.classList || !hasText(el) || el.closest(SKIP) || el.disabled || el.closest('[disabled]')) return null;
    var s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return null;
    var bg = backOf(el, bgs); if (!bg) return null;
    var lb = lum(bg), light = lb > 0.7, dark = lb < 0.09;
    if (!light && !dark) return null;                         // রঙিন পটভূমি: যেমন আছে থাকবে
    var op = parseFloat(s.opacity), solid = op >= 0.45 && op < 0.9 && !el.closest('button,[role="button"]');
    var c = rgba(s.color); if (c[3] < 0.05) return solid ? { solid: true } : null;
    var seen = c[3] >= 0.98 ? c : mix(bg, c, c[3]);
    var ls = lum(seen);
    if ((light && ls > 0.8) || (dark && ls < 0.03)) return solid ? { solid: true } : null;   // সাদার ওপর সাদা = অন্য কিছুর ওপর বসানো
    var gray = Math.max(seen[0], seen[1], seen[2]) - Math.min(seen[0], seen[1], seen[2]) < 70;
    var want = gray ? 8.5 : 5.5;
    if (ratio(seen, bg) >= want) return solid ? { solid: true } : null;
    var to = light ? [0, 0, 0] : [255, 255, 255], out = seen;
    for (var t = 0.1; t <= 1.001; t += 0.1) { out = mix(seen, to, t); if (ratio(out, bg) >= want) break; }
    return { color: 'rgb(' + out[0] + ',' + out[1] + ',' + out[2] + ')', solid: solid };
  }
  function work(deadline) {
    busy = false;
    var n = 0, bgs = new Map(), todo = [];
    while (queue.length && n < 600 && (!deadline || deadline.didTimeout || deadline.timeRemaining() > 2)) {
      var el = queue.pop(); n++;
      var r = judge(el, bgs); if (r) todo.push([el, r]);
    }
    todo.forEach(function (x) {
      if (x[1].color) x[0].classList.add(ruleFor(x[1].color));
      if (x[1].solid) x[0].classList.add('scs-solid');
    });
    if (queue.length) later();
  }
  function later() {
    if (busy) return; busy = true;
    if (window.requestIdleCallback) requestIdleCallback(work, { timeout: 250 }); else setTimeout(work, 60);
  }
  function add(root) {
    if (!root || root.nodeType !== 1 || (root.closest && root.closest(SKIP))) return;
    var all = root.getElementsByTagName('*');
    strip(root); queue.push(root);
    for (var i = 0; i < all.length; i++) { strip(all[i]); queue.push(all[i]); }
    later();
  }
  var clean = function (v) { return String(v || '').replace(/\s*\b(scs-ink\d+|scs-solid)\b/g, '').trim().split(/\s+/).sort().join(' '); };
  var dirty = new Set(), timer = 0;
  function flush() {
    timer = 0;
    var list = []; dirty.forEach(function (el) { if (el.isConnected) list.push(el); }); dirty.clear();
    list.forEach(function (el) { if (!list.some(function (p) { return p !== el && p.contains(el); })) add(el); });
  }
  function mark(el) { dirty.add(el); if (!timer) timer = setTimeout(flush, 120); }
  function start() {
    document.head.appendChild(base); document.head.appendChild(sheet);
    sheet.textContent = '.scs-solid{opacity:1!important}';
    new MutationObserver(function (list) {
      for (var i = 0; i < list.length; i++) {
        var m = list[i];
        if (m.type === 'attributes') {
          if (clean(m.oldValue) !== clean(m.target.getAttribute('class'))) mark(m.target);
        } else if (m.type === 'characterData') { if (m.target.parentElement) mark(m.target.parentElement); }
        else for (var j = 0; j < m.addedNodes.length; j++) {
          var n = m.addedNodes[j];
          if (n.nodeType === 1) mark(n); else if (n.nodeType === 3 && m.target.nodeType === 1) mark(m.target);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
    new MutationObserver(function () { setTimeout(function () { add(document.body); }, 350); }).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme'] });
    add(document.body);
    window.addEventListener('load', function () { setTimeout(function () { add(document.body); }, 800); });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

/* =====================================================================
 *  v71: মোবাইল নাম্বারের ঘরে ফোন / ডিভাইসের কন্টাক্ট থেকে নাম্বার নেওয়া (সব অ্যাপে)
 *  - নাম্বারের ঘরে ট্যাপ করলে পাশে 📇 বোতাম আসে
 *  - অ্যান্ড্রয়েড (Chrome): ফোনের কন্টাক্ট তালিকা সরাসরি খোলে
 *  - আইফোন / ম্যাক: ব্রাউজার ওয়েবসাইটকে কন্টাক্ট তালিকা দেয় না, তাই
 *    (ক) কিবোর্ডের "AutoFill Contact" (খ) কন্টাক্ট ফাইল (.vcf) থেকে খুঁজে বাছা (গ) কপি করা নাম্বার বসানো
 *  - .vcf থেকে পড়া তালিকা শুধু এই ডিভাইসেই থাকে, সার্ভারে যায় না
 * ===================================================================== */
(function () {
  if (window.__scsContacts || !document.addEventListener) return;
  window.__scsContacts = 1;
  var KEY = 'scs_contacts_v1', cur = null, btn = null, hideT = 0;
  var PH = /mobile|phone|whats\s?app|cell\s?no|contact\s?(no|number)|মোবাইল|ফোন|হোয়াটসঅ্যাপ|^\+?(88)?01[x×\d\s-]{6,}$/i;
  var NOT = /search|খুঁজ|password|পাসওয়ার্ড|\bpin\b|পিন|otp|sender|api/i;
  function bn() { var d = document.documentElement; return (window.SCS && SCS.lang === 'bn') || d.getAttribute('data-scs-lang') === 'bn' || d.lang === 'bn'; }
  function T(en, b) { return bn() ? b : en; }
  function hints(el) {
    var out = [el.getAttribute('placeholder'), el.getAttribute('name'), el.id, el.getAttribute('aria-label'), el.getAttribute('autocomplete')];
    if (el.labels && el.labels[0]) out.push(el.labels[0].textContent);
    var p = el.previousElementSibling;
    if (p) out.push(p.tagName === 'INPUT' ? p.value : (p.textContent || '').slice(0, 40));
    var box = el.parentElement;
    if (!p && box) { var q = box.previousElementSibling; if (q && /^(LABEL|SPAN|DIV|P|TH)$/.test(q.tagName) && !q.querySelector('input')) out.push((q.textContent || '').slice(0, 40)); }
    if (box && box.tagName === 'LABEL') out.push((box.textContent || '').slice(0, 40));
    return out.filter(Boolean);
  }
  function isPhone(el) {
    if (!el || el.tagName !== 'INPUT' || el.readOnly || el.disabled) return false;
    var t = (el.getAttribute('type') || 'text').toLowerCase();
    if (t !== 'text' && t !== 'tel' && t !== 'number') return false;
    if (el.closest('#scsCt,[data-scs-nocontact]')) return false;
    /* v67: ইমেইল বা মোবাইল ঘর (নিজের লেখা/প্লেসহোল্ডারে ইমেইল আছে) শুধু ফোনের ঘর নয় — নাম্বার কিবোর্ড জোর করে বসানো যাবে না */
    var own = [el.getAttribute('placeholder'), el.getAttribute('name'), el.id, el.getAttribute('aria-label'), el.labels && el.labels[0] ? el.labels[0].textContent : ''];
    if (own.some(function (x) { return /e-?mail|ইমেইল|ইমেল|@/i.test(String(x || '')); })) return false;
    var h = hints(el);
    if (h.some(function (x) { return NOT.test(x); })) return false;
    return t === 'tel' || el.getAttribute('inputmode') === 'tel' || h.some(function (x) { return PH.test(String(x).trim()); });
  }
  function tidy(n) {
    var s = String(n || '').replace(/[^\d+০-৯]/g, '').replace(/[০-৯]/g, function (c) { return '০১২৩৪৫৬৭৮৯'.indexOf(c); });
    return s.replace(/^(\+?88)(?=01\d{9}$)/, '');
  }
  function put(el, num) {
    if (!el || !el.isConnected) return;
    var v = tidy(num); if (!v) return;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || '[]') || []; } catch (e) { return []; } }
  function keep(list) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) {} }
  function qp(s) {   // QUOTED-PRINTABLE (বাংলা নাম)
    try { return decodeURIComponent(s.replace(/=\r?\n/g, '').replace(/%/g, '%25').replace(/=([0-9A-F]{2})/gi, '%$1')); } catch (e) { return s; }
  }
  function vcf(text) {
    var out = [], c = null;
    text.replace(/\r\n/g, '\n').replace(/=\n(?!BEGIN|END|TEL|FN)/g, '').replace(/\n[ \t]/g, '').split('\n').forEach(function (line) {
      if (/^BEGIN:VCARD/i.test(line)) c = { n: '', t: [] };
      else if (/^END:VCARD/i.test(line)) { if (c && c.t.length) out.push(c); c = null; }
      else if (c) {
        var i = line.indexOf(':'); if (i < 0) return;
        var k = line.slice(0, i).toUpperCase().replace(/^ITEM\d+\./, ''), v = line.slice(i + 1).trim();
        if (/ENCODING=QUOTED-PRINTABLE/.test(k)) v = qp(v);
        var f = k.split(';')[0];
        if (f === 'FN') c.n = v.replace(/\\([,;])/g, '$1');
        else if (f === 'N' && !c.n) c.n = v.split(';').filter(Boolean).reverse().join(' ');
        else if (f === 'TEL') { var n = tidy(v.replace(/^tel:/i, '')); if (n && c.t.indexOf(n) < 0) c.t.push(n); }
      }
    });
    return out;
  }
  function css() {
    if (document.getElementById('scsCtCss')) return;
    var s = document.createElement('style'); s.id = 'scsCtCss';
    s.textContent = '#scsCtBtn{position:fixed;z-index:2147483000;width:32px;height:28px;border-radius:9px;border:1px solid #be185d;background:#fff;font-size:16px;line-height:1;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.25);padding:0}' +
      '#scsCt{position:fixed;inset:0;z-index:2147483001;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:12px;font-family:inherit}' +
      '#scsCt .bx{background:#fff;color:#0f172a;border-radius:18px;width:min(420px,100%);max-height:88vh;display:flex;flex-direction:column;padding:14px;gap:9px;box-shadow:0 20px 50px rgba(0,0,0,.35)}' +
      '#scsCt h4{margin:0;font-size:16px;display:flex;justify-content:space-between;align-items:center}' +
      '#scsCt button,#scsCt .pick{border:1px solid #94a3b8;background:#f8fafc;color:#0f172a;border-radius:11px;padding:10px 12px;font:700 14px/1.3 inherit;cursor:pointer;text-align:left;display:block}' +
      '#scsCt .main{background:#be185d;border-color:#be185d;color:#fff;text-align:center}' +
      '#scsCt input[type=search]{border:1.5px solid #64748b;border-radius:11px;padding:10px 12px;font-size:16px;color:#0f172a;background:#fff;width:100%;box-sizing:border-box}' +
      '#scsCt .ls{overflow:auto;display:flex;flex-direction:column;gap:6px;min-height:0}' +
      '#scsCt small{color:#334155;font-size:12.5px;line-height:1.5;font-weight:500;display:block}';
    document.head.appendChild(s);
  }
  function closeSheet() { var o = document.getElementById('scsCt'); if (o) o.remove(); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function sheet(el, only) {
    css(); closeSheet();
    var ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    var mac = !ios && /Mac/.test(navigator.platform);
    var list = only || saved();
    var o = document.createElement('div'); o.id = 'scsCt';
    var help = ios ? T('iPhone: tap the number box, then “AutoFill Contact” above the keyboard. Or share a contact → “Save to Files” and open that file here.', 'আইফোন: নাম্বারের ঘরে ট্যাপ করে কিবোর্ডের উপরের “AutoFill Contact” চাপুন। অথবা কন্টাক্ট Share → “Save to Files” করে সেই ফাইল এখানে খুলুন।')
      : mac ? T('Mac: in the Contacts app choose File → Export → Export vCard, then open that file here once. After that just search and pick.', 'ম্যাক: Contacts অ্যাপে File → Export → Export vCard করে সেই ফাইল একবার এখানে খুলুন। এরপর শুধু খুঁজে বাছলেই হবে।')
        : T('Export your contacts as a .vcf file and open it here once. After that just search and pick.', 'কন্টাক্ট .vcf ফাইল হিসেবে এক্সপোর্ট করে এখানে একবার খুলুন। এরপর শুধু খুঁজে বাছলেই হবে।');
    o.innerHTML = '<div class="bx"><h4><span>📇 ' + esc(T('Take number from contacts', 'কন্টাক্ট থেকে নাম্বার নিন')) + '</span><button type="button" data-c="x">✕</button></h4>' +
      (list.length ? '<input type="search" id="scsCtQ" data-scs-nocontact placeholder="' + esc(T('Search name or number…', 'নাম বা নাম্বার খুঁজুন…')) + '"><div class="ls" id="scsCtLs"></div>' : '') +
      (only ? '' : '<label class="pick main">📂 ' + esc(list.length ? T('Open another contact file (.vcf)', 'অন্য কন্টাক্ট ফাইল (.vcf) খুলুন') : T('Open contact file (.vcf)', 'কন্টাক্ট ফাইল (.vcf) খুলুন')) + '<input type="file" id="scsCtF" data-scs-nocontact accept=".vcf,text/vcard,text/x-vcard" multiple hidden></label>' +
        '<button type="button" data-c="paste">📋 ' + esc(T('Paste the copied number', 'কপি করা নাম্বার বসান')) + '</button><small>' + esc(help) + '</small>' +
        (list.length ? '<button type="button" data-c="clear">🗑 ' + esc(T('Remove the saved list from this device', 'এই ডিভাইসে রাখা তালিকা মুছুন')) + '</button>' : '')) + '</div>';
    document.body.appendChild(o);
    function draw() {
      var ls = o.querySelector('#scsCtLs'); if (!ls) return;
      var q = o.querySelector('#scsCtQ').value.toLowerCase().trim(), rows = [];
      for (var i = 0; i < list.length && rows.length < 60; i++) {
        var c = list[i];
        for (var j = 0; j < c.t.length; j++) if (!q || (c.n + ' ' + c.t[j]).toLowerCase().indexOf(q) >= 0) rows.push('<button type="button" data-n="' + esc(c.t[j]) + '">' + esc(c.n || T('(no name)', '(নাম নেই)')) + '<small>' + esc(c.t[j]) + '</small></button>');
      }
      ls.innerHTML = rows.join('') || '<small>' + esc(T('Nothing found', 'কিছু পাওয়া যায়নি')) + '</small>';
    }
    draw();
    var qi = o.querySelector('#scsCtQ'); if (qi) qi.addEventListener('input', draw);
    var fi = o.querySelector('#scsCtF');
    if (fi) fi.addEventListener('change', function () {
      var files = [].slice.call(fi.files); if (!files.length) return;
      Promise.all(files.map(function (f) { return f.text(); })).then(function (txt) {
        var got = vcf(txt.join('\n'));
        if (!got.length) return alert(T('No phone number found in that file.', 'ওই ফাইলে কোনো ফোন নাম্বার পাওয়া যায়নি।'));
        if (got.length === 1 && got[0].t.length === 1) { closeSheet(); put(el, got[0].t[0]); return; }
        if (got.length === 1) { sheet(el, got); return; }
        got.sort(function (a, b) { return a.n.localeCompare(b.n); }); keep(got); sheet(el);
      });
    });
    o.addEventListener('click', function (e) {
      if (e.target === o) return closeSheet();
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-n')) { closeSheet(); put(el, b.getAttribute('data-n')); return; }
      var k = b.getAttribute('data-c');
      if (k === 'x') closeSheet();
      else if (k === 'clear') { keep([]); sheet(el); }
      else if (k === 'paste') {
        var manual = function () { var v = prompt(T('Paste the number here', 'নাম্বারটা এখানে পেস্ট করুন'), ''); if (v) { closeSheet(); put(el, v); } };
        if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(function (v) { var m = String(v || '').match(/\+?[\d০-৯][\d০-৯\s-]{6,}/); if (!m) return manual(); closeSheet(); put(el, m[0]); }, manual);
        else manual();
      }
    });
  }
  function pick(el) {
    if (navigator.contacts && navigator.contacts.select) {
      navigator.contacts.select(['name', 'tel'], { multiple: false }).then(function (r) {
        var c = r && r[0]; if (!c) return;
        var nums = (c.tel || []).map(tidy).filter(Boolean).filter(function (x, i, a) { return a.indexOf(x) === i; });
        if (nums.length === 1) put(el, nums[0]);
        else if (nums.length) sheet(el, [{ n: (c.name || [''])[0], t: nums }]);
      }).catch(function () { sheet(el); });
    } else sheet(el);
  }
  function place() {
    if (!btn || !cur || !cur.isConnected) return hide();
    var r = cur.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return hide();
    var x = r.right - 34;
    if (r.width < 130) x = Math.min(innerWidth - 34, r.right + 2);
    btn.style.left = x + 'px'; btn.style.top = (r.top + (r.height - 28) / 2) + 'px';
  }
  function hide() { if (btn) { btn.remove(); btn = null; } }
  function show(el) {
    css(); hide(); cur = el;
    if (!el.getAttribute('autocomplete') || el.getAttribute('autocomplete') === 'off') el.setAttribute('autocomplete', 'tel');
    if (!el.getAttribute('inputmode')) el.setAttribute('inputmode', 'tel');
    btn = document.createElement('button'); btn.type = 'button'; btn.id = 'scsCtBtn'; btn.textContent = '📇';
    btn.title = T('Take from contacts', 'কন্টাক্ট থেকে নিন'); btn.setAttribute('aria-label', btn.title);
    btn.addEventListener('pointerdown', function (e) { e.preventDefault(); e.stopPropagation(); });
    btn.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); });
    btn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); var el2 = cur; hide(); pick(el2); });
    document.body.appendChild(btn); place();
  }
  document.addEventListener('focusin', function (e) { clearTimeout(hideT); if (isPhone(e.target)) show(e.target); else if (e.target !== btn) hide(); });
  document.addEventListener('focusout', function () { clearTimeout(hideT); hideT = setTimeout(function () { if (document.activeElement !== cur && document.activeElement !== btn) hide(); }, 250); });
  window.addEventListener('scroll', function () { if (btn) place(); }, true);
  window.addEventListener('resize', function () { if (btn) place(); });
  window.SCS_CONTACTS = { isPhone: isPhone, parse: vcf, pick: pick };
})();

/* ===== v91: সব টেবিলে হেডার আটকে থাকে — টেবিলের ভিতরে স্ক্রল, বাইরে পুরো পেজ =====
   টেবিল যে পাশে-স্ক্রল (overflow-x) বক্সে আছে, সেটার উচ্চতা স্ক্রিনের সমান পর্যন্ত; বেশি সারি হলে বক্সের ভিতরেই উপর-নিচ স্ক্রল,
   thead এর সারিগুলো বক্সের উপরে আটকে থাকে। ছোট টেবিলে কিছুই বদলায় না। প্রিন্টে পুরো টেবিল। কোনো টেবিলে না চাইলে class="scs-notsc"। */
(function () {
  if (window.__scsTsc || !window.MutationObserver || !document.documentElement) return;
  window.__scsTsc = true;
  var st = document.createElement('style'); st.id = 'scs-tsc-css';
  st.textContent = '.scs-tsc{max-height:calc(100vh - 64px);max-height:calc(100dvh - 64px);overflow:auto!important}' +
    '.scs-tsc>table>thead>tr>th,.scs-tsc>table>thead>tr>td{position:sticky;z-index:3;background-clip:padding-box}' +
    '.scs-tsc>table>thead>tr>th.scs-tsc-bg{background:#fff}.dark .scs-tsc>table>thead>tr>th.scs-tsc-bg{background:#0f172a}' +
    '@media print{.scs-tsc{max-height:none!important;overflow:visible!important}.scs-tsc>table>thead>tr>th,thead>tr>th{position:static!important}#scsFloatHead{display:none!important}}' +
    /* সব অ্যাপে এক রকম: বড় এন্ট্রি হিস্ট্রি (.scs-full), সারির ছোট চোখ (.scs-eye), এন্ট্রি দেখার ঘর (.scs-view) */
    '.scs-full{max-width:min(1700px,98vw)!important;width:100%!important}.scs-full .scs-tsc{max-height:calc(92vh - 230px);max-height:calc(92dvh - 230px)}.scs-pn-full .scs-lt-wrap{max-height:calc(100vh - 230px)!important;max-height:calc(100dvh - 230px)!important}' +
    '.scs-eye{display:inline-flex;align-items:center;justify-content:center;width:18px;height:18px;margin-right:3px;border-radius:6px;color:#94a3b8;vertical-align:middle;cursor:pointer;background:none;border:0;padding:0}.scs-eye svg{width:12px;height:12px;pointer-events:none}.scs-eye:hover{background:#fce7f3;color:#db2777}.dark .scs-eye:hover{background:#1e293b}@media print{.scs-eye{display:none!important}}' +
    '.scs-view{border:1px solid #e2e8f0;border-radius:14px;padding:10px 12px;margin-bottom:10px}.dark .scs-view{border-color:#334155}.scs-vg{display:grid;grid-template-columns:minmax(120px,auto) 1fr;gap:4px 14px;font-size:12.5px}.scs-vk{color:#64748b;font-weight:600}.scs-vv{word-break:break-word;white-space:pre-line}';
  /* এন্ট্রি দেখার ছোট উইন্ডো: পাশে "এডিট" চাপলে অ্যাপের নিজের এডিট বাটনের মতো একটা বাটন ওই সারির পাশে বানিয়ে চাপা হয়,
     তাই অ্যাপের নিজের এডিট (পিন সহ) চলে। attrs = { 'data-act': 'hedit', 'data-id': '…' } */
  window.SCS_ENTRY_VIEW = function (from, title, pairs, attrs) {
    var T = function (en, bn) { return (window.SCS && SCS.lang === 'bn') || document.documentElement.lang === 'bn' ? bn : en; };
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var old = document.getElementById('scsEntryView'); if (old) old.remove();
    var box = document.createElement('div'); box.id = 'scsEntryView';
    box.setAttribute('style', 'position:fixed;inset:0;z-index:9990;background:rgba(2,6,23,.6);display:flex;align-items:center;justify-content:center;padding:12px');
    var dark = document.documentElement.classList.contains('dark');
    box.innerHTML = '<div style="width:100%;max-width:640px;max-height:92vh;overflow:auto;border-radius:22px;padding:18px;background:' + (dark ? '#0f172a' : '#fff') + ';color:' + (dark ? '#f1f5f9' : '#0f172a') + ';box-shadow:0 20px 50px rgba(0,0,0,.35)">' +
      '<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><b style="font-size:15px">' + title + '</b><span style="flex:1"></span>' +
      (attrs ? '<button type="button" data-ev="edit" style="padding:6px 14px;border-radius:12px;background:#db2777;color:#fff;font-size:12px;font-weight:800;border:0;cursor:pointer">✎ ' + T('Edit', 'এডিট') + '</button>' : '') +
      '<button type="button" data-ev="close" aria-label="Close" style="padding:4px 10px;border-radius:10px;border:1px solid #cbd5e1;background:none;color:inherit;cursor:pointer">✕</button></div>' +
      '<div class="scs-view"><div class="scs-vg">' + (pairs || []).filter(function (p) { return p && p[1] !== '' && p[1] != null; }).map(function (p) { return '<div class="scs-vk">' + esc(p[0]) + '</div><div class="scs-vv">' + p[1] + '</div>'; }).join('') + '</div></div></div>';
    var close = function () { box.remove(); document.removeEventListener('keydown', key); };
    var key = function (e) { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', key);
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ev]');
      if (e.target === box || (b && b.getAttribute('data-ev') === 'close')) return close();
      if (b && b.getAttribute('data-ev') === 'edit') {
        close();
        if (typeof attrs === 'function') return attrs();
        var host = (from && from.parentNode) || document.body, t = document.createElement('button'); t.type = 'button'; t.style.display = 'none';
        Object.keys(attrs).forEach(function (k) { t.setAttribute(k, attrs[k]); });
        host.appendChild(t); t.click(); if (t.parentNode) t.parentNode.removeChild(t);
      }
    });
    document.body.appendChild(box);
  };
  window.SCS_EYE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  (document.head || document.documentElement).appendChild(st);
  /* v93: পেজের টেবিল — পাতা স্ক্রল করলে হেডার স্ক্রিনের একদম উপরে (অ্যাপের আটকে থাকা মেনুর ঠিক নিচে) আটকে থাকে।
     টেবিল নিজের জায়গাতেই পুরো লম্বা থাকে (ভিতরে আলাদা স্ক্রল নেই); হেডারের একটা কপি উপরে ভাসে, পাশে-স্ক্রল করলে সাথে সরে।
     পপআপ (মোডাল) এর ভিতরের টেবিল আগের মতো: বক্সের ভিতরে স্ক্রল, হেডার বক্সের উপরে। */
  var clear = function (c) { return !c || c === 'transparent' || /rgba\(0, 0, 0, 0\)/.test(c); };
  function boxOf(t) {
    var p = t.parentElement;
    for (var i = 0; p && i < 3; i++, p = p.parentElement) {
      if (p.classList.contains('scs-tsc')) return p;
      var ox = getComputedStyle(p).overflowX;
      if (ox === 'auto' || ox === 'scroll') return p.children.length <= 3 ? p : null;
    }
    return null;
  }
  function inOverlay(t) {
    for (var p = t.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).position === 'fixed') return true;
    return false;
  }
  /* নিজের উচ্চতা বাঁধা (max-height + ভিতরে স্ক্রল) বক্স — সেখানে হেডার বক্সের ভিতরেই আটকায় */
  function ownScroll(box) {
    if (!box || box.classList.contains('scs-tsc')) return false;
    var cs = getComputedStyle(box);
    return (cs.overflowY === 'auto' || cs.overflowY === 'scroll') && (cs.maxHeight !== 'none' || cs.height.indexOf('px') > 0 && box.scrollHeight > box.clientHeight + 4);
  }
  function bgOf(head, r, c) {
    var bg = getComputedStyle(c).backgroundColor; if (!clear(bg)) return bg;
    var rb = getComputedStyle(r).backgroundColor; if (!clear(rb)) return rb;
    var hb = getComputedStyle(head).backgroundColor; if (!clear(hb)) return hb;
    return document.documentElement.classList.contains('dark') ? '#0f172a' : '#ffffff';
  }
  function fixInBox(t, box, keepH) {
    if (!keepH && !box.classList.contains('scs-tsc')) box.classList.add('scs-tsc');
    var head = t.tHead, top = 0;
    [].forEach.call(head.rows, function (r) {
      [].forEach.call(r.cells, function (c) {
        c.style.position = 'sticky'; c.style.zIndex = '3'; c.style.top = top + 'px';
        if (!c._scsBg) { c._scsBg = 1; var bg = getComputedStyle(c).backgroundColor; if (clear(bg)) c.style.backgroundColor = bgOf(head, r, c); }
      });
      top += r.offsetHeight;
    });
  }
  var pageTabs = [];
  /* v99 (দ্রুত): একবার দেখা টেবিল মনে থাকে (t._scsK); আবার শুধু তখনই মাপা হয় যখন টেবিলের জায়গা বা হেডার বদলায় */
  function fix(t) {
    var head = t.tHead;
    var key = head ? (t.parentElement ? t.parentElement.className : '') + '|' + head.rows.length + '|' + (head.rows[0] ? head.rows[0].cells.length : 0) : '';
    if (t._scsK && t._scsKey === key) {
      if (t._scsK === 'page') pageTabs.push(t);
      else if (t._scsK === 'box' && head && head.rows[0] && head.rows[0].cells[0] && head.rows[0].cells[0].style.position !== 'sticky') fixInBox(t, t._scsBox, t._scsKeep);
      return;
    }
    t._scsKey = key; t._scsK = 'none';
    if (t.classList.contains('scs-notsc') || t.closest('#print-area,.scs-notsc,#scsFloatHead')) return;
    if (!head || !head.rows.length || !t.tBodies.length) { t._scsK = ''; return; }
    var box = boxOf(t);
    if (inOverlay(t)) { if (box) { fixInBox(t, box); t._scsK = 'box'; t._scsBox = box; t._scsKeep = false; } return; }
    if (box && box.classList.contains('scs-tsc')) box.classList.remove('scs-tsc');
    if (ownScroll(box)) { fixInBox(t, box, true); t._scsK = 'box'; t._scsBox = box; t._scsKeep = true; return; }
    t._scsK = 'page'; pageTabs.push(t);
  }
  /* ---- ভাসমান হেডার ---- */
  var fl = null, inner = null, cur = null, curSig = '', raf = 0;
  var PROPS = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'borderTopWidth', 'borderTopStyle', 'borderTopColor', 'borderRightWidth', 'borderRightStyle', 'borderRightColor', 'borderBottomWidth', 'borderBottomStyle', 'borderBottomColor', 'borderLeftWidth', 'borderLeftStyle', 'borderLeftColor', 'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'color', 'textAlign', 'verticalAlign', 'whiteSpace', 'textTransform', 'letterSpacing'];
  function ensureFl() {
    if (fl) return;
    fl = document.createElement('div'); fl.id = 'scsFloatHead'; fl.className = 'no-print'; fl.setAttribute('aria-hidden', 'true');
    fl.setAttribute('style', 'position:fixed;top:0;left:0;z-index:38;overflow:hidden;display:none;pointer-events:none;box-shadow:0 4px 10px -4px rgba(15,23,42,.35)');
    inner = document.createElement('div'); fl.appendChild(inner); document.body.appendChild(fl);
  }
  function hide() { if (fl && fl.style.display !== 'none') fl.style.display = 'none'; }
  function build(t) {
    var head = t.tHead, rect = t.getBoundingClientRect(), tcs = getComputedStyle(t);
    var c = document.createElement('table');
    c.setAttribute('style', 'margin:0;table-layout:fixed;width:' + rect.width + 'px;border-collapse:' + tcs.borderCollapse + ';border-spacing:' + tcs.borderSpacing + ';font-family:' + tcs.fontFamily);
    var h = head.cloneNode(true);
    [].forEach.call(h.querySelectorAll('[id]'), function (x) { x.removeAttribute('id'); });
    [].forEach.call(h.querySelectorAll('input,select,button,textarea'), function (x) { x.disabled = true; x.tabIndex = -1; });
    [].forEach.call(head.rows, function (r, i) {
      var cr = h.rows[i]; cr.removeAttribute('class'); cr.style.height = r.getBoundingClientRect().height + 'px';
      [].forEach.call(r.cells, function (oc, j) {
        var cc = cr.cells[j], cs = getComputedStyle(oc), w = oc.getBoundingClientRect().width;
        cc.removeAttribute('class');
        PROPS.forEach(function (k) { cc.style[k] = cs[k]; });
        cc.style.boxSizing = 'border-box'; cc.style.width = w + 'px'; cc.style.minWidth = w + 'px'; cc.style.maxWidth = w + 'px';
        cc.style.position = 'static'; cc.style.overflow = 'hidden';
        cc.style.backgroundColor = bgOf(head, r, oc);
      });
    });
    /* table-layout:fixed প্রথম সারি থেকে কলাম মাপে — কয়েক সারির হেডারে colgroup দিয়ে আসল কলামের মাপ */
    var body0 = t.tBodies[0] && t.tBodies[0].rows[0];
    if (head.rows.length > 1 && body0) {
      var cg = document.createElement('colgroup');
      [].forEach.call(body0.cells, function (bc) { for (var k = 0; k < (bc.colSpan || 1); k++) { var col = document.createElement('col'); col.style.width = (bc.getBoundingClientRect().width / (bc.colSpan || 1)) + 'px'; cg.appendChild(col); } });
      c.appendChild(cg);
    }
    c.appendChild(h);
    inner.innerHTML = ''; inner.appendChild(c);
    cur = t;
  }
  /* উপরে আটকে থাকা মেনু / হেডারের নিচের কিনারা */
  function topOff() {
    var y = 0, x = Math.round(window.innerWidth / 2);
    for (var k = 0; k < 4; k++) {
      var e = document.elementFromPoint(x, y + 1), nb = y;
      for (var p = e; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
        var pos = getComputedStyle(p).position;
        if (pos === 'fixed' || pos === 'sticky') { var r = p.getBoundingClientRect(); if (r.top <= y + 2 && r.bottom > nb && r.height < window.innerHeight * 0.45) nb = r.bottom; break; }
      }
      if (nb <= y + 0.5) break; y = nb;
    }
    return Math.max(0, Math.round(y));
  }
  function update() {
    raf = 0;
    if (!pageTabs.length || document.getElementById('scsEntryView')) return hide();
    var top = null, act = null, rr = null, clip = null;
    for (var i = 0; i < pageTabs.length; i++) {
      var t = pageTabs[i]; if (!t.isConnected || !t.tHead) continue;
      var r = t.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > window.innerHeight) continue;
      if (top === null) top = topOff();
      var hh = t.tHead.getBoundingClientRect().height;
      if (r.top < top && r.bottom - hh * 2 > top) { act = t; rr = r; break; }
    }
    if (!act) return hide();
    ensureFl();
    var box = boxOf(act); clip = (box || act).getBoundingClientRect();
    var left = Math.max(clip.left, 0), right = Math.min(clip.right, window.innerWidth);
    var sig = act.tHead.innerHTML.length + '|' + Math.round(rr.width) + '|' + document.documentElement.className + '|' + (act._scsGen || 0);
    if (cur !== act || sig !== curSig) { build(act); curSig = sig; }
    fl.style.top = top + 'px'; fl.style.left = left + 'px'; fl.style.width = Math.max(0, right - left) + 'px'; fl.style.display = 'block';
    inner.style.transform = 'translateX(' + (rr.left - left) + 'px)';
  }
  function schedule() { if (!raf) raf = requestAnimationFrame(update); }
  var due = false, gen = 0;
  function scan() {
    due = false; pageTabs = [];
    var all = document.getElementsByTagName('table');
    for (var i = 0; i < all.length; i++) { try { fix(all[i]); } catch (e) {} }
    schedule();
  }
  /* টেবিলের সাথে সম্পর্ক নেই এমন বদল (টোস্ট, মেনু, লেখা) এ কিছুই করা হয় না */
  function touchesTable(m) {
    var t = m.target;
    if (t.nodeType !== 1 || (fl && fl.contains(t))) return false;
    if (t.closest('table')) { var tb = t.closest('table'); tb._scsGen = ++gen; return !!t.closest('thead') || m.addedNodes.length > 0; }
    for (var j = 0; j < m.addedNodes.length; j++) { var n = m.addedNodes[j]; if (n.nodeType === 1 && (n.tagName === 'TABLE' || n.getElementsByTagName('table').length)) return true; }
    for (j = 0; j < m.removedNodes.length; j++) { n = m.removedNodes[j]; if (n.nodeType === 1 && (n.tagName === 'TABLE' || n.getElementsByTagName('table').length)) return true; }
    return false;
  }
  function soon() { if (due) return; due = true; setTimeout(scan, 150); }
  function start() {
    scan();
    new MutationObserver(function (ms) { for (var i = 0; i < ms.length; i++) if (touchesTable(ms[i])) return soon(); }).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', function () { var all = document.getElementsByTagName('table'); for (var i = 0; i < all.length; i++) all[i]._scsK = ''; soon(); });
    window.addEventListener('scroll', schedule, { capture: true, passive: true });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();

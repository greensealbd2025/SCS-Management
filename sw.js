/* SCS Management service worker — পুশ নোটিফিকেশন + দ্রুত লোড (ক্যাশ)
 * Netlify (সাইটের মূল ঠিকানা) বা GitHub Pages (সাব-ফোল্ডার) — দুই জায়গাতেই চলে:
 * সব লিংক এই service worker-এর scope (সাইটের শুরুর ঠিকানা) থেকে হিসাব হয়। */
var BASE = self.registration ? self.registration.scope : self.location.href.replace(/sw\.js.*$/, '');
var CACHE = 'scs-static-v71';   // নাম বদলালে আগের জমা ফাইল মুছে নতুন করে নামে

/* Asset Configure: বদলানো (Replace) ফাইল ঠিকানা একই রেখে নতুনটা দেখানো।
 * brand/versions.json এ যে ফাইলের নাম আছে তার ডাকের সাথে ?scsv=<কবে বদলাল> যোগ হয়,
 * তাই ব্রাউজার আর সার্ভারের পুরনো জমা কপি আর ব্যবহার হয় না। */
var VER = null, VER_AT = 0, VER_P = null;
function assetVersions(bucket) {
  if (VER && Date.now() - VER_AT < 30000) return Promise.resolve(VER);
  if (VER_P) return VER_P;
  var key = bucket + 'brand/versions.json';
  var net = fetch(key + '?t=' + Date.now(), { cache: 'no-store' }).then(function (r) {
    if (r.ok) return r.json();
    if (r.status === 400 || r.status === 404) return {};
    throw new Error('versions ' + r.status);
  }).then(function (v) {
    return caches.open('scs-asset-ver').then(function (c) { return c.put(key, new Response(JSON.stringify(v))); }).catch(function () {}).then(function () { return v; });
  });
  var slow = new Promise(function (ok, no) { setTimeout(function () { no(new Error('slow')); }, 4000); });
  VER_P = Promise.race([net, slow]).catch(function () {      // নেট নেই: শেষবার যা জানা ছিল
    return caches.open('scs-asset-ver').then(function (c) { return c.match(key); }).then(function (r) { return r ? r.json() : {}; }).catch(function () { return {}; });
  }).then(function (v) { VER = v; VER_AT = Date.now(); VER_P = null; return v; });
  return VER_P;
}
function abs(u) {
  u = u || '';
  if (/^https?:/i.test(u)) return u;
  return new URL(u.replace(/^\//, ''), BASE).href;
}
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return /^scs-static-/.test(k) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* দ্রুত লোড: ভার্সন নম্বরসহ ফাইল (?v=…) আর ফন্ট/লাইব্রেরি একবার নামলে ক্যাশ থেকে আসে।
 * পেজ (HTML), ডাটাবেস আর সার্ভারের ডাক সবসময় নেট থেকে — তাই কখনো পুরনো ডাটা দেখায় না। */
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  var lib = u.pathname.match(/^(.*\/storage\/v1\/object\/public\/scs-public\/)(brand\/.+)$/);
  if (lib && lib[2] !== 'brand/versions.json') {
    e.respondWith(assetVersions(u.origin + lib[1]).then(function (v) {
      var n = v[decodeURIComponent(lib[2])];
      if (!n) return fetch(req);
      var nu = new URL(req.url); nu.searchParams.set('scsv', n);
      return fetch(nu.href, { mode: req.mode === 'cors' ? 'cors' : 'no-cors', credentials: req.credentials }).catch(function () { return fetch(req); });
    }));
    return;
  }
  var versioned = u.origin === self.location.origin && /[?&]v=\d{8,}/.test(u.search);
  var cdn = /^(cdn\.jsdelivr\.net|fonts\.gstatic\.com|fonts\.googleapis\.com|cdnjs\.cloudflare\.com|unpkg\.com)$/.test(u.hostname);
  if (!versioned && !cdn) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone());
        return res;
      });
    });
  }));
});

self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { title: 'SCS Management', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'SCS Management', {
    body: d.body || '',
    icon: abs('assets/icon-192.png'),
    badge: abs('assets/icon-192.png'),
    tag: d.tag || undefined,
    renotify: !!d.tag,
    vibrate: [200, 100, 200],
    timestamp: Date.now(),
    data: { url: d.url || '/' }
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = abs((e.notification.data && e.notification.data.url) || '/');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url.split('#')[0] === url && 'focus' in list[i]) return list[i].focus();
    }
    return self.clients.openWindow(url);
  }));
});

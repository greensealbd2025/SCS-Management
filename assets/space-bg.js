/* =====================================================================
 *  SCS হোম ব্যাকগ্রাউন্ড — রাতের মহাকাশে বিশাল সৌরজগৎ
 *  - মাঝখানে কোম্পানির লোগো 3D তে, শূন্যে ভেসে ধীরে ঘোরে
 *  - সূর্য, বৃহস্পতি (ডোরাকাটা), শনি (বলয়), পৃথিবী (চাঁদ), মঙ্গল, শুক্র, নেপচুন … বড় বড় কক্ষপথে ধীরে ঘোরে
 *  - গ্রহাণু বেল্ট, ছায়াপথ, হাজারো তারা — কিছু তারা মিটমিট করে জ্বলে
 *
 *  হালকা রাখার কৌশল:
 *  - যা নড়ে না (আকাশ, ছায়াপথ, স্থির তারা) একবারই আঁকা হয়
 *  - প্রতিটা গ্রহ আগে থেকে ছোট ছবি (sprite) বানিয়ে রাখা, প্রতি ফ্রেমে শুধু বসানো হয়
 *  - ২৪ fps, স্ক্রিনের ঘনত্ব সর্বোচ্চ 1.25x, দুর্বল ফোনে কম তারা
 *  - ট্যাব লুকালে বা কোনো অ্যাপ খোলা থাকলে পুরো থামে; "কম অ্যানিমেশন" সেটিংসে স্থির ছবি
 * ===================================================================== */
(function () {
  'use strict';
  var art = document.querySelector('.bg-art');
  if (!art || art.classList.contains('space')) return;
  art.classList.add('space');
  document.documentElement.classList.add('space-on');

  var phone = /Android|iPhone|iPod|Mobile/i.test(navigator.userAgent) || (!!window.matchMedia && matchMedia('(pointer: coarse)').matches && innerWidth < 820);
  var weak = phone || (navigator.hardwareConcurrency || 4) <= 4 || (navigator.connection && navigator.connection.saveData);
  var FRAME = phone ? 66 : 41;   // ফোনে ~১৫ fps, কম্পিউটারে ~২৪ fps
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var sky = document.createElement('canvas'), back = document.createElement('canvas'), front = document.createElement('canvas');
  sky.className = 'sp-sky'; back.className = 'sp-back'; front.className = 'sp-front';
  var stage = document.createElement('div'); stage.className = 'sp-logo';
  var spin = document.createElement('div'); spin.className = 'sp-spin';
  var src = (window.SCS && SCS.logo) || ((art.querySelector('img') || {}).src) || 'assets/logo.png';
  // লোগোর পুরুত্ব: পেছনে কয়েকটা হালকা স্তর, সামনে আসল উজ্জ্বল লোগো
  var LAYERS = weak ? 4 : 7;
  for (var i = LAYERS; i >= 0; i--) {
    var im = document.createElement('img'); im.alt = ''; im.setAttribute('data-scs-logo', ''); im.src = src; im.draggable = false;
    im.className = i === 0 ? 'f' : 'l';
    im.style.transform = 'translateZ(' + (-i * 1.5) + 'px)';
    if (i) im.style.filter = 'brightness(' + (0.42 + 0.05 * (LAYERS - i)) + ') saturate(1.1)';
    spin.appendChild(im);
  }
  var halo = document.createElement('div'); halo.className = 'sp-halo';
  stage.appendChild(halo); stage.appendChild(spin);
  art.appendChild(sky); art.appendChild(back); art.appendChild(stage); art.appendChild(front);
  if (window.SCS && SCS.applyLogo) try { SCS.applyLogo(); } catch (e) {}

  var sx = sky.getContext('2d'), bx = back.getContext('2d'), fx = front.getContext('2d');
  var W = 0, H = 0, DPR = 1, CX = 0, CY = 0, R = 0, twinkle = [], belt = [], SPR = {};
  var TILT = 0.30, ROT = -0.12;

  /* গ্রহের তালিকা: r = কক্ষপথ (R এর গুণ), s = আকার (R এর গুণ), w = গতি */
  var PLANETS = [
    { k: 'mercury', r: 0.30, s: 0.012 },
    { k: 'venus', r: 0.42, s: 0.020 },
    { k: 'earth', r: 0.56, s: 0.022, moon: 1 },
    { k: 'mars', r: 0.70, s: 0.016 },
    { k: 'jupiter', r: 1.02, s: 0.075 },
    { k: 'saturn', r: 1.32, s: 0.055, ring: 1 },
    { k: 'neptune', r: 1.62, s: 0.034 }
  ];
  PLANETS.forEach(function (p, i) { p.a = [3.6, 0.5, 2.3, 4.6, 0.15, 3.1, 1.6][i]; p.w = 0.05 / Math.pow(p.r / 0.3, 1.5); });
  var BELT_R = [0.80, 0.92];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  /* ---------- গ্রহের ছবি একবার বানানো ---------- */
  function sphere(size, paint) {
    var c = document.createElement('canvas'), d = Math.max(8, Math.ceil(size * 2 + 4)); c.width = c.height = d;
    var g = c.getContext('2d'), r = size, cx = d / 2, cy = d / 2;
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.clip();
    paint(g, cx, cy, r);
    // আলো-ছায়া (বাম-উপর থেকে আলো)
    var sh = g.createRadialGradient(cx - r * 0.45, cy - r * 0.45, r * 0.1, cx + r * 0.2, cy + r * 0.2, r * 1.25);
    sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(0.45, 'rgba(255,255,255,0)'); sh.addColorStop(0.8, 'rgba(0,0,0,.45)'); sh.addColorStop(1, 'rgba(0,0,0,.8)');
    g.fillStyle = sh; g.fillRect(0, 0, d, d);
    g.restore();
    return c;
  }
  function solid(c1, c2) { return function (g, cx, cy, r) { var gr = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(0, 0, cx * 2, cy * 2); }; }
  function spots(n, col) { return function (g, cx, cy, r) { for (var i = 0; i < n; i++) { g.beginPath(); g.arc(cx + rnd(-r, r), cy + rnd(-r, r), rnd(r * 0.05, r * 0.18), 0, 7); g.fillStyle = col; g.fill(); } }; }
  function both() { var f = arguments; return function (g, cx, cy, r) { for (var i = 0; i < f.length; i++) f[i](g, cx, cy, r); }; }
  function bands(cols) {
    return function (g, cx, cy, r) {
      var y = cy - r, h = (2 * r) / cols.length;
      cols.forEach(function (c, i) { g.fillStyle = c; g.fillRect(cx - r, y + i * h - 0.5, 2 * r, h + 1); });
      for (var k = 0; k < 18; k++) { g.fillStyle = 'rgba(255,255,255,' + rnd(0.03, 0.1) + ')'; g.fillRect(cx - r, cy - r + rnd(0, 2 * r), 2 * r, rnd(0.6, 2.2)); }
    };
  }
  function buildSprites() {
    var u = R;
    SPR.mercury = sphere(u * 0.012, both(solid('#b8b3ad', '#6f6a64'), spots(10, 'rgba(60,55,50,.35)')));
    SPR.venus = sphere(u * 0.020, both(solid('#f3d9a0', '#c99a4b'), spots(8, 'rgba(255,240,200,.25)')));
    SPR.earth = sphere(u * 0.022, both(solid('#3d8bd6', '#123d7a'), spots(9, 'rgba(70,150,80,.75)'), spots(6, 'rgba(255,255,255,.5)')));
    SPR.mars = sphere(u * 0.016, both(solid('#e2814a', '#8a3a1c'), spots(9, 'rgba(90,30,10,.35)')));
    SPR.jupiter = sphere(u * 0.075, both(bands(['#e9d6b8', '#c99b6b', '#f1e3c9', '#b9814f', '#e8cfa8', '#a8693e', '#efdcc0', '#c4956a', '#e6d1b0', '#b47c4c', '#f0e0c6']), function (g, cx, cy, r) {
      g.save(); g.translate(cx + r * 0.25, cy + r * 0.32); g.scale(1, 0.55); g.beginPath(); g.arc(0, 0, r * 0.2, 0, 7); g.fillStyle = 'rgba(185,80,40,.85)'; g.fill(); g.restore();
    }));
    SPR.saturn = sphere(u * 0.055, bands(['#f0dca8', '#d9bd7c', '#ecd59b', '#c9a865', '#e7cf95', '#d2b274']));
    SPR.neptune = sphere(u * 0.034, both(solid('#5b8ff0', '#1d3c9a'), function (g, cx, cy, r) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(cx - r, cy - r * 0.15, 2 * r, r * 0.12); }));
    SPR.moon = sphere(Math.max(2, u * 0.007), solid('#d9dde3', '#8d939b'));
    // সূর্য (আলোর বলয়সহ)
    var ss = u * 0.07, c = document.createElement('canvas'), d = Math.ceil(ss * 8); c.width = c.height = d;
    var g = c.getContext('2d'), m = d / 2;
    var glow = g.createRadialGradient(m, m, 0, m, m, m);
    glow.addColorStop(0, 'rgba(255,250,225,1)'); glow.addColorStop(0.08, 'rgba(255,225,140,.95)'); glow.addColorStop(0.16, 'rgba(255,180,70,.55)');
    glow.addColorStop(0.35, 'rgba(255,140,40,.16)'); glow.addColorStop(1, 'rgba(255,120,30,0)');
    g.fillStyle = glow; g.fillRect(0, 0, d, d);
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(255,230,170,.35)'; g.lineWidth = Math.max(1, ss * 0.04);
    for (var k = 0; k < 4; k++) { var an = k * Math.PI / 4; g.beginPath(); g.moveTo(m - Math.cos(an) * m * 0.7, m - Math.sin(an) * m * 0.7); g.lineTo(m + Math.cos(an) * m * 0.7, m + Math.sin(an) * m * 0.7); g.stroke(); }
    SPR.sun = c;
  }

  /* ---------- আকাশ: একবার আঁকা (ছায়াপথ, নীহারিকা, হাজারো স্থির তারা) ---------- */
  function paintSky() {
    var g = sx;
    var bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#02040c'); bg.addColorStop(0.5, '#050a1c'); bg.addColorStop(1, '#03050f');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // নীহারিকা (রঙিন মেঘ)
    [[0.18, 0.25, 0.55, 'rgba(70,60,170,.22)'], [0.82, 0.7, 0.6, 'rgba(150,40,110,.16)'], [0.6, 0.15, 0.45, 'rgba(30,90,170,.18)'], [0.3, 0.85, 0.5, 'rgba(40,110,150,.12)']].forEach(function (n) {
      var gr = g.createRadialGradient(W * n[0], H * n[1], 0, W * n[0], H * n[1], Math.max(W, H) * n[2]);
      gr.addColorStop(0, n[3]); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    });
    // ছায়াপথ: তির্যক উজ্জ্বল পট্টি + ঘন ছোট তারা
    g.save(); g.translate(W / 2, H / 2); g.rotate(-0.42);
    var L = Math.hypot(W, H), band = g.createLinearGradient(0, -L * 0.16, 0, L * 0.16);
    band.addColorStop(0, 'rgba(120,130,200,0)'); band.addColorStop(0.5, 'rgba(170,165,215,.13)'); band.addColorStop(1, 'rgba(120,130,200,0)');
    g.fillStyle = band; g.fillRect(-L, -L * 0.16, 2 * L, L * 0.32);
    var dust = weak ? 900 : 2200;
    for (var i = 0; i < dust; i++) {
      var y = (Math.random() + Math.random() + Math.random() - 1.5) / 1.5 * L * 0.13, x = rnd(-L, L);
      g.fillStyle = 'rgba(225,228,255,' + rnd(0.15, 0.6) + ')'; g.fillRect(x, y, rnd(0.4, 1.1), rnd(0.4, 1.1));
    }
    g.restore();
    // স্থির তারা
    var n = Math.round((W * H) / (weak ? 1600 : 900));
    for (var j = 0; j < n; j++) {
      var s = Math.random() < 0.94 ? rnd(0.3, 0.9) : rnd(1, 1.6);
      var hue = Math.random(), col = hue < 0.1 ? '200,220,255' : hue < 0.16 ? '255,225,190' : '255,255,255';
      g.fillStyle = 'rgba(' + col + ',' + rnd(0.25, 0.85) + ')';
      g.beginPath(); g.arc(rnd(0, W), rnd(0, H), s, 0, 7); g.fill();
    }
    // মিটমিট করা তারা (প্রতি ফ্রেমে শুধু এগুলো)
    twinkle = [];
    var tn = phone ? 40 : weak ? 70 : 150;
    for (var k = 0; k < tn; k++) twinkle.push({ x: rnd(0, W), y: rnd(0, H), s: rnd(0.8, 2.1), p: rnd(0, 6.28), v: rnd(0.6, 1.8), c: Math.random() < 0.2 ? '255,215,170' : Math.random() < 0.3 ? '190,215,255' : '255,255,255' });
    // গ্রহাণু বেল্ট
    belt = [];
    var bn = phone ? 70 : weak ? 160 : 320;
    for (var b = 0; b < bn; b++) belt.push({ a: rnd(0, 6.283), r: rnd(BELT_R[0], BELT_R[1]), s: rnd(0.6, 2.2), c: rnd(120, 200) | 0 });
  }

  function size() {
    DPR = phone ? 1 : Math.min(window.devicePixelRatio || 1, 1.25);
    W = window.innerWidth; H = window.innerHeight;
    [sky, back, front].forEach(function (c) { c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); c.style.width = W + 'px'; c.style.height = H + 'px'; });
    sx.setTransform(DPR, 0, 0, DPR, 0, 0); bx.setTransform(DPR, 0, 0, DPR, 0, 0); fx.setTransform(DPR, 0, 0, DPR, 0, 0);
    CX = W / 2; CY = H * 0.56;
    R = Math.max(W, H) * 0.52;   // বড় সৌরজগৎ: বাইরের কক্ষপথ স্ক্রিনের বাইরেও যায়
    buildSprites(); paintSky();
  }
  function pos(r, a) {
    var x = Math.cos(a) * r * R, y = Math.sin(a) * r * R * TILT;
    return { x: CX + x * Math.cos(ROT) - y * Math.sin(ROT), y: CY + x * Math.sin(ROT) + y * Math.cos(ROT), z: Math.sin(a) };
  }
  function orbit(g, r, frontHalf) {
    g.save(); g.translate(CX, CY); g.rotate(ROT); g.beginPath();
    g.ellipse(0, 0, r * R, r * R * TILT, 0, frontHalf ? 0 : Math.PI, frontHalf ? Math.PI : Math.PI * 2);
    g.strokeStyle = 'rgba(170,190,255,' + (frontHalf ? 0.2 : 0.13) + ')'; g.lineWidth = 1; g.stroke(); g.restore();
  }
  function drawPlanet(g, p, q) {
    var spr = SPR[p.k], sc = 0.82 + 0.3 * (q.z + 1) / 2, w = spr.width * sc;
    if (p.ring) ringHalf(g, q, w * 0.5, false);
    g.drawImage(spr, q.x - w / 2, q.y - w / 2, w, w);
    if (p.ring) ringHalf(g, q, w * 0.5, true);
    if (p.moon) { var ma = p.a * 6, m = SPR.moon, mw = m.width * sc; var mx = q.x + Math.cos(ma) * w * 1.05, my = q.y + Math.sin(ma) * w * 0.35; g.drawImage(m, mx - mw / 2, my - mw / 2, mw, mw); }
  }
  function ringHalf(g, q, r, frontPart) {
    g.save(); g.translate(q.x, q.y); g.rotate(-0.38);
    [[2.25, 'rgba(205,180,120,.55)', 0.22], [1.85, 'rgba(235,215,160,.75)', 0.16], [1.55, 'rgba(190,160,100,.45)', 0.1]].forEach(function (rg) {
      g.beginPath(); g.ellipse(0, 0, r * rg[0], r * rg[0] * 0.3, 0, frontPart ? 0 : Math.PI, frontPart ? Math.PI : Math.PI * 2);
      g.strokeStyle = rg[1]; g.lineWidth = r * rg[2]; g.stroke();
    });
    g.restore();
  }
  var beltRot = 0;
  function draw(t) {
    bx.clearRect(0, 0, W, H); fx.clearRect(0, 0, W, H);
    // মিটমিট তারা
    for (var i = 0; i < twinkle.length; i++) {
      var s = twinkle[i], a = 0.35 + 0.65 * Math.abs(Math.sin(t * 0.001 * s.v + s.p));
      bx.fillStyle = 'rgba(' + s.c + ',' + a.toFixed(2) + ')';
      bx.beginPath(); bx.arc(s.x, s.y, s.s * (0.7 + 0.3 * a), 0, 7); bx.fill();
      if (s.s > 1.6 && a > 0.75) { bx.fillStyle = 'rgba(' + s.c + ',' + (a * 0.35).toFixed(2) + ')'; bx.fillRect(s.x - s.s * 4, s.y - 0.4, s.s * 8, 0.8); bx.fillRect(s.x - 0.4, s.y - s.s * 4, 0.8, s.s * 8); }
    }
    // সূর্য: বাম-উপরে, নিজের ছোট কক্ষপথে খুব ধীরে
    var sp = pos(0.62, 3.75 + t * 0.0000035), sw = SPR.sun.width;
    bx.drawImage(SPR.sun, sp.x - sw / 2, sp.y - sw / 2 - R * 0.18);
    // কক্ষপথ
    PLANETS.forEach(function (p) { orbit(bx, p.r, false); orbit(fx, p.r, true); });
    // গ্রহাণু বেল্ট
    for (var b = 0; b < belt.length; b++) {
      var o = belt[b], q = pos(o.r, o.a + beltRot), g = q.z >= 0 ? fx : bx;
      g.fillStyle = 'rgb(' + o.c + ',' + (o.c - 10) + ',' + (o.c - 25) + ')'; g.fillRect(q.x, q.y, o.s, o.s);
    }
    // গ্রহ: পেছনের অর্ধেক লোগোর পেছনে, সামনেরটা লোগোর সামনে
    PLANETS.map(function (p) { return { p: p, q: pos(p.r, p.a) }; }).sort(function (a, c) { return a.q.z - c.q.z; })
      .forEach(function (o) { drawPlanet(o.q.z >= 0 ? fx : bx, o.p, o.q); });
  }
  var last = 0, lastFrame = 0;
  function paused() {
    if (document.hidden) return true;
    var sh = document.getElementById('appShell');
    return !!(sh && !sh.classList.contains('hidden'));
  }
  function loop(t) {
    requestAnimationFrame(loop);
    if (t - lastFrame < FRAME) return;
    var dt = Math.min(120, t - (last || t)); last = t; lastFrame = t;
    if (paused()) return;
    PLANETS.forEach(function (p) { p.a += p.w * dt / 1000; });
    beltRot += dt * 0.0000075;
    draw(t);
  }
  size(); draw(0);
  window.addEventListener('resize', function () { clearTimeout(size._t); size._t = setTimeout(function () { size(); draw(performance.now()); }, 150); });
  if (!reduce) requestAnimationFrame(loop); else stage.classList.add('still');
  document.addEventListener('visibilitychange', function () { last = 0; });
})();
